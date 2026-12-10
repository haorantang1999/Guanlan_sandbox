// Step4 辅助 API — 查询当前平台存证签发密钥指纹、公钥及架构模式（只读）
import { NextResponse } from 'next/server';
import { getPlatformKey } from '@/lib/blockchain/peopleChainMock';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const key = getPlatformKey();
  return NextResponse.json({
    mode: 'local_crypto_simulation',
    simulated: true,
    curve: 'ECDSA prime256v1 (P-256)',
    hashAlgorithm: 'SHA-256 Merkle Tree',
    keyId: key.keyId,
    publicKeyPem: key.publicKeyPem,
    persistentEnvConfigured: Boolean(process.env.ATTEST_PRIVATE_KEY_PEM?.trim()),
    openApiSlot: 'attestViaPeopleChain (预留外部存证链 OpenAPI 适配槽)',
  });
}
