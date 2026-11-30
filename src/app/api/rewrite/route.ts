// Step3 公关定调重写 API — 薄路由：校验 → 服务 → 签发计量票据
import { NextResponse } from 'next/server';
import { RewriteRequestSchema } from '@/lib/contracts/api';
import { internalError, parseBody } from '@/lib/server/http';
import { resolveLLMConfig } from '@/lib/server/llmConfig';
import { issueUsageTicket } from '@/lib/server/usageTicket';
import { runRewrite } from '@/lib/services/rewrite';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const parsed = await parseBody(req, RewriteRequestSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const cfg = resolveLLMConfig(req);
    const result = await runRewrite(parsed.data, { cfg, signal: req.signal });
    const usageTicket = result.usageTokens ? issueUsageTicket('rewrite', result.usageTokens) : undefined;
    return NextResponse.json({ ...result, ...(usageTicket ? { usageTicket } : {}) });
  } catch (e) {
    return internalError('rewrite', e, '重写失败');
  }
}
