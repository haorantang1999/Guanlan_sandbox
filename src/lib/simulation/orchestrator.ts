// 危机公关舆论攻防推演沙盘 — 沙盘编排层（多智能体并发调度核心）
// 依据：PRD §1.5 / §5.5「3 轮推演 12–15 秒内播完 → 导演编排 + 分轮流式，不能串行调 20 次 LLM」
//
// 调度策略（流水线化）：
//   · 每轮 6 个网民 Agent 并发调用，谁先返回谁先推送（真流式，而非整批等待）；
//   · 研判官遥测与「下一轮网民发言」并行：第 N 轮遥测只依赖第 N 轮评论 + 第 N-1 轮爆雷率，
//     不阻塞第 N+1 轮网民发言。关键路径由「3×(评论批次 + 遥测)」= 6 段串行，缩短为「3×评论批次 + 1×遥测」= 4 段。
//   · 支持 AbortSignal：客户端中止/断开后立即停止后续 LLM 调用，避免空烧词元。
//   · 依赖注入 LLMCaller，便于单测替身与离线验证。

import { callLLMWithUsage, loadLLMConfig, parseJSON, type LLMCaller, type LLMClientConfig } from '../llm/client';
import { buildBrawlCommentPrompt, buildTelemetryPrompt } from '../llm/prompts';
import { DEFAULT_PERSONA_MIX, PERSONAS } from '../llm/personas';
import { factsToText, publicFacts } from '../domain/facts';
import {
  fallbackCommentRaw,
  fallbackTelemetry,
  normalizeComment,
  normalizeTelemetry,
  type CommentRaw,
  type TelemetryRaw,
} from './normalize';
import {
  ROUND_META,
  ROUND_ORDER,
  type BrawlComment,
  type DraftInput,
  type FactItem,
  type InjectEvent,
  type RoundId,
  type SimulationEvent,
} from '@/types/sandbox';

export interface SimulateContext {
  draft: DraftInput;
  facts: FactItem[];
  injectEvents?: InjectEvent[];
}

export interface SimulationDeps {
  call?: LLMCaller;
  cfg?: LLMClientConfig;
  signal?: AbortSignal;
  /** 单个网民发言超时（默认 20s，超时以占位评论补位） */
  commentTimeoutMs?: number;
  /** 研判官遥测超时（默认 25s，超时走确定性兜底） */
  telemetryTimeoutMs?: number;
}

export class MissingLLMKeyError extends Error {
  constructor() {
    super('LLM_API_KEY 未配置，无法运行实时 LLM 推演（请切换「路演回放」模式，或在 .env 中配置 LLM_API_KEY）');
    this.name = 'MissingLLMKeyError';
  }
}

export class SimulationAbortedError extends Error {
  constructor() {
    super('推演已中止');
    this.name = 'AbortError';
  }
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new SimulationAbortedError();
}

/**
 * 运行 3 轮舆论攻防推演，逐事件回调。
 * 事件顺序保证：同一回合内 round_start → inject → comment×6；该回合 telemetry 可能晚于下一回合 round_start 到达。
 */
