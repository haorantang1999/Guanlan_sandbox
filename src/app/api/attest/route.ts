// Step4 三审三校存证 + 词元电表 API — 内容绑定 Merkle 回执、平台密钥 ECDSA 签名、票据复核计量
import { NextResponse } from 'next/server';
import { AttestRequestSchema } from '@/lib/contracts/api';
import { internalError, parseBody } from '@/lib/server/http';
import { runAttest } from '@/lib/services/attest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const parsed = await parseBody(req, AttestRequestSchema);
  if (!parsed.ok) return parsed.response;
  try {
    return NextResponse.json(runAttest(parsed.data));
  } catch (e) {
    return internalError('attest', e, '存证失败');
  }
}
