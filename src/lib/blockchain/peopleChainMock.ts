// 危机公关舆论攻防推演沙盘 — 人民链三审三校存证（架构级模拟）+ ECDSA 验签
// 依据：PRD §1.3-4「一审 Hash → 二审 Hash → 三审签名 Hash，Merkle Root + TxHash」
//
// v2 升级要点（相对旧版）：
//   1. 内容绑定：叶子哈希由服务端对「事实清单 + 初稿 + 审校结果 / 推演全量 / V2 稿」规范化序列化后计算，
//      而非对前端传来的任意字符串求哈希 —— 回执真正绑定了「审的是哪份稿」。
//   2. 平台签发密钥：进程级持久密钥（可由 ATTEST_PRIVATE_KEY_PEM 注入），不再每次随机生成一次性密钥，
//      验签时可识别「是否本平台签发」，堵住「自带公钥即可伪造回执」的漏洞。
//   3. 签名覆盖 Merkle Root + 签发人 + 时间戳 + 密钥指纹，签发人/时间戳不可被篡改。
//   4. 验签可选携带原文，复算内容哈希（防篡改校验的本义）。
// 诚信声明：本模块为单机 crypto 模拟，非真实上链；attestViaPeopleChain 为预留对接点。

import crypto, { type KeyObject } from 'crypto';
import { canonicalJSON } from './canonical';
import type { AttestationPayload, AttestationReceipt, VerifyResult } from '../../types/sandbox';

/** SHA-256 哈希 */
export function sha256(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

/** 计算 Merkle 根（叶子为各审校环节哈希；奇数层复制末位） */
export function computeMerkleRoot(leaves: string[]): string {
  if (leaves.length === 0) return sha256('');
  let layer = leaves.map((l) => sha256(l));
  while (layer.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < layer.length; i += 2) {
      const left = layer[i];
      const right = i + 1 < layer.length ? layer[i + 1] : left;
      next.push(sha256(left + right));
    }
    layer = next;
  }
  return layer[0];
}

// ---------- 平台签发密钥 ----------

interface PlatformKey {
  privateKey: KeyObject;
  publicKeyPem: string;
  keyId: string;
}

const KEY_SLOT = '__guanlanAttestKey__';

function keyIdOf(publicKey: KeyObject): string {
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return crypto.createHash('sha256').update(der).digest('hex').slice(0, 16);
}

/**
 * 获取平台签发密钥：优先读取环境变量 ATTEST_PRIVATE_KEY_PEM（PKCS#8 PEM，换行可写作 \n），
 * 否则在进程内生成一次并缓存（挂在 globalThis 上，开发态热更新不丢失）。
 */
export function getPlatformKey(): PlatformKey {
  const g = globalThis as unknown as Record<string, PlatformKey | undefined>;
  const cached = g[KEY_SLOT];
  if (cached) return cached;

  const pem = process.env.ATTEST_PRIVATE_KEY_PEM?.replace(/\\n/g, '\n').trim();
  const privateKey = pem
    ? crypto.createPrivateKey(pem)
    : crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey;
  const publicKey = crypto.createPublicKey(privateKey);
  const key: PlatformKey = {
    privateKey,
    publicKeyPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    keyId: keyIdOf(publicKey),
  };
  g[KEY_SLOT] = key;
  return key;
}

// ---------- 叶子哈希（内容绑定） ----------

function omitKeys<T extends object>(obj: T, keys: string[]): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (!keys.includes(k)) out[k] = v;
  return out as Partial<T>;
}

/** 按三审原文计算叶子哈希（计量票据属结算元数据，不纳入内容哈希） */
export function computeLeafHashes(payload: AttestationPayload): {
  auditHash: string;
  simulationHash: string;
  rewriteHash?: string;
} {
  const auditHash = sha256(
    canonicalJSON({
      facts: payload.audit.facts,
      draft: payload.audit.draft,
      result: omitKeys(payload.audit.result, ['usageTicket']),
    }),
  );
  const simulationHash = sha256(canonicalJSON(payload.simulation));
  const rewriteHash = payload.rewrite
    ? sha256(canonicalJSON(omitKeys(payload.rewrite, ['usageTicket'])))
    : undefined;
  return { auditHash, simulationHash, ...(rewriteHash ? { rewriteHash } : {}) };
}

function leavesOf(r: Pick<AttestationReceipt, 'auditHash' | 'simulationHash' | 'rewriteHash'>): string[] {
  return r.rewriteHash ? [r.auditHash, r.simulationHash, r.rewriteHash] : [r.auditHash, r.simulationHash];
}

/** v2 签名消息：覆盖 Merkle Root + 签发人 + 时间戳 + 密钥指纹 */
function signingMessageV2(r: Pick<AttestationReceipt, 'merkleRoot' | 'signer' | 'timestamp' | 'keyId'>): string {
  return canonicalJSON({
    schema: 'guanlan.attest.v2',
    merkleRoot: r.merkleRoot,
    signer: r.signer,
    timestamp: r.timestamp,
    keyId: r.keyId ?? '',
  });
}

