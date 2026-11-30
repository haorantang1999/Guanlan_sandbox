// 危机公关舆论攻防推演沙盘 — LLM 客户端封装
// 依据：《危机公关舆论攻防推演沙盘.md》§四「DeepSeek-V3 或 Qwen-Plus API」
// 设计：与具体模型解耦，OpenAI 兼容协议，支持超时保护、外部取消、瞬时错误重试、词元用量回传、稳健 JSON 提取
// 选型说明：未采用 Vercel AI SDK，而是直接走 OpenAI 兼容 REST —— 以零依赖覆盖 DeepSeek/Qwen/MiniMax，
//           且 reasoning_effort 等厂商扩展参数可按需透传（见 docs/ADR）。

export interface LLMCallOptions {
  temperature?: number;
  json?: boolean;
  /** 覆盖全局 LLM_REASONING_EFFORT；传 null 表示本次不发送该参数 */
  reasoningEffort?: 'low' | 'medium' | 'high' | null;
  /** 请求超时毫秒数，默认 45s */
  timeoutMs?: number;
  /** 外部取消信号（如客户端断开 SSE） */
  signal?: AbortSignal;
  /** 瞬时错误（429/5xx/网络）重试次数，默认 1 */
  retries?: number;
}

export interface LLMClientConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  /** 厂商扩展参数 reasoning_effort（MiniMax 等推理模型可显著降耗时；不支持的厂商请留空） */
  reasoningEffort?: 'low' | 'medium' | 'high';
}

export interface LLMCallResult {
  content: string;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
}

/** 可注入的 LLM 调用函数签名（编排层依赖此抽象，便于单测替身） */
export type LLMCaller = (
  prompt: string,
  system: string,
  cfg: LLMClientConfig,
  opts?: LLMCallOptions,
) => Promise<LLMCallResult>;

/** 按字符长度估算中英混合词元数（当模型接口未返回 usage 时的兜底） */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  // 中文约 1 字 ≈ 1.5 token，英文约 4 字符 ≈ 1 token，折中估算
  const cjkCount = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
  const nonCjkCount = text.length - cjkCount;
  return Math.max(1, Math.round(cjkCount * 1.4 + nonCjkCount * 0.35));
}

/**
 * 默认配置从环境变量读取，避免硬编码密钥。
 * 兼容 DeepSeek / Qwen(DashScope 兼容模式) / MiniMax / OpenAI 等 OpenAI 协议服务。
 * LLM_REASONING_EFFORT：low|medium|high，留空则不发送（DeepSeek/Qwen 等不识别该参数的厂商务必留空）。
 */
export function loadLLMConfig(): LLMClientConfig {
  const rawBaseUrl = process.env.LLM_BASE_URL ?? 'https://api.minimax.cn/v1';
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const apiKey = (process.env.LLM_API_KEY ?? '').trim();
  const model = (process.env.LLM_MODEL_NAME ?? 'MiniMax-M3.1-Flash').trim();
  const effortRaw = (process.env.LLM_REASONING_EFFORT ?? (baseUrl.includes('minimax') ? 'low' : '')).trim();
  const reasoningEffort = (['low', 'medium', 'high'] as const).find((v) => v === effortRaw);
  return { baseUrl, apiKey, model, ...(reasoningEffort ? { reasoningEffort } : {}) };
}

export function hasLLMKey(cfg: LLMClientConfig = loadLLMConfig()): boolean {
  return Boolean(cfg.apiKey);
}

class RetryableError extends Error {}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callOnce(
  prompt: string,
  system: string,
  cfg: LLMClientConfig,
  opts: LLMCallOptions,
): Promise<LLMCallResult> {
  const timeoutMs = opts.timeoutMs ?? 45_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
  const onExternalAbort = () => controller.abort(new Error('cancelled'));
  if (opts.signal?.aborted) onExternalAbort();
  opts.signal?.addEventListener('abort', onExternalAbort, { once: true });

  const effort = opts.reasoningEffort === null ? undefined : (opts.reasoningEffort ?? cfg.reasoningEffort);

  try {
    let res: Response;
    try {
      res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: opts.temperature ?? 0.8,
          ...(effort ? { reasoning_effort: effort } : {}),
          messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }],
          ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
        }),
      });
    } catch (e) {
      if (opts.signal?.aborted) throw new Error('LLM 请求已取消');
      if (controller.signal.aborted) {
        throw new Error(`LLM 请求超时（>${Math.round(timeoutMs / 1000)}s），请重试或切换路演回放模式`);
      }
      throw new RetryableError(`LLM 网络异常：${e instanceof Error ? e.message : String(e)}`);
    }

    if (!res.ok) {
      const err = await res.text().catch(() => '');
      const msg = `LLM 调用失败 (${res.status}): ${err.slice(0, 300)}`;
      if (res.status === 429 || res.status >= 500) throw new RetryableError(msg);
      throw new Error(msg);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    const content = data.choices?.[0]?.message?.content ?? '';
    const promptTokens = data.usage?.prompt_tokens ?? estimateTokens(`${system}\n${prompt}`);
    const completionTokens = data.usage?.completion_tokens ?? estimateTokens(content);
    const totalTokens = data.usage?.total_tokens ?? promptTokens + completionTokens;
    return { content, totalTokens, promptTokens, completionTokens };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onExternalAbort);
  }
}

/** 通用 OpenAI 兼容 chat 调用（返回正文 + 词元消耗统计；超时、取消、429/5xx 指数退避重试） */
export const callLLMWithUsage: LLMCaller = async (prompt, system, cfg, opts = {}) => {
  const retries = Math.max(0, opts.retries ?? 1);
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await callOnce(prompt, system, cfg, opts);
    } catch (e) {
      lastErr = e;
      if (!(e instanceof RetryableError) || attempt === retries || opts.signal?.aborted) break;
      await sleep(400 * 2 ** attempt);
    }
  }
  throw lastErr instanceof Error ? new Error(lastErr.message) : lastErr;
};

/** 兼容旧签名的调用封装（仅返回文本） */
export async function callLLM(
  prompt: string,
  system: string,
  cfg: LLMClientConfig,
  opts: LLMCallOptions = {},
): Promise<string> {
  const { content } = await callLLMWithUsage(prompt, system, cfg, opts);
  return content;
}

/** 从 LLM 返回的文本中稳健提取 JSON（容错：剥离围栏、去尾逗号、修复未转义控制字符） */
export function parseJSON<T>(text: string): T {
  let cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  // 截取第一个 { 到最后一个 } 之间的内容，剔除前后杂讯
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }

  const stripTrailingCommas = (s: string) => s.replace(/,\s*([}\]])/g, '$1');

  const attempts: (() => T)[] = [
    () => JSON.parse(cleaned) as T,
    () => JSON.parse(fixControlChars(cleaned)) as T,
    () => JSON.parse(stripTrailingCommas(fixControlChars(cleaned))) as T,
  ];

  for (const attempt of attempts) {
    try {
      return attempt();
    } catch {
      // 继续尝试下一种修复
    }
  }
  throw new Error('LLM 输出无法解析为 JSON');
}

/**
 * 修复 JSON 字符串值内的裸控制字符（换行、制表、回车等）。
 */
function fixControlChars(json: string): string {
  let result = '';
  let inString = false;
  let escaped = false;
  for (const ch of json) {
    if (escaped) {
      result += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\' && inString) {
      result += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      result += ch;
      continue;
    }
    if (inString && (ch === '\n' || ch === '\r' || ch === '\t')) {
      result += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : '\\t';
      continue;
    }
    result += ch;
  }
  return result;
}
