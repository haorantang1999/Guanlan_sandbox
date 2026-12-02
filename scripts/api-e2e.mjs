// API 端到端回归（无需 LLM Key）：验证降级审校/重写、推演 503、存证 + 验签 + 篡改识别、计量来源
// 运行：先 `npm run build && npm start`，再 `BASE_URL=http://localhost:3000 node scripts/api-e2e.mjs`
// 依赖 Node ≥ 22.18（内置 TypeScript 类型剥离，用于直接读取 data/*.ts 快照）

import { REPLAY_SNAPSHOTS } from '../data/stage_replay_snapshot.ts';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
let failed = 0;
const ok = (cond, label) => {
  console.log(`  [${cond ? 'PASS' : 'FAIL'}] ${label}`);
  if (!cond) failed++;
};
const post = async (path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* SSE or text */
  }
  return { status: res.status, json, text };
};

const s = REPLAY_SNAPSHOTS.food_safety;

console.log(`=== API E2E @ ${BASE} ===`);

const bad = await post('/api/audit', '{not json');
ok(bad.status === 400 && bad.json?.error, '非法 JSON → 400');

const empty = await post('/api/audit', { facts: [], draftBody: '   ' });
ok(empty.status === 400, '空初稿 → 400');

const audit = await post('/api/audit', { facts: s.facts, draftBody: s.draft.body });
const hasKey = audit.json?.mode === 'llm';
ok(audit.status === 200 && audit.json?.issues?.length > 0, `一审返回问题清单（mode=${audit.json?.mode}）`);

const sim = await post('/api/simulate', { draft: s.draft, facts: s.facts });
if (hasKey) ok(sim.status === 200 && sim.text.includes('"type":"done"'), '二审 SSE 完整结束');
else ok(sim.status === 503 && sim.json?.error?.includes('LLM_API_KEY'), '无 Key 时二审 → 503 + 明确提示');

const rewrite = await post('/api/rewrite', {
  draft: s.draft,
  facts: s.facts,
  comments: s.comments,
  auditIssues: s.audit.issues,
  auditScore: s.audit.score,
  blastRate: 86,
});
ok(rewrite.status === 200 && rewrite.json?.body?.length > 50, `三审返回 V2 稿（mode=${rewrite.json?.mode}）`);

const payload = {
  audit: { facts: s.facts, draft: s.draft, result: s.audit },
  simulation: { draft: s.draft, injectEvents: [], comments: s.comments, telemetry: s.telemetry },
  rewrite: s.rewrite,
};

const noSim = await post('/api/attest', {
  payload: { ...payload, simulation: { ...payload.simulation, comments: [], telemetry: [] } },
});
ok(noSim.status === 400, '缺少二审结果 → 拒绝存证');

const attest = await post('/api/attest', {
  payload,
  signer: 'E2E 签发人',
  stageUsage: { audit: 1680, simulate: 14600, rewrite: 2140 },
  corpusRefs: ['mv_001', 'not_exist'],
  meterSourceHint: 'replay_snapshot',
});
const { receipt, bill } = attest.json ?? {};
ok(attest.status === 200 && receipt?.version === 2 && receipt?.keyId, 'v2 回执生成（含平台密钥指纹）');
ok(bill?.meterSource === 'replay_snapshot' && bill?.tokens === 18420, '无票据时按自报用量结算并标注来源');

const verify = await post('/api/attest/verify', { receipt, payload });
ok(verify.json?.valid && verify.json?.contentValid && verify.json?.trustedSigner, '验签通过：原文复算一致 + 平台签发');

const tampered = structuredClone(payload);
tampered.rewrite.body = tampered.rewrite.body.replace('致歉', '道歉');
const verifyBad = await post('/api/attest/verify', { receipt, payload: tampered });
ok(verifyBad.json?.valid === false && verifyBad.json?.contentValid === false, '篡改 V2 原文 → 验签失败');

const verifyForge = await post('/api/attest/verify', { receipt: { ...receipt, signer: '冒名者' } });
ok(verifyForge.json?.signatureValid === false, '篡改签发人 → 签名失效');

const legacy = await post('/api/attest/verify', { receipt: s.receipt });
ok(legacy.json?.valid === true && legacy.json?.trustedSigner === false, '旧版预录制快照回执兼容校验');

const statusRes = await fetch(`${BASE}/api/attest/status`);
const statusJson = await statusRes.json().catch(() => null);
ok(
  statusRes.status === 200 && Boolean(statusJson?.keyId) && statusJson?.keyId === receipt?.keyId,
  '存证状态接口返回当前平台密钥指纹（与回执一致）',
);

if (audit.json?.usageTicket) {
  const fakeTicket = { ...audit.json.usageTicket, tokens: 999999 };
  const att2 = await post('/api/attest', { payload, usageTickets: [fakeTicket], stageUsage: { audit: 1 } });
  ok(att2.json?.bill?.meterSource === 'client_reported', '伪造计量票据被拒绝，回落为客户端自报');
}

if (failed) {
  console.error(`\n❌ ${failed} 项失败`);
  process.exit(1);
}
console.log('\n✅ API E2E 全部通过');
