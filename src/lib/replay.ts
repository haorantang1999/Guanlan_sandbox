// 危机公关舆论攻防推演沙盘 — 路演回放快照引擎（stage_replay）
// 依据：文档 §第二部分「路演保命神技：?mode=stage_replay 预录制流式数据包回放」
// 升级：按回合交错推送评论与遥测 + 支持 AbortSignal 随时中止 + 支持调速 + 联动突发变量

import type {
  AuditResult,
  AttestationReceipt,
  BrawlComment,
  DraftInput,
  FactItem,
  InjectEvent,
  RewriteResult,
  RoundId,
  RoundTelemetry,
  SandboxPhase,
  TokenBill,
  TokenUsageTracker,
} from '@/types/sandbox';

/** 完整的一次推演快照（覆盖四步闭环的全部结果） */
export interface ReplaySnapshot {
  meta: {
    presetId: string;
    recordedAt: string;
    note: string;
  };
  facts: FactItem[];
  draft: DraftInput;
  audit: AuditResult;
  comments: BrawlComment[];
  telemetry: RoundTelemetry[];
  rewrite: RewriteResult;
  receipt: AttestationReceipt;
  bill: TokenBill;
}

export function recordSnapshot(input: {
  presetId: string;
  facts: FactItem[];
  draft: DraftInput;
  audit: AuditResult;
  comments: BrawlComment[];
  telemetry: RoundTelemetry[];
  rewrite: RewriteResult;
  receipt: AttestationReceipt;
  bill: TokenBill;
}): ReplaySnapshot {
  return {
    meta: {
      presetId: input.presetId,
      recordedAt: new Date().toISOString(),
      note: '路演预录制快照 — 回放零卡顿',
    },
    facts: input.facts,
    draft: input.draft,
    audit: input.audit,
    comments: input.comments,
    telemetry: input.telemetry,
    rewrite: input.rewrite,
    receipt: input.receipt,
    bill: input.bill,
  };
}

const ROUND_ORDER: RoundId[] = ['r1_1h', 'r2_6h', 'r3_24h'];

/** 从快照推导分阶段词元（供回放时顶栏电表同步跳动 + 存证结算） */
export function snapshotStageUsage(snapshot: ReplaySnapshot): TokenUsageTracker {
  const audit = snapshot.audit.usageTokens ?? 0;
  const rewrite = snapshot.rewrite.usageTokens ?? 0;
  return { audit, rewrite, simulate: Math.max(0, snapshot.bill.tokens - audit - rewrite) };
}

