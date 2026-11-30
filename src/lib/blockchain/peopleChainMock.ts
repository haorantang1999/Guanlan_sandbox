// 危机公关红蓝对抗推演沙盘 — 人民链三审三校存证 + 本地 ECDSA 验签 + 词元电表
// 依据：《危机公关红蓝对抗推演沙盘.md》§三.3/.4 + §四「peopleChainMock.ts」
// 说明：使用 Node.js 原生 crypto 实现三叶 Merkle 树（一审合规 / 二审压测 / 三审定稿）
//       与 prime256v1 ECDSA 签名及独立验签；架构层预留「人民链 OpenAPI」对接接口。

import crypto from 'crypto';
import type { AttestationReceipt, TokenBill } from '../../types/sandbox';

/** SHA-256 哈希 */
export function sha256(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

/** 计算 Merkle 根（叶子为各审校环节哈希） */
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

/**
 * 生成 ECDSA 签名（prime256v1 + SHA-256）。
 * 返回 signature (hex) 与 publicKey (SPKI PEM)，支持独立密码学验签。
 */
export function sign(data: string): { signature: string; publicKey: string } {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const signer = crypto.createSign('sha256');
  signer.update(data, 'utf8');
  const signature = signer.sign(privateKey, 'hex');
  return {
    signature,
    publicKey: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
}

/** 生成模拟 TxHash（人民链格式：pxl_ + 哈希前缀） */
export function mockTxHash(merkleRoot: string): string {
  return `pxl_${sha256(merkleRoot).slice(0, 40)}`;
}

/** 三审三校存证回执生成（Step4 核心：纳入一审合规、二审压测、三审重写定稿） */
export function generateAttestation(
  auditResultJson: string,
  simulationReportJson: string,
  signerName: string,
  rewriteResultJson?: string,
): AttestationReceipt {
  const auditHash = sha256(auditResultJson);
  const simulationHash = sha256(simulationReportJson);
  const rewriteHash = rewriteResultJson ? sha256(rewriteResultJson) : undefined;
  const leaves = rewriteHash ? [auditHash, simulationHash, rewriteHash] : [auditHash, simulationHash];
  const merkleRoot = computeMerkleRoot(leaves);
  const { signature, publicKey } = sign(merkleRoot);
  const signatureHash = sha256(signature);
  const txHash = mockTxHash(merkleRoot);

  return {
    auditHash,
    simulationHash,
    ...(rewriteHash ? { rewriteHash } : {}),
    signatureHash,
    signature,
    publicKey,
    merkleRoot,
    txHash,
    timestamp: new Date().toISOString(),
    signer: signerName,
    verified: true,
  };
}

/** 独立密码学验签：校验 Merkle Root 一致性、TxHash 一致性与 ECDSA 签名有效性 */
export function verifyAttestation(receipt: AttestationReceipt): {
  valid: boolean;
  merkleValid: boolean;
  txValid: boolean;
  signatureValid: boolean;
  detail: string;
} {
  const leaves = receipt.rewriteHash
    ? [receipt.auditHash, receipt.simulationHash, receipt.rewriteHash]
    : [receipt.auditHash, receipt.simulationHash];
  const expectedRoot = computeMerkleRoot(leaves);
  const merkleValid = expectedRoot === receipt.merkleRoot;
  const txValid = mockTxHash(receipt.merkleRoot) === receipt.txHash;

  let signatureValid = false;
  if (receipt.signature && receipt.publicKey) {
    try {
      const verifier = crypto.createVerify('sha256');
      verifier.update(receipt.merkleRoot, 'utf8');
      signatureValid =
        verifier.verify(receipt.publicKey, receipt.signature, 'hex') &&
        sha256(receipt.signature) === receipt.signatureHash;
    } catch {
      signatureValid = false;
    }
  } else {
    // 预录制静态快照（无动态私钥）仅校验哈希链完整性
    signatureValid = Boolean(receipt.signatureHash && receipt.signatureHash.length === 64);
  }

  const valid = merkleValid && txValid && signatureValid;
  const detail = valid
    ? receipt.signature && receipt.publicKey
      ? 'Merkle 三审哈希树 + ECDSA (prime256v1) 签发人签名全部校验通过'
      : 'Merkle 哈希链与 TxHash 完整性校验通过（预录制快照）'
    : `校验失败：Merkle=${merkleValid ? 'OK' : 'ERR'}，TxHash=${txValid ? 'OK' : 'ERR'}，Signature=${signatureValid ? 'OK' : 'ERR'}`;

  return { valid, merkleValid, txValid, signatureValid, detail };
}

/**
 * 人民链 OpenAPI 对接接口（预留，未实现）。
 * 实际对接需以人民数据官方接口文档为准，此函数仅定义标准签名。
 */
export async function attestViaPeopleChain(
  _payload: string,
  _openApiKey: string,
): Promise<{ txHash: string }> {
  throw new Error('人民链 OpenAPI 尚未接入，请以官方接口文档为准');
}

// ---------- 词元电表 ----------

export interface TokenBillInput {
  tokens: number;
  /** 每千词元算力单价（元），文档示例约 ¥0.02/千词元 */
  computePricePer1k?: number;
  /** 语料分润比例 */
  corpusRoyaltyRate?: number;
  corpusHits: number;
  /** 可选：分阶段词元明细 */
  stageUsage?: { audit?: number; simulate?: number; rewrite?: number };
}

/** 词元电表账单计算（Step4 输出） */
export function calcTokenBill(input: TokenBillInput): TokenBill {
  const computePricePer1k = input.computePricePer1k ?? 0.02;
  const corpusRoyaltyRate = input.corpusRoyaltyRate ?? 0.15;
  const totalTokens = Math.max(0, Math.round(input.tokens));
  const computeCost = Number(((totalTokens / 1000) * computePricePer1k).toFixed(4));
  const corpusRoyalty = Number((computeCost * corpusRoyaltyRate).toFixed(4));

  const breakdown: { item: string; tokens: number; cost: number }[] = [];
  if (input.stageUsage) {
    const { audit = 0, simulate = 0, rewrite = 0 } = input.stageUsage;
    if (audit > 0) {
      breakdown.push({
        item: '一审·左脑合规审校',
        tokens: audit,
        cost: Number(((audit / 1000) * computePricePer1k).toFixed(4)),
      });
    }
    if (simulate > 0) {
      breakdown.push({
        item: '二审·右脑 6 蓝军三轮推演',
        tokens: simulate,
        cost: Number(((simulate / 1000) * computePricePer1k).toFixed(4)),
      });
    }
    if (rewrite > 0) {
      breakdown.push({
        item: '三审·红军定调重写与复测',
        tokens: rewrite,
        cost: Number(((rewrite / 1000) * computePricePer1k).toFixed(4)),
      });
    }
  }
  if (breakdown.length === 0) {
    breakdown.push({ item: '算力（词元推理）', tokens: totalTokens, cost: computeCost });
  }
  breakdown.push({
    item: '主流价值语料调用分润',
    tokens: input.corpusHits,
    cost: corpusRoyalty,
  });

  return {
    tokens: totalTokens,
    computeCost,
    corpusRoyalty,
    total: Number((computeCost + corpusRoyalty).toFixed(4)),
    breakdown,
  };
}
