// Step3 红军定调重写服务：吸收一审硬伤 + 二审蓝军雷点，RAG 主流价值语料，生成 V2 稿并复测爆雷率
// 无 Key 时走确定性四段式模板降级，保证「审校 → 重写」本地闭环可用。

import { callLLMWithUsage, loadLLMConfig, parseJSON, type LLMCaller, type LLMClientConfig } from '../llm/client';
import { buildReevalPrompt, buildRewritePrompt } from '../llm/prompts';
import { PERSONAS } from '../llm/personas';
import { corpusContext } from '../rag/matcher';
import { factsToText, publicFacts } from '../domain/facts';
import { scanTabooWords } from '../audit/tabooScanner';
import type { AuditIssue, BrawlComment, DraftInput, FactItem, RewriteResult } from '@/types/sandbox';

export interface RewriteInput {
  draft: DraftInput;
  facts: FactItem[];
  blastRate?: number;
  comments: BrawlComment[];
  auditIssues: AuditIssue[];
  auditScore?: number;
}

export interface RewriteDeps {
  call?: LLMCaller;
  cfg?: LLMClientConfig;
  signal?: AbortSignal;
}

/** 推演前爆雷率基线：优先用最近一轮推演，其次用审校分折算，最后保守取 75 */
export function baselineBlastRate(input: Pick<RewriteInput, 'blastRate' | 'auditScore'>): number {
  if (typeof input.blastRate === 'number') return Math.round(input.blastRate);
  if (typeof input.auditScore === 'number') return Math.max(25, 100 - Math.round(input.auditScore));
  return 75;
}

/** 规则复测：按 V2 残留高危词数估算爆雷率（LLM 复测失败时的确定性兜底） */
export function ruleBasedReeval(v2Body: string): { blastRateAfter: number; evaluation: string } {
  const remaining = scanTabooWords(v2Body);
  return {
    blastRateAfter: Math.max(8, Math.min(45, 10 + remaining.length * 11)),
    evaluation:
      remaining.length === 0
        ? 'V2 稿已清除全部高危雷区措辞，回应坦诚且具备可执行整改路径，次生舆情风险显著受控。'
        : `V2 稿仍残留 ${remaining.length} 处高危措辞（${remaining.map((t) => t.word).join('、')}），建议进一步微调。`,
  };
}

/** 无 Key 降级：按「真诚共情 → 坦诚事实 → 明确担责 → 长效整改」四段式模板生成 V2 */
export function buildLocalFallbackRewrite(input: RewriteInput, corpusRefs: string[]): RewriteResult {
  const facts = publicFacts(input.facts);
  const factLines = facts.length
    ? facts.map((f) => `${f.statement}（来源：${f.source}）`).join('；')
    : '相关情况正在调查中，我们将以调查结论为准第一时间如实公布';
  const subject = input.draft.title.replace(/^关于/, '').replace(/的(声明|说明|通报|情况说明)$/, '') || '此次事件';
  const body = [
    `针对${subject}，我们向所有受到影响的公众诚恳致歉。这件事本不该发生，我们没有任何理由推脱。`,
    `经核实：${factLines}。`,
    '我们对此负有不可推卸的管理责任。即日起由主要负责人牵头成立专项工作组，全面排查同类问题，对相关责任人依规严肃问责，并为受影响的群众提供畅通的诉求与补偿渠道。',
    '后续我们将建立常态化自查与第三方监督机制，每周向社会公开整改进展，诚恳接受媒体和公众监督。',
  ].join('\n\n');
  const reeval = ruleBasedReeval(body);
  const before = baselineBlastRate(input);
  return {
    title: `关于${subject}的致歉与整改通报`,
    body,
    resolvedIssues: [
      '删除甩锅与免责表述，明确企业主体责任',
      '以可公开的已核实事实替代模糊官话',
      '补充负责人、问责与补偿等可执行措施',
      '增加定期公开进展与接受监督的长效机制',
    ],
    corpusRefs,
    blastRateBefore: before,
    blastRateAfter: Math.min(before, reeval.blastRateAfter),
    blastRateEvaluation: `（本地模板降级）${reeval.evaluation}`,
    usageTokens: 0,
    mode: 'local_fallback',
  };
}

