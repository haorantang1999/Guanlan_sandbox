// Step1 左脑审校 API — 薄路由：校验 → 服务 → 签发计量票据
import { NextResponse } from 'next/server';
import { AuditRequestSchema } from '@/lib/contracts/api';
import { internalError, parseBody } from '@/lib/server/http';
import { resolveLLMConfig } from '@/lib/server/llmConfig';
import { issueUsageTicket } from '@/lib/server/usageTicket';
import { runAudit } from '@/lib/services/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const parsed = await parseBody(req, AuditRequestSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const cfg = resolveLLMConfig(req);
    const result = await runAudit(parsed.data, { cfg, signal: req.signal });
    const usageTicket = result.usageTokens ? issueUsageTicket('audit', result.usageTokens) : undefined;
    return NextResponse.json({ ...result, ...(usageTicket ? { usageTicket } : {}) });
  } catch (e) {
    return internalError('audit', e, '审校失败');
  }
}