export async function runSimulation(
  ctx: SimulateContext,
  onEvent: (evt: SimulationEvent) => void,
  deps: SimulationDeps = {},
): Promise<{ totalTokens: number; elapsedMs: number }> {
  const t0 = Date.now();
  const cfg = deps.cfg ?? loadLLMConfig();
  if (!cfg.apiKey) throw new MissingLLMKeyError();
  const call = deps.call ?? callLLMWithUsage;
  const { signal } = deps;
  const commentTimeoutMs = deps.commentTimeoutMs ?? 20_000;
  const telemetryTimeoutMs = deps.telemetryTimeoutMs ?? 25_000;

  const draftBody = ctx.draft.body;
  const publicFactText = factsToText(publicFacts(ctx.facts));
  const channelsText = (ctx.draft.channels ?? []).join('、');
  const injectEvents = ctx.injectEvents ?? [];

  let commentSeq = 0;
  let totalTokens = 0;
  const history: BrawlComment[] = [];

  /** 研判官遥测链：每一环产出本轮爆雷率，供下一环做跨轮演化 */
  let telemetryChain: Promise<number | null> = Promise.resolve(null);

  const runTelemetry = async (
    round: RoundId,
    roundComments: BrawlComment[],
    prevBlastRate: number | null,
    injects: InjectEvent[],
  ): Promise<number> => {
    throwIfAborted(signal);
    const injectedText = injects.map((e) => `- ${e.description}`).join('\n');
    const commentsText = roundComments
      .map((c) => `[${c.id}｜${PERSONAS[c.persona]?.name ?? c.persona}｜情绪:${c.sentiment}｜赞:${c.likes}] ${c.text}`)
      .join('\n');
    const tctx = { round, prevBlastRate, injects };
    let telemetry;
    try {
      const res = await call(
        buildTelemetryPrompt(draftBody, ROUND_META[round].label, commentsText, prevBlastRate, injectedText, channelsText),
        '你是资深舆情研判官，输出严谨的量化 JSON',
        cfg,
        { temperature: 0.3, json: true, timeoutMs: telemetryTimeoutMs, signal },
      );
      totalTokens += res.totalTokens;
      telemetry = normalizeTelemetry(parseJSON<TelemetryRaw>(res.content), tctx);
    } catch (e) {
      throwIfAborted(signal);
      console.warn(`[simulate] 研判官 ${round} 兜底：`, e instanceof Error ? e.message : e);
      telemetry = fallbackTelemetry(tctx, roundComments);
    }
    onEvent({ type: 'telemetry', data: telemetry });
    onEvent({ type: 'usage', data: { stage: 'simulate', tokens: totalTokens } });
    return telemetry.blastRate;
  };

  for (const round of ROUND_ORDER) {
    throwIfAborted(signal);
    const meta = ROUND_META[round];
    onEvent({ type: 'round_start', data: { round, label: meta.label } });

    const roundInjects = injectEvents.filter((e) => e.atRound === round);
    roundInjects.forEach((inj) => onEvent({ type: 'inject', data: inj }));
    const injectedText = roundInjects.map((e) => `- ${e.description}`).join('\n');

    // 前序回合按点赞 Top 6 作为跨轮盖楼上下文
    const validReplyIds = new Set(history.map((c) => c.id));
    const recentComments = [...history]
      .sort((a, b) => b.likes - a.likes)
      .slice(0, 6)
      .map((c) => `[${c.id}] ${PERSONAS[c.persona]?.name ?? c.persona}（👍${c.likes}）：${c.text}`)
      .join('\n');

    // 6 个网民 Agent 并发；每个返回即推送
    const roundComments = await Promise.all(
      DEFAULT_PERSONA_MIX.map(async (pid) => {
        let raw: CommentRaw;
        try {
          const res = await call(
            buildBrawlCommentPrompt({
              personaSystem: PERSONAS[pid].systemPrompt,
              draftBody,
              roundLabel: meta.label,
              recentComments,
              publicFactText,
              injectedEventsText: injectedText,
              channelsText,
            }),
            '',
            cfg,
            { temperature: 0.85, json: true, timeoutMs: commentTimeoutMs, signal },
          );
          totalTokens += res.totalTokens;
          raw = parseJSON<CommentRaw>(res.content);
        } catch {
          raw = fallbackCommentRaw(pid);
        }
        throwIfAborted(signal);
        const comment = normalizeComment(raw, {
          id: `c${commentSeq++}`,
          persona: pid,
          round,
          validReplyIds,
          injected: roundInjects[0],
        });
        onEvent({ type: 'comment', data: comment });
        return comment;
      }),
    );
    history.push(...roundComments);

    // 研判官遥测与下一轮网民发言并行（流水线）
    const prev = telemetryChain;
    telemetryChain = prev.then((prevRate) => runTelemetry(round, roundComments, prevRate, roundInjects));
    // 防止在下一轮 await 期间链条 reject 触发 unhandledRejection；真正的错误在末尾 await 时抛出
    telemetryChain.catch(() => undefined);
  }

  await telemetryChain;
  return { totalTokens, elapsedMs: Date.now() - t0 };
}
