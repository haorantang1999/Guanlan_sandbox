// 服务端运行时 LLM 配置解析：支持前端「模型与密钥设置」通过请求头装配临时覆盖，未传则回退服务端 .env
// 安全约束：
//   · 密钥通过 HTTP Header 传递，不进入业务请求体、不落盘、不写入存证哈希与日志；
//   · Base URL 严格校验为 http(s) 协议。

import { loadLLMConfig, type LLMClientConfig } from '@/lib/llm/client';

export const LLM_HEADERS = {
  apiKey: 'x-llm-api-key',
  baseUrl: 'x-llm-base-url',
  model: 'x-llm-model',
  reasoningEffort: 'x-llm-reasoning-effort',
} as const;

const EFFORTS = new Set(['low', 'medium', 'high']);

function safeHttpUrl(raw: string | null): string | null {
  if (!raw?.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** 合并请求头覆盖配置与服务端默认 .env 配置 */
export function resolveLLMConfig(req: Request): LLMClientConfig {
  const base = loadLLMConfig();
  const hKey = req.headers.get(LLM_HEADERS.apiKey)?.trim();
  const hUrl = safeHttpUrl(req.headers.get(LLM_HEADERS.baseUrl));
  const hModel = req.headers.get(LLM_HEADERS.model)?.trim();
  const hEffortRaw = req.headers.get(LLM_HEADERS.reasoningEffort);

  const baseUrl = hUrl ?? base.baseUrl;
  const apiKey = hKey || base.apiKey;
  const model = hModel || base.model;

  let reasoningEffort = base.reasoningEffort;
  if (hEffortRaw !== null) {
    const cleaned = hEffortRaw.trim();
    reasoningEffort = EFFORTS.has(cleaned) ? (cleaned as LLMClientConfig['reasoningEffort']) : undefined;
  } else if (hUrl) {
    // 切换了自定义厂商且未指定推理强度时，非 MiniMax 不自动发送 reasoning_effort
    reasoningEffort = baseUrl.includes('minimax') ? 'low' : undefined;
  }

  return { baseUrl, apiKey, model, ...(reasoningEffort ? { reasoningEffort } : {}) };
}
