// 危机公关红蓝对抗推演沙盘 — LLM 客户端封装
// 依据：《危机公关红蓝对抗推演沙盘.md》§四「DeepSeek-V3 或 Qwen-Plus API」
// 设计：与具体模型解耦，OpenAI 兼容协议，支持超时保护、词元用量回传、稳健 JSON 提取

export interface LLMCallOptions {
  temperature?: number;
  json?: boolean;
  reasoningEffort?: 'low' | 'medium' | 'high';
  /** 请求超时毫秒数，默认 45s */
  timeoutMs?: number;
}

export interface LLMClientConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface LLMCallResult {
  content: string;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
}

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
 */
export function loadLLMConfig(): LLMClientConfig {
  const rawBaseUrl = process.env.LLM_BASE_URL ?? 'https://api.minimax.cn/v1';
  const baseUrl = rawBaseUrl.replace(/\/+$/, '');
  const apiKey = (process.env.LLM_API_KEY ?? '').trim();
  const model = (process.env.LLM_MODEL_NAME ?? 'MiniMax-M3.1-Flash').trim();
  if (!apiKey) {
    console.warn('[llm] LLM_API_KEY 未配置，将自动支持 stage_replay 回放与本地规则降级');
  }
  return { baseUrl, apiKey, model };
}

/** 通用 OpenAI 兼容 chat 调用（返回正文 + 词元消耗统计，带超时控制） */
export async function callLLMWithUsage(
  prompt: string,
  system: string,
  cfg: LLMClientConfig,
  opts: LLMCallOptions = {},
): Promise<LLMCallResult> {
  const timeoutMs = opts.timeoutMs ?? 45_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: opts.temperature ?? 0.8,
        // MiniMax 推理模型默认带 reasoning，显式设为 low 可大幅降耗时（实测 27s→8s）
        ...(opts.reasoningEffort ? { reasoning_effort: opts.reasoningEffort } : { reasoning_effort: 'low' }),
        messages: [
          ...(system ? [{ role: 'system', content: system }] : []),
          { role: 'user', content: prompt },
        ],
        ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`LLM 调用失败 (${res.status}): ${err.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
      };
    };

    const content = data.choices?.[0]?.message?.content ?? '';
    const promptTokens = data.usage?.prompt_tokens ?? estimateTokens(`${system}\n${prompt}`);
    const completionTokens = data.usage?.completion_tokens ?? estimateTokens(content);
    const totalTokens = data.usage?.total_tokens ?? promptTokens + completionTokens;

    return { content, totalTokens, promptTokens, completionTokens };
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error(`LLM 请求超时（>${Math.round(timeoutMs / 1000)}s），请重试或切换路演回放模式`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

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
