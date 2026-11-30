// 浏览器端 API 客户端：统一 JSON 请求 / 错误解析 / SSE 流解析（与 UI 解耦）

import { buildLLMHeaders } from '@/store/useSettingsStore';
import type { SimulationStreamEvent } from '@/types/sandbox';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const data = JSON.parse(text) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // 非 JSON 错误体
  }
  return text.slice(0, 300) || `请求失败 (${res.status})`;
}

export async function postJSON<T>(
  url: string,
  body: unknown,
  signal?: AbortSignal,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', ...buildLLMHeaders(), ...extraHeaders },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(await readError(res), res.status);
  return (await res.json()) as T;
}

/** 解析单个 SSE 块（仅处理 data: 行，容错忽略损坏 JSON） */
export function parseSseBlock(block: string): SimulationStreamEvent | null {
  const data = block
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => l.slice(5).trimStart())
    .join('\n');
  if (!data) return null;
  try {
    return JSON.parse(data) as SimulationStreamEvent;
  } catch {
    return null;
  }
}

/** POST 并以 SSE 方式逐事件回调；流结束时刷新残留 buffer */
export async function streamSSE(
  url: string,
  body: unknown,
  onEvent: (evt: SimulationStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', ...buildLLMHeaders() },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) throw new ApiError(await readError(res), res.status);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      const evt = parseSseBlock(block);
      if (evt) onEvent(evt);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) {
    const evt = parseSseBlock(buffer);
    if (evt) onEvent(evt);
  }
}

export const isAbortError = (e: unknown) => e instanceof Error && e.name === 'AbortError';
