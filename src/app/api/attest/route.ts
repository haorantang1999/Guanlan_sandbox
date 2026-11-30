// Step4 三审三校存证 + 词元电表 API — 生成三叶 Merkle 哈希链回执、ECDSA 签名与分阶段账单
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { calcTokenBill, generateAttestation } from '@/lib/blockchain/peopleChainMock';
import type { AttestationReceipt, TokenBill } from '@/types/sandbox';

export const runtime = 'nodejs';

const AttestRequestSchema = z.object({
  auditResultJson: z.string().min(2, '缺少一审存证内容'),
  simulationReportJson: z.string().min(2, '缺少二审存证内容'),
  rewriteResultJson: z.string().optional(),
  signer: z.string().trim().default('企业公关签发人'),
  tokens: z.number().min(0).default(0),
  corpusHits: z.number().min(0).default(0),
  stageUsage: z
    .object({
      audit: z.number().min(0).optional(),
      simulate: z.number().min(0).optional(),
      rewrite: z.number().min(0).optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsed = AttestRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? '缺少存证内容' },
        { status: 400 },
      );
    }

    const {
      auditResultJson,
      simulationReportJson,
      rewriteResultJson,
      signer,
      tokens,
      corpusHits,
      stageUsage,
    } = parsed.data;

    const receipt: AttestationReceipt = generateAttestation(
      auditResultJson,
      simulationReportJson,
      signer || '企业公关签发人',
      rewriteResultJson,
    );
    const bill: TokenBill = calcTokenBill({
      tokens,
      corpusHits,
      stageUsage,
    });

    return NextResponse.json({ receipt, bill });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[attest]', msg);
    return NextResponse.json({ error: `存证失败: ${msg.slice(0, 200)}` }, { status: 500 });
  }
}