/** 旧版 TxHash（仅由 Merkle Root 派生，用于兼容预录制快照） */
export function mockTxHash(merkleRoot: string): string {
  return `pxl_${sha256(merkleRoot).slice(0, 40)}`;
}

/** v2 TxHash：同一内容在不同时间/签发人下存证得到不同交易 */
function mockTxHashV2(merkleRoot: string, signatureHash: string): string {
  return `pxl_${sha256(`${merkleRoot}:${signatureHash}`).slice(0, 40)}`;
}

/** 三审三校存证回执生成（Step4 核心） */
export function generateAttestation(
  payload: AttestationPayload,
  signerName: string,
  now: Date = new Date(),
): AttestationReceipt {
  const key = getPlatformKey();
  const leaves = computeLeafHashes(payload);
  const merkleRoot = computeMerkleRoot(leavesOf(leaves));
  const timestamp = now.toISOString();
  const signer = signerName.trim() || '企业公关签发人';

  const message = signingMessageV2({ merkleRoot, signer, timestamp, keyId: key.keyId });
  const signature = crypto.createSign('sha256').update(message, 'utf8').sign(key.privateKey, 'hex');
  const signatureHash = sha256(signature);

  return {
    version: 2,
    ...leaves,
    signatureHash,
    signature,
    publicKey: key.publicKeyPem,
    keyId: key.keyId,
    merkleRoot,
    txHash: mockTxHashV2(merkleRoot, signatureHash),
    timestamp,
    signer,
  };
}

/** 独立密码学验签：Merkle 一致性 + TxHash 一致性 + ECDSA 签名 + 签发方可信度 +（可选）原文复算 */
export function verifyAttestation(receipt: AttestationReceipt, payload?: AttestationPayload): VerifyResult {
  const isV2 = receipt.version === 2;
  const merkleValid = computeMerkleRoot(leavesOf(receipt)) === receipt.merkleRoot;
  const txValid = isV2
    ? mockTxHashV2(receipt.merkleRoot, receipt.signatureHash) === receipt.txHash
    : mockTxHash(receipt.merkleRoot) === receipt.txHash;

  let signatureValid = false;
  let trustedSigner = false;
  const hasSignature = Boolean(receipt.signature && receipt.publicKey);

  if (hasSignature) {
    try {
      const message = isV2 ? signingMessageV2(receipt) : receipt.merkleRoot;
      const pub = crypto.createPublicKey(receipt.publicKey as string);
      signatureValid =
        crypto.createVerify('sha256').update(message, 'utf8').verify(pub, receipt.signature as string, 'hex') &&
        sha256(receipt.signature as string) === receipt.signatureHash &&
        (!isV2 || keyIdOf(pub) === receipt.keyId);
      trustedSigner = signatureValid && keyIdOf(pub) === getPlatformKey().keyId;
    } catch {
      signatureValid = false;
    }
  } else {
    // 预录制静态快照（无签名材料）仅校验哈希链完整性
    signatureValid = /^[a-f0-9]{64}$/.test(receipt.signatureHash);
  }

  let contentValid: boolean | null = null;
  if (payload) {
    const recomputed = computeLeafHashes(payload);
    contentValid =
      recomputed.auditHash === receipt.auditHash &&
      recomputed.simulationHash === receipt.simulationHash &&
      (recomputed.rewriteHash ?? null) === (receipt.rewriteHash ?? null);
  }

  const valid = merkleValid && txValid && signatureValid && contentValid !== false;

  let detail: string;
  if (!valid) {
    detail = `校验失败：Merkle=${merkleValid ? 'OK' : 'ERR'}，TxHash=${txValid ? 'OK' : 'ERR'}，签名=${
      signatureValid ? 'OK' : 'ERR'
    }${contentValid === false ? '，原文哈希=不一致（内容已被篡改）' : ''}`;
  } else if (!hasSignature) {
    detail = 'Merkle 哈希链与 TxHash 完整性校验通过（预录制快照，无签名材料）';
  } else {
    detail = [
      'Merkle 三审哈希树 + ECDSA(prime256v1) 签名校验通过',
      contentValid ? '原文复算哈希一致' : null,
      trustedSigner ? '签发方为本平台密钥' : '⚠️ 签名有效但非本平台当前密钥签发（可能来自重启前进程或外部）',
    ]
      .filter(Boolean)
      .join('；');
  }

  return { valid, merkleValid, txValid, signatureValid, trustedSigner, contentValid, detail };
}

/**
 * 外部存证链 OpenAPI 对接接口（预留，未实现）。
 * 实际对接需以目标存证平台接口文档为准，此函数仅定义标准签名。
 */
export async function attestViaPeopleChain(_payload: string, _openApiKey: string): Promise<{ txHash: string }> {
  throw new Error('外部存证链 OpenAPI 尚未接入，请以对应平台接口文档为准');
}