/** 回放快照：按回合交错灌入 store（高度还原真实 SSE 流式节奏，支持 AbortSignal 中止） */
export async function replaySnapshot(
  snapshot: ReplaySnapshot,
  handlers: {
    setFactItems: (f: FactItem[]) => void;
    setDraft: (d: DraftInput) => void;
    setAudit: (a: AuditResult) => void;
    appendComment: (c: BrawlComment) => void;
    appendTelemetry: (t: RoundTelemetry) => void;
    setRewrite: (r: RewriteResult) => void;
    setReceipt: (r: AttestationReceipt) => void;
    setBill: (b: TokenBill) => void;
    setPhase: (p: SandboxPhase) => void;
    setStreaming?: (s: string) => void;
    setStageUsage?: (stage: keyof TokenUsageTracker, tokens: number) => void;
    /** 模拟推演完成（回放数据即视为「当前输入」的推演结果） */
    onSimulationComplete?: () => void;
  },
  opts: {
    delayMs?: number;
    signal?: AbortSignal;
    injectEvents?: InjectEvent[];
    /**
     * 可选：用回放后的实际展示数据现场生成存证（本地 API，无外网依赖）。
     * 返回 null 或抛错时回退到快照内预录制回执。
     */
    attest?: () => Promise<{ receipt: AttestationReceipt; bill: TokenBill } | null>;
  } = {},
): Promise<boolean> {
  const delayMs = opts.delayMs ?? 380;
  const signal = opts.signal;
  const injectEvents = opts.injectEvents ?? [];
  const usage = snapshotStageUsage(snapshot);

  const sleep = (ms: number) =>
    new Promise<boolean>((resolve) => {
      if (signal?.aborted) return resolve(false);
      const timer = setTimeout(() => resolve(true), ms);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          resolve(false);
        },
        { once: true },
      );
    });

  // 阶段1：注入事实与初稿
  handlers.setStreaming?.('载入已核实事实清单与 V1 声明初稿…');
  handlers.setFactItems(snapshot.facts);
  handlers.setDraft(snapshot.draft);
  if (!(await sleep(delayMs))) return false;

  // 阶段2：左脑审校
  handlers.setPhase('audit');
  handlers.setStreaming?.('Step 1/4 左脑合规审校：比对事实清单与雷区词典…');
  handlers.setAudit(snapshot.audit);
  handlers.setStageUsage?.('audit', usage.audit);
  if (!(await sleep(delayMs * 1.8))) return false;

  // 阶段3：按回合交错回放评论 + 遥测
  handlers.setPhase('simulating');
  let cumulativeBoost = 0;

  for (const rId of ROUND_ORDER) {
    const roundTele = snapshot.telemetry.find((t) => t.round === rId);
    const roundComments = snapshot.comments.filter((c) => c.round === rId);
    const roundInjects = injectEvents.filter((e) => e.atRound === rId);

    handlers.setStreaming?.(
      `Step 2/4 右脑对抗推演：${roundTele?.label ?? rId}${roundInjects.length ? ' · ⚠️ 突发变量注入！' : ''}`,
    );

    if (roundInjects.length > 0) {
      cumulativeBoost = Math.min(12, cumulativeBoost + roundInjects.length * 6);
    }

    for (const c of roundComments) {
      if (signal?.aborted) return false;
      handlers.appendComment(
        roundInjects.length > 0
          ? { ...c, injectedTrigger: roundInjects[0].description }
          : c,
      );
      if (!(await sleep(delayMs * 0.65))) return false;
    }

    if (roundTele) {
      const adjustedBlast = Math.min(98, roundTele.blastRate + cumulativeBoost);
      handlers.appendTelemetry({
        ...roundTele,
        blastRate: adjustedBlast,
        ...(roundInjects.length > 0
          ? {
              injectedEvents: roundInjects.map((e) => e.description),
              focusShift: `${roundTele.focusShift}（突发变量叠加：${roundInjects[0].description.slice(0, 22)}…）`,
            }
          : {}),
      });
      handlers.setStageUsage?.('simulate', Math.round((usage.simulate * (ROUND_ORDER.indexOf(rId) + 1)) / ROUND_ORDER.length));
      if (!(await sleep(delayMs * 1.1))) return false;
    }
  }
  handlers.onSimulationComplete?.();

  // 阶段4：定调重写
  handlers.setPhase('rewriting');
  handlers.setStreaming?.('Step 3/4 公关定调重写：吸收舆论雷点并对齐主流价值语料…');
  const finalBlastBefore =
    (snapshot.rewrite.blastRateBefore ?? snapshot.telemetry[snapshot.telemetry.length - 1]?.blastRate ?? 86) +
    cumulativeBoost;
  handlers.setRewrite({
    ...snapshot.rewrite,
    blastRateBefore: Math.min(98, finalBlastBefore),
  });
  handlers.setStageUsage?.('rewrite', usage.rewrite);
  if (!(await sleep(delayMs * 1.8))) return false;

  // 阶段5：人民链三审三校存证 + 词元电表
  handlers.setPhase('attested');
  handlers.setStreaming?.('Step 4/4 生成人民链三审三校 Merkle 存证与词元电表账单…');
  let attested: { receipt: AttestationReceipt; bill: TokenBill } | null = null;
  try {
    attested = (await opts.attest?.()) ?? null;
  } catch {
    attested = null; // 本地存证接口不可用时回退到预录制回执，保证路演不中断
  }
  if (signal?.aborted) return false;
  handlers.setReceipt(attested?.receipt ?? snapshot.receipt);
  handlers.setBill(attested?.bill ?? { ...snapshot.bill, meterSource: 'replay_snapshot' });
  handlers.setStreaming?.('');
  return true;
}
