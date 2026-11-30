// Step4 辅助 API — 人民链三审三校存证独立密码学验签（可选携带原文复算内容哈希）
import { NextResponse } from 'next/server';
import { VerifyRequestSchema } from '@/lib/contracts/api';
import { verifyAttestation } from '@/lib/blockchain/peopleChainMock';
import { internalError, parseBody } from '@/lib/server/http';
import type { AttestationPayload, AttestationReceipt } from '@/types/sandbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const parsed = await parseBody(req, VerifyRequestSchema);
  if (!parsed.ok) return parsed.response;
  try {
    const { receipt, payload } = parsed.data;
    return NextResponse.json(
      verifyAttestation(receipt as AttestationReceipt, payload as AttestationPayload | undefined),
    );
  } catch (e) {
    return internalError('attest/verify', e, '验签失败');
  }
}
