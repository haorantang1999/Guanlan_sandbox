import { describe, expect, it } from 'vitest';
import { generateAttestation, verifyAttestation, computeMerkleRoot, sha256 } from '@/lib/blockchain/peopleChainMock';
import { canonicalJSON } from '@/lib/blockchain/canonical';
import { REPLAY_SNAPSHOTS } from '@data/stage_replay_snapshot';
import type { AttestationPayload } from '@/types/sandbox';

const snap = REPLAY_SNAPSHOTS.food_safety;

function payloadFromSnapshot(): AttestationPayload {
  return {
    audit: { facts: snap.facts, draft: snap.draft, result: snap.audit },
    simulation: { draft: snap.draft, injectEvents: [], comments: snap.comments, telemetry: snap.telemetry },
    rewrite: snap.rewrite,
  };
}

describe('canonicalJSON', () => {
  it('键顺序无关、剔除 undefined', () => {
    expect(canonicalJSON({ b: 1, a: { d: undefined, c: 2 } })).toBe(canonicalJSON({ a: { c: 2 }, b: 1 }));
  });
});

describe('可信存证链三审三校存证 v2', () => {
  it('生成的回执可通过完整验签（含原文复算 + 平台签发）', () => {
    const payload = payloadFromSnapshot();
    const receipt = generateAttestation(payload, '测试签发人');
    const res = verifyAttestation(receipt, payload);
    expect(res).toMatchObject({
      valid: true,
      merkleValid: true,
      txValid: true,
      signatureValid: true,
      trustedSigner: true,
      contentValid: true,
    });
  });

  it('同一内容键顺序变化不影响哈希（规范化序列化）', () => {
    const payload = payloadFromSnapshot();
    const shuffled = JSON.parse(JSON.stringify(payload)) as AttestationPayload;
    shuffled.audit.result = { ...{ passed: shuffled.audit.result.passed }, ...shuffled.audit.result };
    const receipt = generateAttestation(payload, 'x');
    expect(verifyAttestation(receipt, shuffled).contentValid).toBe(true);
  });

  it('篡改原文（改一个字）会被识别', () => {
    const payload = payloadFromSnapshot();
    const receipt = generateAttestation(payload, '签发人');
    const tampered = JSON.parse(JSON.stringify(payload)) as AttestationPayload;
    tampered.audit.draft.body += '。';
    const res = verifyAttestation(receipt, tampered);
    expect(res.valid).toBe(false);
    expect(res.contentValid).toBe(false);
  });

  it('篡改签发人或时间戳会使签名失效', () => {
    const receipt = generateAttestation(payloadFromSnapshot(), '张三');
    expect(verifyAttestation({ ...receipt, signer: '李四' }).signatureValid).toBe(false);
    expect(verifyAttestation({ ...receipt, timestamp: '2020-01-01T00:00:00.000Z' }).signatureValid).toBe(false);
  });

  it('自带公钥伪造的回执签名有效但不被认定为平台签发', async () => {
    const crypto = await import('crypto');
    const receipt = generateAttestation(payloadFromSnapshot(), '签发人');
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const der = publicKey.export({ type: 'spki', format: 'der' });
    const keyId = crypto.createHash('sha256').update(der).digest('hex').slice(0, 16);
    const message = canonicalJSON({
      schema: 'guanlan.attest.v2',
      merkleRoot: receipt.merkleRoot,
      signer: receipt.signer,
      timestamp: receipt.timestamp,
      keyId,
    });
    const signature = crypto.createSign('sha256').update(message).sign(privateKey, 'hex');
    const signatureHash = sha256(signature);
    const forged = {
      ...receipt,
      keyId,
      signature,
      signatureHash,
      publicKey: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      txHash: `pxl_${sha256(`${receipt.merkleRoot}:${signatureHash}`).slice(0, 40)}`,
    };
    const res = verifyAttestation(forged);
    expect(res.signatureValid).toBe(true);
    expect(res.trustedSigner).toBe(false);
  });

  it('不含重写稿时为二叶 Merkle', () => {
    const payload = payloadFromSnapshot();
    delete payload.rewrite;
    const receipt = generateAttestation(payload, 's');
    expect(receipt.rewriteHash).toBeUndefined();
    expect(receipt.merkleRoot).toBe(computeMerkleRoot([receipt.auditHash, receipt.simulationHash]));
    expect(verifyAttestation(receipt, payload).valid).toBe(true);
  });
});

describe('预录制路演快照（旧版回执兼容）', () => {
  for (const [id, s] of Object.entries(REPLAY_SNAPSHOTS)) {
    it(`${id} 快照哈希链完整`, () => {
      const res = verifyAttestation(s.receipt);
      expect(res.merkleValid).toBe(true);
      expect(res.txValid).toBe(true);
      expect(res.valid).toBe(true);
      expect(res.trustedSigner).toBe(false);
    });
  }
});
