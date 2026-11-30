// 测试当前装配的模型密钥连通性（发送极简请求，返回延迟与响应状态）
import { NextResponse } from 'next/server';
import { callLLMWithUsage } from '@/lib/llm/client';
import { resolveLLMConfig } from '@/lib/server/llmConfig';
import { jsonError } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const cfg = resolveLLMConfig(req);
  if (!cfg.apiKey) {
    return jsonError('尚未填写 API Key，且服务端 .env 未配置 LLM_API_KEY', 400);
  }
  const t0 = Date.now();
  try {
    const res = await callLLMWithUsage(
      '仅回复一个词：OK',
      '连通性测试，输出尽量简短',
      cfg,
      { temperature: 0, timeoutMs: 15_000, retries: 0, signal: req.signal },
    );
    return NextResponse.json({
      ok: true,
      elapsedMs: Date.now() - t0,
      model: cfg.model,
      baseUrl: cfg.baseUrl,
      tokens: res.totalTokens,
      reply: res.content.trim().slice(0, 40),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { ok: false, elapsedMs: Date.now() - t0, error: msg.slice(0, 220) },
      { status: 502 },
    );
  }
}
