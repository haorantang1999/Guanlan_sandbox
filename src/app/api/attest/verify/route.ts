// Step4 辅助 API — 人民链三审三校存证独立密码学验签
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyAttestation } from '@/lib/blockchain/peopleChainMock';
import type { AttestationReceipt } from '@/types/sandbox';

export const runtime = 'nodejs';

const VerifySchema = z.object({
  receipt: z.object({
    auditHash: z.string().min(1),
    simulationHash: z.string().min(1),
    rewriteHash: z.string().optional(),
    signatureHash: z.string().min(1),
    signature: z.string().optional(),
    publicKey: z.string().optional(),
    merkleRoot: z.string().min(1),
    txHash: z.string().min(1),
    timestamp: z.string(),
    signer: z.string(),
  }),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = VerifySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: '存证回执格式不完整' }, { status: 400 });
    }
    const result = verifyAttestation(parsed.data.receipt as AttestationReceipt);
    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `验签失败: ${msg.slice(0, 200)}` }, { status: 500 });
  }
}
