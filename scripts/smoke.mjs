// 冒烟测试（零依赖，无需 npm install / LLM key）：快速自检数据文件与快照哈希链
// 运行：node scripts/smoke.mjs
// 注意：完整的单元测试（直接测试 src 源码而非复刻算法）请运行 `npm test`（vitest）。

import crypto from 'crypto';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '..');

let failed = 0;
function assert(cond, label) {
  if (cond) {
    console.log(`  [PASS] ${label}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}`);
  }
}

// 1. 区块链三审存证 + ECDSA 独立验签
console.log('=== 1. 可信存证链三审三校存证与 ECDSA 验签 ===');
const sha256 = (d) => crypto.createHash('sha256').update(d, 'utf8').digest('hex');
function merkleRoot(leaves) {
  if (!leaves.length) return sha256('');
  let layer = leaves.map(sha256);
  while (layer.length > 1) {
    const next = [];
    for (let i = 0; i < layer.length; i += 2) {
      const left = layer[i];
      const right = i + 1 < layer.length ? layer[i + 1] : left;
      next.push(sha256(left + right));
    }
    layer = next;
  }
  return layer[0];
}

const auditHash = sha256('audit-result-json');
const simHash = sha256('simulation-report-json');
const rewriteHash = sha256('rewrite-result-json');
const root3 = merkleRoot([auditHash, simHash, rewriteHash]);
const txHash = `pxl_${sha256(root3).slice(0, 40)}`;

const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const signer = crypto.createSign('sha256');
signer.update(root3, 'utf8');
const signature = signer.sign(privateKey, 'hex');

const verifier = crypto.createVerify('sha256');
verifier.update(root3, 'utf8');
const verified = verifier.verify(publicKey, signature, 'hex');

assert(merkleRoot([auditHash, simHash, rewriteHash]) === root3, '三叶 Merkle 根确定性一致');
assert(txHash.startsWith('pxl_') && txHash.length === 44, `模拟存证 TxHash 格式合法 (${txHash.slice(0, 16)}…)`);
assert(verified === true, 'prime256v1 ECDSA 独立验签通过');

// 2. 词元电表（与 src/lib/billing/tokenMeter.ts 口径一致：¥0.02/千词元 + ¥0.15/条语料）
console.log('\n=== 2. 词元电表分阶段计费 ===');
function calcBill(tokens, corpusHits, computePricePer1k = 0.02, royaltyPerHit = 0.15) {
  const computeCost = Number(((tokens / 1000) * computePricePer1k).toFixed(4));
  const corpusRoyalty = Number((corpusHits * royaltyPerHit).toFixed(4));
  return { tokens, computeCost, corpusRoyalty, total: Number((computeCost + corpusRoyalty).toFixed(4)) };
}
const bill = calcBill(18420, 4);
assert(Math.abs(bill.computeCost - 0.3684) < 0.0001, `算力成本精确计算 (¥${bill.computeCost})`);
assert(Math.abs(bill.corpusRoyalty - 0.6) < 0.0001, `语料分润与 PRD 示例一致 (¥${bill.corpusRoyalty})`);
assert(Math.abs(bill.total - 0.9684) < 0.0001, `总费用含语料分润精确计算 (¥${bill.total})`);

// 3. 语料库 JSON 合法性
console.log('\n=== 3. 主流价值语料库 ===');
const corpus = JSON.parse(readFileSync(join(projectRoot, 'data/mainstream_corpus.json'), 'utf8'));
assert(corpus.length >= 8, `语料条数充足 (${corpus.length} 条)`);
assert(
  corpus.every((e) => e.id && e.text && e.source && Array.isArray(e.keywords) && Array.isArray(e.tags)),
  '全部语料字段完整',
);

// 4. 雷区措辞词典 + 扫描验证
console.log('\n=== 4. 雷区措辞词典扫描 ===');
const taboo = JSON.parse(readFileSync(join(projectRoot, 'data/taboo_words.json'), 'utf8'));
const allWords = Object.values(taboo['高危词']).flat();
assert(allWords.length >= 25, `高危词库覆盖 (${allWords.length} 个词条)`);
const sampleDraft = '该事件系个别员工个人行为，我们深表遗憾，请以官方通报为准，我司产品绝对安全。';
const matchedWords = allWords.filter((w) => sampleDraft.includes(w));
assert(matchedWords.length >= 3, `示例雷稿命中高危词 (${matchedWords.join(' / ')})`);

// 5. 三套预录制路演快照 Merkle 完整性校验
console.log('\n=== 5. 三套路演快照哈希链完整性 ===');
const snapSrc = readFileSync(join(projectRoot, 'data/stage_replay_snapshot.ts'), 'utf8');
const receiptRegex = /auditHash: '([a-f0-9]+)',\s+simulationHash: '([a-f0-9]+)',\s+rewriteHash: '([a-f0-9]+)',\s+signatureHash: '([a-f0-9]+)',\s+merkleRoot: '([a-f0-9]+)',\s+txHash: '(pxl_[a-f0-9]+)'/g;
let snapCount = 0;
for (const m of snapSrc.matchAll(receiptRegex)) {
  snapCount++;
  const [, a, s, r, , mr, tx] = m;
  const expectedRoot = merkleRoot([a, s, r]);
  const expectedTx = `pxl_${sha256(expectedRoot).slice(0, 40)}`;
  assert(mr === expectedRoot && tx === expectedTx, `快照 #${snapCount} Merkle Root 与 TxHash 校验通过`);
}
assert(snapCount === 3, `覆盖全部 3 套演示剧本离线快照 (实际: ${snapCount})`);

if (failed > 0) {
  console.error(`\n❌ 冒烟测试失败：${failed} 项未通过`);
  process.exit(1);
}
console.log('\n✅ 全部冒烟与逻辑回归测试通过！');
