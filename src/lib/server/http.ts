// API 路由公共工具：统一请求体解析/校验与错误响应格式 { error: string }

import { NextResponse } from 'next/server';
import type { ZodType, ZodTypeDef } from 'zod';

export function jsonError(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export type ParseResult<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

/** 解析 JSON 请求体并用 Zod 校验；失败时直接返回 400 响应 */
export async function parseBody<T>(
  req: Request,
  schema: ZodType<T, ZodTypeDef, unknown>,
): Promise<ParseResult<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, response: jsonError('请求体 JSON 格式错误', 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `（${issue.path.join('.')}）` : '';
    return { ok: false, response: jsonError(`${issue?.message ?? '请求参数格式错误'}${path}`, 400) };
  }
  return { ok: true, data: parsed.data };
}

/** 统一 500 错误日志 + 响应 */
export function internalError(scope: string, e: unknown, prefix: string): NextResponse {
  const msg = e instanceof Error ? e.message : String(e);
  console.error(`[${scope}]`, msg);
  return jsonError(`${prefix}: ${msg.slice(0, 200)}`, 500);
}
