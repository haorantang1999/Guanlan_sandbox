// 危机公关舆论攻防推演沙盘 — 实时推演 LLM 联调脚本
// 运行：node scripts/llm-integration.mjs
// 作用：绕过 HTTP 层，直接调用 LLM 验证四步引擎的 Prompt 输出质量与 JSON 可解析性
// 前置：项目根目录 .env 已配置 LLM_API_KEY（MiniMax）

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '..');

// 读取 .env（简单解析，避免依赖 dotenv）
function loadEnv() {
  const env = {};
  try {
    const content = readFileSync(join(projectRoot, '.env'), 'utf8');
    for (const line of content.split('\n')) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim();
    }
  } catch {
    console.error('未找到 .env，请先创建（参考 .env.example）');
    process.exit(1);
  }
  return env;
}

const env = loadEnv();
const BASE_URL = env.LLM_BASE_URL || 'https://api.minimax.cn/v1';
const API_KEY = env.LLM_API_KEY;
const MODEL = env.LLM_MODEL_NAME || 'MiniMax-M3.1-Flash';
const REASONING_EFFORT = env.LLM_REASONING_EFFORT ?? (BASE_URL.includes('minimax') ? 'low' : '');

if (!API_KEY) {
  console.error('LLM_API_KEY 未配置');
  process.exit(1);
}

async function callLLM(messages, { temperature = 0.7, json = false } = {}) {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      temperature,
      // 与 src/lib/llm/client.ts 一致：仅在配置时发送厂商扩展参数
      ...(REASONING_EFFORT ? { reasoning_effort: REASONING_EFFORT } : {}),
      messages,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM 调用失败 (${res.status}): ${err.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

function parseJSON(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error('无法解析 JSON');
  }
}

// 测试剧本（餐饮连锁·食品安全事件）
const facts = [
  { source: '市监局通报', statement: '涉事门店确实存在后厨卫生违规，已被市场监管部门责令停业整改' },
  { source: '内部排查', statement: '问题发生在单一门店，尚未发现其他门店同类问题' },
  { source: '公司内部决定', statement: '涉事门店店长已被免职' },
];
const draftBody =
  '我们注意到网络上有关于我司个别门店后厨情况的讨论。该事件系个别员工个人行为，与公司整体运营无关。我司历来高度重视食品安全，相关方面正在处理中。对此我们深表遗憾，请广大消费者以官方通报为准。';

async function testAudit() {
  console.log('\n=== [1/4] 左脑审校 ===');
  const factText = facts.map((f) => `- [${f.source}] ${f.statement}`).join('\n');
  const prompt = `你是企业危机公关的「左脑合规审校官」。找出声明中会引发二次危机的硬伤。

【已核实客观事实清单】
${factText}

【拟发布公关声明初稿】
${draftBody}

请逐项审查（事实冲突/免责声明/措辞雷区），输出严格 JSON：
{"score":number,"passed":boolean,"issues":[{"severity":"critical|high|medium|low","category":"fact_conflict|overpromise|liability_gap|wording_risk","quote":string,"problem":string,"suggestion":string}]}`;
  const raw = await callLLM([{ role: 'user', content: prompt }], { temperature: 0.2, json: true });
  const r = parseJSON(raw);
  console.log('合规分:', r.score, '| 通过:', r.passed, '| 问题数:', r.issues?.length);
  r.issues?.slice(0, 3).forEach((i) => console.log(`  [${i.severity}] "${i.quote}" → ${i.problem}`));
  return r;
}

async function testBrawl(persona, personaSystem, roundLabel) {
  const prompt = `${personaSystem}

【当前企业声明】
${draftBody}

【当前舆论阶段】${roundLabel}

请以你的网民身份发表1条评论，输出严格JSON：
{"text":string,"replyTo":null,"sentiment":number,"likes":number,"infectCount":number,"triggers":string[]}`;
  const raw = await callLLM([{ role: 'user', content: prompt }], { temperature: 0.85, json: true });
  const r = parseJSON(raw);
  console.log(`  [${persona}] ${r.text}`);
  return r;
}

async function testSimulation() {
  console.log('\n=== [2/4] 右脑舆论推演（并发 6 类模拟网民）===');
  const personas = [
    ['细节较真型', '你是一名「细节较真型」网民，逐字核对数字与出处，克制锋利，每次发言不超80字，直指一处硬伤。'],
    ['微博冲塔型', '你是一名「微博冲塔型」网民，对声明天然不信任，短促情绪化，爱用「洗白」「甩锅」标签，不超40字。'],
    ['知乎理中客', '你是一名「知乎理中客」，先谢邀再分点论证，把事件上升到制度价值观层面，不超120字。'],
    ['翻旧账猎手', '你是一名「翻旧账猎手」，翻出企业历史黑料制造「惯犯」叙事，不超80字。'],
    ['切片断章取义型', '你是一名「切片断章取义型」网民，截取最具争议的一句话放大传播，短视频文案风，不超50字。'],
    ['中立吃瓜路人', '你是一名「中立吃瓜路人」，观望好奇，容易被高赞评论带动，不超30字。'],
  ];
  const comments = await Promise.all(
    personas.map(([name, sys]) => testBrawl(name, sys, '1h 发酵期')),
  );
  return comments;
}

async function testRewrite(blastRate) {
  console.log('\n=== [3/4] 公关定调重写 ===');
  const factText = facts.map((f) => `- [${f.source}] ${f.statement}`).join('\n');
  const prompt = `你是「首席公关官」，把被舆论围攻的声明重写成能逆转口碑的高情商定调稿。

【原声明 V1】${draftBody}
【已核实事实】${factText}
【当前爆雷率】${blastRate}%

重写范式：真诚共情→坦诚事实→明确担责→长效整改。避免「深表遗憾」「高度重视」等空话。输出严格JSON：
{"title":string,"body":string,"resolvedIssues":string[]}`;
  const raw = await callLLM([{ role: 'user', content: prompt }], { temperature: 0.7, json: true });
  const r = parseJSON(raw);
  console.log('标题:', r.title);
  console.log('正文:', r.body?.slice(0, 120) + '...');
  console.log('化解雷点:', r.resolvedIssues?.join('、'));
  return r;
}

async function main() {
  console.log(`LLM 联调开始 | base_url=${BASE_URL} | model=${MODEL}`);
  const t0 = Date.now();
  try {
    await testAudit();
    await testSimulation();
    await testRewrite(86);
    console.log(`\n✅ 实时推演 LLM 联调全部通过，耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (e) {
    console.error('\n❌ 联调失败:', e.message);
    process.exit(1);
  }
}

main();
