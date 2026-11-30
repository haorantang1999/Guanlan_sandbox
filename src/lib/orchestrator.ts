// 危机公关红蓝对抗推演沙盘 — 沙盘编排层（多智能体并发调度核心）
// 依据：文档 §四「导演编排 + 分轮流式吐帧，3 轮 12–15 秒播完」
// 策略：每轮 6 个蓝军 Agent 并发调 LLM（带事实清单 + 跨轮盖楼历史 + 突发事件注入）
//       → 汇总后由研判官产出连续演化遥测 → 逐条 SSE 推送并回传真实词元用量

import { callLLMWithUsage, loadLLMConfig, parseJSON } from './llm/client';
import { buildBrawlCommentPrompt, buildTelemetryPrompt } from './llm/prompts';
import { PERSONAS } from './llm/personas';
import { formatCorpusForPrompt, searchCorpus } from './rag/matcher';
import {
  VALID_TRIGGERS,
  type BrawlComment,
  type DraftInput,
  type FactItem,
  type InjectEvent,
  type PersonaId,
  type RoundId,
  type RoundTelemetry,
  type SandboxState,
  type TriggerId,
} from '../types/sandbox';

const ROUNDS: { id: RoundId; label: string; tBase: number; tStep: number }[] = [
  { id: 'r1_1h', label: '1h 发酵期', tBase: 0, tStep: 15 },
  { id: 'r2_6h', label: '6h 破圈期（互撕高潮）', tBase: 60, tStep: 60 },
  { id: 'r3_24h', label: '24h 定调期', tBase: 360, tStep: 270 },
];

interface CommentRaw {
  text?: string;
  replyTo?: string | null;
  sentiment?: number;
  likes?: number;
  infectCount?: number;
  triggers?: string[];
}

interface TelemetryRaw {
  blastRate?: number;
  hotTopics?: string[];
  stanceDist?: { red?: number; blue?: number; neutral?: number };
  sentimentCurve?: { t?: number; value?: number }[];
  focusShift?: string;
}

export interface SimulateContext {
  draft: DraftInput;
  facts: FactItem[];
  injectEvents?: InjectEvent[];
}

export type SimulationEvent =
  | { type: 'round_start'; data: { round: RoundId; label: string } }
  | { type: 'inject'; data: InjectEvent }
  | { type: 'comment'; data: BrawlComment }
  | { type: 'telemetry'; data: RoundTelemetry }
  | { type: 'usage'; data: { stage: 'simulate'; tokens: number } };

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function normalizeStanceDist(raw?: { red?: number; blue?: number; neutral?: number }) {
  const r = Math.max(0, Number(raw?.red ?? 0.08));
  const b = Math.max(0, Number(raw?.blue ?? 0.72));
  const n = Math.max(0, Number(raw?.neutral ?? 0.2));
  const sum = r + b + n;
  if (sum <= 0) return { red: 0.1, blue: 0.7, neutral: 0.2 };
  return {
    red: Number((r / sum).toFixed(2)),
    blue: Number((b / sum).toFixed(2)),
    neutral: Number((1 - Number((r / sum).toFixed(2)) - Number((b / sum).toFixed(2))).toFixed(2)),
  };
}

function normalizeTriggers(raw?: string[], fallback: TriggerId[] = []): TriggerId[] {
  if (!Array.isArray(raw)) return fallback;
  const valid = raw.filter((t): t is TriggerId => VALID_TRIGGERS.includes(t as TriggerId));
  return valid.length > 0 ? Array.from(new Set(valid)).slice(0, 3) : fallback;
}

/**
 * 运行 3 轮红蓝对抗推演，逐事件回调。
 * @param onEvent 每产生一条事件即回调，供 SSE 推送
 */
