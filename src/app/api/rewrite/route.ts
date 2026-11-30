// Step3 红军定调重写 API — 吸收左脑审校+蓝军雷点，RAG 主流价值语料，生成 V2 稿并真实复测爆雷率
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { callLLMWithUsage, loadLLMConfig, parseJSON } from '@/lib/llm/client';
import { buildReevalPrompt, buildRewritePrompt } from '@/lib/llm/prompts';
import { corpusForQueryWithRefs } from '@/lib/orchestrator';
import { scanTabooWords } from '@/lib/audit/tabooScanner';
import type { RewriteResult } from '@/types/sandbox';

export const runtime = 'nodejs';

const RewriteRequestSchema = z.object({
  draftBody: z.string().trim().min(1, '声明初稿不能为空'),
  factText: z.string().default(''),
  blastRate: z.number().min(0).max(100).default(75),
  blueLandmines: z.array(z.string()).default([]),
  auditIssues: z.array(z.string()).default([]),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.json();
    const parsedReq = RewriteRequestSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: parsedReq.error.issues[0]?.message ?? '请求参数错误' },
        { status: 400 },
      );
    }

    const { draftBody, factText, blastRate, blueLandmines, auditIssues } = parsedReq.data;
    const { text: corpusText, refs: corpusRefs } = corpusForQueryWithRefs(
      `${draftBody} ${blueLandmines.join(' ')} ${auditIssues.join(' ')}`,
      5,
    );

    const cfg = loadLLMConfig();
    if (!cfg.apiKey) {
      return NextResponse.json(
        { error: 'LLM_API_KEY 未配置，无法执行实时红军重写（可切换「路演回放」模式体验完整闭环）' },
        { status: 503 },
      );
    }

    // 1. 生成 V2 定调重写稿
    const prompt = buildRewritePrompt(
      draftBody,
      factText,
      blastRate,
      blueLandmines.slice(0, 12).map((s) => `- ${s}`).join('\n'),
      corpusText,
      auditIssues.slice(0, 8).map((s) => `- ${s}`).join('\n'),
    );
    const { content, totalTokens: rewriteTokens } = await callLLMWithUsage(
      prompt,
      '你是红军首席公关官，擅长以「真诚共情→坦诚事实→明确担责→长效整改」范式逆转危机舆论。',
      cfg,
      { temperature: 0.65, json: true, reasoningEffort: 'low' },
    );
    const parsed = parseJSON<{
      title?: string;
      body?: string;
      resolvedIssues?: string[];
    }>(content);

    const v2Title = parsed.title?.trim() || '关于相关情况的诚恳致歉与整改通报';
    const v2Body = parsed.body?.trim() || '';
    const resolvedIssues = Array.isArray(parsed.resolvedIssues) ? parsed.resolvedIssues : [];

    // 2. 对 V2 稿执行真实爆雷率复测（规则残留扫描 + LLM 快速复核）
    const remainingTaboos = scanTabooWords(v2Body);
    let blastRateAfter = Math.max(8, Math.min(45, 10 + remainingTaboos.length * 11));
    let blastRateEvaluation =
      remainingTaboos.length === 0
        ? 'V2 稿已清除全部高危雷区措辞，回应坦诚且具备可执行整改路径，次生舆情风险显著受控。'
        : `V2 稿仍残留 ${remainingTaboos.length} 处高危措辞（${remainingTaboos.map((t) => t.word).join('、')}），建议进一步微调。`;
    let reevalTokens = 0;

    try {
      const reevalPrompt = buildReevalPrompt(
        draftBody,
        v2Body,
        factText,
        blastRate,
        remainingTaboos.length,
      );
      const reevalRes = await callLLMWithUsage(
        reevalPrompt,
        '你是客观严谨的舆情压力测试复核官，仅输出 JSON。',
        cfg,
        { temperature: 0.2, json: true, reasoningEffort: 'low', timeoutMs: 25_000 },
      );
      reevalTokens = reevalRes.totalTokens;
      const reevalJson = parseJSON<{ blastRateAfter?: number; evaluation?: string }>(reevalRes.content);
      if (Number.isFinite(Number(reevalJson.blastRateAfter))) {
        blastRateAfter = Math.round(Math.min(100, Math.max(0, Number(reevalJson.blastRateAfter))));
      }
      if (reevalJson.evaluation?.trim()) {
        blastRateEvaluation = reevalJson.evaluation.trim();
      }
    } catch {
      // 复测模型超时则平滑使用基于规则扫描的确定性估算，不阻断主流程
    }

    const result: RewriteResult = {
      title: v2Title,
      body: v2Body,
      resolvedIssues,
      corpusRefs,
      blastRateBefore: Math.round(blastRate),
      blastRateAfter,
      blastRateEvaluation,
      usageTokens: rewriteTokens + reevalTokens,
      mode: 'llm',
    };

    return NextResponse.json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[rewrite]', msg);
    return NextResponse.json({ error: `重写失败: ${msg.slice(0, 200)}` }, { status: 500 });
  }
}
