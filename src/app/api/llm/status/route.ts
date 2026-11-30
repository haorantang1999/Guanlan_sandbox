// 查询服务端 LLM 默认配置状态（仅返回是否已配置密钥及默认端点/模型，绝不返回密钥本身）
import { NextResponse } from 'next/server';
import { loadLLMConfig } from '@/lib/llm/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const cfg = loadLLMConfig();
  return NextResponse.json({
    serverKeyConfigured: Boolean(cfg.apiKey),
    defaultBaseUrl: cfg.baseUrl,
    defaultModel: cfg.model,
    defaultReasoningEffort: cfg.reasoningEffort ?? '',
  });
}
