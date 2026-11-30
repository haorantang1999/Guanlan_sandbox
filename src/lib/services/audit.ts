// Step1 左脑审校服务：规则词典秒扫 + LLM 语义核查融合；无 Key 时确定性本地降级

import { callLLMWithUsage, loadLLMConfig, parseJSON, type LLMCaller, type LLMClientConfig } from '../llm/client';
import { buildAuditPrompt } from '../llm/prompts';
import { corpusContext } from '../rag/matcher';
import { factsToText } from '../domain/facts';
import {
  buildLocalFallbackAudit,
  computeAuditScore,
  mergeAuditIssues,
  scanTabooWords,
  tabooHitsToAuditIssues,
} from '../audit/tabooScanner';
import type { AuditIssue, AuditResult, FactItem } from '@/types/sandbox';

export interface AuditDeps {
  call?: LLMCaller;
  cfg?: LLMClientConfig;
  signal?: AbortSignal;
}

export async function runAudit(
  input: { facts: FactItem[]; draftBody: string },
  deps: AuditDeps = {},
): Promise<AuditResult> {
  const { facts, draftBody } = input;
  const { text: corpusText, refs: corpusRefs } = corpusContext(draftBody, 5);
  const cfg = deps.cfg ?? loadLLMConfig();
  if (!cfg.apiKey) {
    return buildLocalFallbackAudit(facts, draftBody, corpusRefs);
  }

  // 1. 确定性雷区词典秒扫
  const ruleIssues = tabooHitsToAuditIssues(scanTabooWords(draftBody));

  // 2. LLM 深度事实冲突与免责边界审校
  const call = deps.call ?? callLLMWithUsage;
  const { content, totalTokens } = await call(
    buildAuditPrompt(factsToText(facts), draftBody, corpusText),
    '你是严谨的企业危机公关左脑合规审校官，严格按 JSON Schema 输出。',
    cfg,
    { temperature: 0.2, json: true, signal: deps.signal },
  );
  const llm = parseJSON<{ score?: number; passed?: boolean; issues?: Partial<AuditIssue>[] }>(content);

  // 3. 融合去重；取 LLM 分与规则分中更审慎（更低）者，防止漏判
  const issues = mergeAuditIssues(ruleIssues, Array.isArray(llm.issues) ? llm.issues : []);
  const computedScore = computeAuditScore(issues);
  const llmScore = Number.isFinite(Number(llm.score))
    ? Math.min(100, Math.max(0, Math.round(Number(llm.score))))
    : computedScore;

  return {
    score: Math.min(llmScore, computedScore),
    issues,
    passed: issues.every((i) => i.severity !== 'critical' && i.severity !== 'high'),
    corpusRefs,
    usageTokens: totalTokens,
    mode: 'llm',
  };
}
