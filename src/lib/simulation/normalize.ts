// 推演结果归一化（纯函数，便于单测）：对 LLM 输出的情绪、点赞、阵营、触发机制、遥测做严格边界约束

import { PERSONAS } from '../llm/personas';
import {
  ROUND_META,
  VALID_TRIGGERS,
  type BrawlComment,
  type InjectEvent,
  type PersonaId,
  type RoundId,
  type RoundTelemetry,
  type TriggerId,
} from '@/types/sandbox';

export interface CommentRaw {
  text?: string;
  replyTo?: string | null;
  sentiment?: number;
  likes?: number;
  infectCount?: number;
  triggers?: string[];
}

export interface TelemetryRaw {
  blastRate?: number;
  hotTopics?: string[];
  stanceDist?: { red?: number; blue?: number; neutral?: number };
  sentimentCurve?: { t?: number; value?: number }[];
  focusShift?: string;
}

export function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function normalizeStanceDist(raw?: { red?: number; blue?: number; neutral?: number }) {
  const r = Math.max(0, Number(raw?.red ?? 0.08)) || 0;
  const b = Math.max(0, Number(raw?.blue ?? 0.72)) || 0;
  const n = Math.max(0, Number(raw?.neutral ?? 0.2)) || 0;
  const sum = r + b + n;
  if (sum <= 0) return { red: 0.1, blue: 0.7, neutral: 0.2 };
  const red = Number((r / sum).toFixed(2));
  const blue = Number((b / sum).toFixed(2));
  return { red, blue, neutral: Number(Math.max(0, 1 - red - blue).toFixed(2)) };
}

export function normalizeTriggers(raw?: unknown, fallback: TriggerId[] = []): TriggerId[] {
  if (!Array.isArray(raw)) return fallback;
  const valid = raw.filter((t): t is TriggerId => VALID_TRIGGERS.includes(t as TriggerId));
  return valid.length > 0 ? Array.from(new Set(valid)).slice(0, 3) : fallback;
}

/** 模型超时/解析失败时的占位评论（保证每轮 6 席位完整，不阻断流程） */
export function fallbackCommentRaw(pid: PersonaId): CommentRaw {
  return {
    text: '（该网民发言因模型超时暂缺）',
    replyTo: null,
    sentiment: -0.3,
    likes: 120,
    infectCount: 40,
    triggers: PERSONAS[pid].triggers.slice(0, 1),
  };
}

export function normalizeComment(
  raw: CommentRaw,
  ctx: { id: string; persona: PersonaId; round: RoundId; validReplyIds: Set<string>; injected?: InjectEvent },
): BrawlComment {
  const replyTo = typeof raw.replyTo === 'string' && ctx.validReplyIds.has(raw.replyTo) ? raw.replyTo : null;
  return {
    id: ctx.id,
    persona: ctx.persona,
    text: String(raw.text ?? '').trim().slice(0, 400) || '（该观点暂缺）',
    replyTo,
    sentiment: Number(clamp(Number(raw.sentiment ?? -0.5), -1, 1).toFixed(2)),
    likes: Math.round(clamp(Number(raw.likes ?? 300), 10, 50000)),
    infectCount: Math.round(clamp(Number(raw.infectCount ?? 150), 0, 50000)),
    round: ctx.round,
    triggers: normalizeTriggers(raw.triggers, PERSONAS[ctx.persona].triggers.slice(0, 1)),
    ...(ctx.injected ? { injectedTrigger: ctx.injected.description } : {}),
  };
}

export function normalizeTelemetry(
  raw: TelemetryRaw,
  ctx: { round: RoundId; prevBlastRate: number | null; injects: InjectEvent[] },
): RoundTelemetry {
  const meta = ROUND_META[ctx.round];
  const blastRate = Math.round(clamp(Number(raw.blastRate ?? (ctx.prevBlastRate ?? 55) + 12), 0, 100));
  const curve =
    Array.isArray(raw.sentimentCurve) && raw.sentimentCurve.length >= 2
      ? raw.sentimentCurve.slice(0, 8).map((pt, idx) => ({
          t: Number.isFinite(Number(pt?.t)) ? Number(pt.t) : meta.tBase + idx * meta.tStep,
          value: Number(clamp(Number(pt?.value ?? -0.5), -1, 1).toFixed(2)),
        }))
      : [0, 1, 2, 3, 4].map((idx) => ({
          t: meta.tBase + idx * meta.tStep,
          value: Number(clamp(-0.35 - idx * 0.1, -1, 1).toFixed(2)),
        }));
  const hotTopics = Array.isArray(raw.hotTopics)
    ? raw.hotTopics.filter((t) => typeof t === 'string' && t.trim()).slice(0, 4)
    : [];

  return {
    round: ctx.round,
    label: meta.label,
    blastRate,
    hotTopics: hotTopics.length > 0 ? hotTopics : ['#企业危机回应争议#', '#公众信任危机#'],
    stanceDist: normalizeStanceDist(raw.stanceDist),
    sentimentCurve: curve,
    focusShift: (typeof raw.focusShift === 'string' && raw.focusShift.trim()) || '舆论正从单一事实争议向企业态度与责任担当蔓延',
    ...(ctx.injects.length > 0 ? { injectedEvents: ctx.injects.map((e) => e.description) } : {}),
  };
}

/** 研判官调用失败时的确定性兜底遥测：基于本轮评论平均情绪 + 突发变量数演化 */
export function fallbackTelemetry(
  ctx: { round: RoundId; prevBlastRate: number | null; injects: InjectEvent[] },
  roundComments: BrawlComment[],
): RoundTelemetry {
  const meta = ROUND_META[ctx.round];
  const avgSent = roundComments.reduce((s, c) => s + c.sentiment, 0) / Math.max(roundComments.length, 1);
  return {
    round: ctx.round,
    label: meta.label,
    blastRate: Math.round(clamp((ctx.prevBlastRate ?? 50) + 14 + ctx.injects.length * 10, 10, 96)),
    hotTopics: ['#声明回应引争议#', '#舆情持续发酵#'],
    stanceDist: { red: 0.06, blue: 0.78, neutral: 0.16 },
    sentimentCurve: [0, 1, 2, 3, 4].map((idx) => ({
      t: meta.tBase + idx * meta.tStep,
      value: Number(clamp(avgSent, -1, 1).toFixed(2)),
    })),
    focusShift: '评论区质疑持续发酵，舆论焦点向企业公关诚意集中',
    ...(ctx.injects.length > 0 ? { injectedEvents: ctx.injects.map((e) => e.description) } : {}),
  };
}