export async function runSimulation(
  ctx: SimulateContext,
  onEvent: (evt: SimulationEvent) => void,
): Promise<{ totalTokens: number }> {
  const cfg = loadLLMConfig();
  if (!cfg.apiKey) {
    throw new Error('LLM_API_KEY 未配置，无法运行实时 LLM 推演（请切换「路演回放」模式，或在 .env 中配置 LLM_API_KEY）');
  }

  const draftBody = ctx.draft.body;
  const factText = factsToText(ctx.facts);
  const injectEvents = ctx.injectEvents ?? [];
  const personaIds = Object.keys(PERSONAS) as PersonaId[];

  let commentId = 0;
  let totalTokens = 0;
  let prevBlastRate: number | null = null;
  const historyComments: BrawlComment[] = [];

  for (const round of ROUNDS) {
    onEvent({ type: 'round_start', data: { round: round.id, label: round.label } });

    // 检查本轮是否有上帝视角突发事件注入
    const roundInjects = injectEvents.filter((e) => e.atRound === round.id);
    for (const inj of roundInjects) {
      onEvent({ type: 'inject', data: inj });
    }
    const injectedText = roundInjects.map((e) => `- ${e.description}`).join('\n');

    // 取前序回合中按点赞排序的 Top 6 评论作为跨轮盖楼上下文
    const validIds = new Set(historyComments.map((c) => c.id));
    const recentComments = [...historyComments]
      .sort((a, b) => b.likes - a.likes)
      .slice(0, 6)
      .map((c) => `[${c.id}] ${PERSONAS[c.persona]?.name ?? c.persona}（👍${c.likes}）：${c.text}`)
      .join('\n');

    const commentPrompts = personaIds.map((pid) => {
      const persona = PERSONAS[pid];
      return {
        pid,
        prompt: buildBrawlCommentPrompt(
          pid,
          persona.systemPrompt,
          draftBody,
          round.label,
          recentComments,
          factText,
          injectedText,
        ),
      };
    });

    // 6 个蓝军并发调用（导演编排：一轮一批）
    const results = await Promise.all(
      commentPrompts.map(async ({ pid, prompt }) => {
        try {
          const { content, totalTokens: used } = await callLLMWithUsage(prompt, '', cfg, {
            temperature: 0.85,
            json: true,
            reasoningEffort: 'low',
          });
          totalTokens += used;
          const parsed = parseJSON<CommentRaw>(content);
          return { pid, parsed };
        } catch {
          return {
            pid,
            parsed: {
              text: '（该网民发言因模型超时暂缺）',
              replyTo: null,
              sentiment: -0.3,
              likes: 120,
              infectCount: 40,
              triggers: PERSONAS[pid].triggers.slice(0, 1),
            } as CommentRaw,
          };
        }
      }),
    );

    const roundComments: BrawlComment[] = [];
    for (const { pid, parsed } of results) {
      const replyTo = parsed.replyTo && validIds.has(parsed.replyTo) ? parsed.replyTo : null;
      const comment: BrawlComment = {
        id: `c${commentId++}`,
        persona: pid,
        text: (parsed.text ?? '').trim() || '（该观点暂缺）',
        replyTo,
        sentiment: Number(clamp(Number(parsed.sentiment ?? -0.5), -1, 1).toFixed(2)),
        likes: Math.round(clamp(Number(parsed.likes ?? 300), 10, 50000)),
        infectCount: Math.round(clamp(Number(parsed.infectCount ?? 150), 0, 50000)),
        round: round.id,
        triggers: normalizeTriggers(parsed.triggers, PERSONAS[pid].triggers.slice(0, 1)),
        ...(roundInjects.length > 0 ? { injectedTrigger: roundInjects[0].description } : {}),
      };
      roundComments.push(comment);
      historyComments.push(comment);
      onEvent({ type: 'comment', data: comment });
    }

    // 研判官产出本轮遥测（带 prevBlastRate 与突发事件上下文）
    const commentsText = roundComments
      .map((c) => `[${c.id}｜${PERSONAS[c.persona]?.name ?? c.persona}｜情绪:${c.sentiment}｜赞:${c.likes}] ${c.text}`)
      .join('\n');
    const telePrompt = buildTelemetryPrompt(
      draftBody,
      round.label,
      commentsText,
      prevBlastRate,
      injectedText,
    );

    let telemetry: RoundTelemetry;
    try {
      const { content: teleContent, totalTokens: teleUsed } = await callLLMWithUsage(
        telePrompt,
        '你是资深舆情研判官，输出严谨的量化 JSON',
        cfg,
        { temperature: 0.3, json: true, reasoningEffort: 'low' },
      );
      totalTokens += teleUsed;
      const tRaw = parseJSON<TelemetryRaw>(teleContent);
      const blastRate = Math.round(clamp(Number(tRaw.blastRate ?? (prevBlastRate ?? 55) + 12), 0, 100));
      const curve =
        Array.isArray(tRaw.sentimentCurve) && tRaw.sentimentCurve.length >= 2
          ? tRaw.sentimentCurve.map((pt, idx) => ({
              t: Number.isFinite(Number(pt.t)) ? Number(pt.t) : round.tBase + idx * round.tStep,
              value: Number(clamp(Number(pt.value ?? -0.5), -1, 1).toFixed(2)),
            }))
          : [0, 1, 2, 3, 4].map((idx) => ({
              t: round.tBase + idx * round.tStep,
              value: Number(clamp(-0.35 - idx * 0.1, -1, 1).toFixed(2)),
            }));

      telemetry = {
        round: round.id,
        label: round.label,
        blastRate,
        hotTopics:
          Array.isArray(tRaw.hotTopics) && tRaw.hotTopics.length > 0
            ? tRaw.hotTopics.slice(0, 4)
            : ['#企业危机回应争议#', '#公众信任危机#'],
        stanceDist: normalizeStanceDist(tRaw.stanceDist),
        sentimentCurve: curve,
        focusShift: tRaw.focusShift?.trim() || '舆论正从单一事实争议向企业态度与责任担当蔓延',
        ...(roundInjects.length > 0 ? { injectedEvents: roundInjects.map((e) => e.description) } : {}),
      };
    } catch {
      const avgSent =
        roundComments.reduce((s, c) => s + c.sentiment, 0) / Math.max(roundComments.length, 1);
      const fallbackRate = Math.round(
        clamp((prevBlastRate ?? 50) + 14 + roundInjects.length * 10, 10, 96),
      );
      telemetry = {
        round: round.id,
        label: round.label,
        blastRate: fallbackRate,
        hotTopics: ['#声明回应引争议#', '#舆情持续发酵#'],
        stanceDist: { red: 0.06, blue: 0.78, neutral: 0.16 },
        sentimentCurve: [0, 1, 2, 3, 4].map((idx) => ({
          t: round.tBase + idx * round.tStep,
          value: Number(clamp(avgSent, -1, 1).toFixed(2)),
        })),
        focusShift: '评论区质疑持续发酵，舆论焦点向企业公关诚意集中',
        ...(roundInjects.length > 0 ? { injectedEvents: roundInjects.map((e) => e.description) } : {}),
      };
    }

    prevBlastRate = telemetry.blastRate;
    onEvent({ type: 'telemetry', data: telemetry });
    onEvent({ type: 'usage', data: { stage: 'simulate', tokens: totalTokens } });
  }

  return { totalTokens };
}

/** 事实清单格式化（标明是否可公开引用） */
export function factsToText(facts: FactItem[]): string {
  if (!facts?.length) return '';
  return facts
    .map((f) => `- [${f.id}｜${f.source}｜${f.citable ? '可公开' : '不可公开'}] ${f.statement}`)
    .join('\n');
}

/** 语料检索工具（同时返回拼装文本与命中的语料 IDs） */
export function corpusForQueryWithRefs(query: string, topK = 5): { text: string; refs: string[] } {
  const entries = searchCorpus(query, topK);
  return {
    text: formatCorpusForPrompt(entries),
    refs: entries.map((e) => e.id),
  };
}

/** 兼容旧签名 */
export function corpusForQuery(query: string): string {
  return corpusForQueryWithRefs(query, 5).text;
}

export type { SandboxState };
