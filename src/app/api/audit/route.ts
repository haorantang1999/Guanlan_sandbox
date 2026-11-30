// Step1 左脑审校 API — 规则词典秒扫 + LLM 语义核查融合 + 无 Key 本地降级
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { callLLMWithUsage, loadLLMConfig, parseJSON } from '@/lib/llm/client';
import { buildAuditPrompt } from '@/lib/llm/prompts';
import { formatCorpusForPrompt, searchCorpus } from '@/lib/rag/matcher';
import {
  buildLocalFallbackAudit,
  computeAuditScore,
  mergeAuditIssues,
  scanTabooWords,
  tabooHitsToAuditIssues,
} from '@/lib/audit/tabooScanner';
import { factsToText } from '@/lib/orchestrator';
import type { AuditIssue, AuditResult } from '@/types/sandbox';

export const runtime = 'nodejs';

const AuditRequestSchema = z.object({
  facts: z
    .array(
      z.object({
        id: z.string(),
        statement: z.string(),
        source: z.string(),
        citable: z.boolean().default(true),
      }),
    )
    .default([]),
  draftBody: z.string().trim().min(1, '声明初稿不能为空'),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsedReq = AuditRequestSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: parsedReq.error.issues[0]?.message ?? '请求参数格式错误' },
        { status: 400 },
      );
    }

    const { facts, draftBody } = parsedReq.data;
    const hits = searchCorpus(draftBody, 5);
    const corpusRefs = hits.map((h) => h.id);
    const corpusText = formatCorpusForPrompt(hits);

    const cfg = loadLLMConfig();
    if (!cfg.apiKey) {
      // 无 LLM_API_KEY 时自动降级为确定性规则词典 + 脱敏检查，不直接报 503 阻塞体验
      const fallback = buildLocalFallbackAudit(facts, draftBody, corpusRefs);
      return NextResponse.json(fallback);
    }

    // 1. 确定性雷区词典秒扫
    const ruleIssues = tabooHitsToAuditIssues(scanTabooWords(draftBody));

    // 2. LLM 深度事实冲突与免责边界审校
    const factText = factsToText(facts);
    const prompt = buildAuditPrompt(factText, draftBody, corpusText);
    const { content, totalTokens } = await callLLMWithUsage(
      prompt,
      '你是严谨的企业危机公关左脑合规审校官，严格按 JSON Schema 输出。',
      cfg,
      { temperature: 0.2, json: true, reasoningEffort: 'low' },
    );
    const llmParsed = parseJSON<{
      score?: number;
      passed?: boolean;
      issues?: Partial<AuditIssue>[];
    }>(content);

    // 3. 融合去重并规范化字段
    const mergedIssues = mergeAuditIssues(ruleIssues, llmParsed.issues ?? []);
    const computedScore = computeAuditScore(mergedIssues);
    const llmScore = Number.isFinite(Number(llmParsed.score))
      ? Math.min(100, Math.max(0, Math.round(Number(llmParsed.score))))
      : computedScore;
    // 取两者中更审慎（更低）的合规分，防止漏判
    const finalScore = Math.min(llmScore, computedScore);
    const passed = mergedIssues.every((i) => i.severity !== 'critical' && i.severity !== 'high');

    const result: AuditResult = {
      score: finalScore,
      issues: mergedIssues,
      passed,
      corpusRefs,
      usageTokens: totalTokens,
      mode: 'llm',
    };

    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[audit]', msg);
    return NextResponse.json({ error: `审校失败: ${msg.slice(0, 200)}` }, { status: 500 });
  }
}