export async function runRewrite(input: RewriteInput, deps: RewriteDeps = {}): Promise<RewriteResult> {
  const draftBody = input.draft.body;
  const factText = factsToText(input.facts);
  const blastRate = baselineBlastRate(input);

  // 蓝军雷点：按点赞取 Top 12（高赞 = 传播力强 = 最该化解）
  const landmines = [...input.comments]
    .sort((a, b) => b.likes - a.likes)
    .slice(0, 12)
    .map((c) => `${PERSONAS[c.persona]?.name ?? c.persona}（👍${c.likes}）：${c.text}`);
  const auditLines = input.auditIssues.slice(0, 8).map((i) => `「${i.quote}」${i.problem}`);

  const { text: corpusText, refs: corpusRefs } = corpusContext(
    `${draftBody} ${landmines.join(' ')} ${auditLines.join(' ')}`,
    5,
  );

  const cfg = deps.cfg ?? loadLLMConfig();
  if (!cfg.apiKey) return buildLocalFallbackRewrite(input, corpusRefs);
  const call = deps.call ?? callLLMWithUsage;

  // 1. 生成 V2 定调重写稿
  const gen = await call(
    buildRewritePrompt(
      draftBody,
      factText,
      blastRate,
      landmines.map((s) => `- ${s}`).join('\n'),
      corpusText,
      auditLines.map((s) => `- ${s}`).join('\n'),
    ),
    '你是红军首席公关官，擅长以「真诚共情→坦诚事实→明确担责→长效整改」范式逆转危机舆论。',
    cfg,
    { temperature: 0.65, json: true, signal: deps.signal },
  );
  const parsed = parseJSON<{ title?: string; body?: string; resolvedIssues?: unknown }>(gen.content);
  const v2Body = String(parsed.body ?? '').trim();
  if (!v2Body) throw new Error('红军重写未返回有效正文，请重试');
  const v2Title = String(parsed.title ?? '').trim() || '关于相关情况的诚恳致歉与整改通报';
  const resolvedIssues = Array.isArray(parsed.resolvedIssues)
    ? parsed.resolvedIssues.filter((s): s is string => typeof s === 'string').slice(0, 8)
    : [];

  // 2. V2 爆雷率复测（LLM 复核，失败则规则兜底）
  let { blastRateAfter, evaluation } = ruleBasedReeval(v2Body);
  let reevalTokens = 0;
  try {
    const reeval = await call(
      buildReevalPrompt(draftBody, v2Body, factText, blastRate, scanTabooWords(v2Body).length),
      '你是客观严谨的舆情压力测试复核官，仅输出 JSON。',
      cfg,
      { temperature: 0.2, json: true, timeoutMs: 25_000, signal: deps.signal },
    );
    reevalTokens = reeval.totalTokens;
    const json = parseJSON<{ blastRateAfter?: number; evaluation?: string }>(reeval.content);
    if (Number.isFinite(Number(json.blastRateAfter))) {
      blastRateAfter = Math.round(Math.min(100, Math.max(0, Number(json.blastRateAfter))));
    }
    if (typeof json.evaluation === 'string' && json.evaluation.trim()) evaluation = json.evaluation.trim();
  } catch {
    // 复测超时平滑使用规则估算，不阻断主流程
  }

  return {
    title: v2Title,
    body: v2Body,
    resolvedIssues,
    corpusRefs,
    blastRateBefore: blastRate,
    blastRateAfter,
    blastRateEvaluation: evaluation,
    usageTokens: gen.totalTokens + reevalTokens,
    mode: 'llm',
  };
}
