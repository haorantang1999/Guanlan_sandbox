// 危机公关红蓝对抗推演沙盘 — Zustand 全局状态中枢（前端唯一事实来源）
// 设计要点：
//   · 声明初稿只存在 store 中（移除组件内的重复 useState，杜绝双份状态不同步）；
//   · 审校/推演结果记录「输入指纹」，初稿或事实被修改后结果自动视为过期；
//   · 计量票据随阶段结果保存，存证时交由服务端复核；
//   · 支持 V2 采纳后的版本历史，用于「二次入沙盘复测」的前后对比。

import { create } from 'zustand';
import { inputFingerprint, nextFactId } from '@/lib/domain/facts';
import type { WorkflowSnapshot } from '@/lib/domain/workflow';
import {
  ROUND_ORDER,
  type AttestationReceipt,
  type AuditResult,
  type BrawlComment,
  type DraftInput,
  type DraftVersion,
  type FactItem,
  type InjectEvent,
  type RewriteResult,
  type RoundTelemetry,
  type SandboxPhase,
  type TokenBill,
  type TokenUsageTracker,
  type UsageStage,
  type UsageTicket,
} from '@/types/sandbox';
import type { DemoPreset } from '@data/demo_presets';

export type RunMode = 'live' | 'replay';

const EMPTY_DRAFT: DraftInput = { title: '', body: '', channels: ['官方微博', '官方公众号'] };
const EMPTY_USAGE: TokenUsageTracker = { audit: 0, simulate: 0, rewrite: 0 };

interface SandboxData {
  mode: RunMode;
  replaySpeed: 'normal' | 'fast';
  phase: SandboxPhase;
  busy: boolean;
  activePresetId: string | null;
  factItems: FactItem[];
  draft: DraftInput;
  signerName: string;
  audit: AuditResult | null;
  /** 一审结果对应的输入指纹 */
  auditFingerprint: string | null;
  comments: BrawlComment[];
  telemetry: RoundTelemetry[];
  /** 二审结果对应的输入指纹 */
  simulationFingerprint: string | null;
  /** 最近一次实时推演耗时（ms），用于对照 PRD 12–15s 性能目标 */
  simulationElapsedMs: number | null;
  injectEvents: InjectEvent[];
  rewrite: RewriteResult | null;
  receipt: AttestationReceipt | null;
  bill: TokenBill | null;
  tokenUsage: TokenUsageTracker;
  usageTickets: Partial<Record<UsageStage, UsageTicket>>;
  /** 已被 V2 取代的历史版本（二次入沙盘复测对比） */
  draftHistory: DraftVersion[];
  streaming: string;
  error: string | null;
}

interface SandboxActions {
  setMode: (m: RunMode) => void;
  setReplaySpeed: (s: 'normal' | 'fast') => void;
  setPhase: (p: SandboxPhase) => void;
  setBusy: (b: boolean) => void;
  setStreaming: (s: string) => void;
  setError: (e: string | null) => void;
  setSignerName: (s: string) => void;

  loadPreset: (preset: DemoPreset) => void;
  setFactItems: (items: FactItem[]) => void;
  addFact: (input: { statement: string; source: string }) => void;
  removeFactItem: (id: string) => void;
  toggleFactCitable: (id: string) => void;
  setDraft: (d: DraftInput) => void;
  patchDraft: (patch: Partial<DraftInput>) => void;
  /** 一键采纳：把初稿中的 quote 替换为 replacement */
  replaceInDraft: (quote: string, replacement: string) => boolean;

  /** fingerprint：发起请求时的输入指纹（防止请求期间编辑导致指纹错配） */
  setAudit: (a: AuditResult | null, fingerprint?: string) => void;
  appendComment: (c: BrawlComment) => void;
  appendTelemetry: (t: RoundTelemetry) => void;
  markSimulationComplete: (fingerprint: string, elapsedMs: number | null) => void;
  clearSimulation: () => void;
  addInject: (e: InjectEvent) => void;
  removeInject: (id: string) => void;
  clearInjects: () => void;
  setRewrite: (r: RewriteResult | null) => void;
  setReceipt: (r: AttestationReceipt | null) => void;
  setBill: (b: TokenBill | null) => void;
  setStageUsage: (stage: UsageStage, tokens: number, ticket?: UsageTicket) => void;

  /** 采纳 V2 稿为新初稿（旧版本进入历史），清空下游结果，准备二次入沙盘复测 */
  adoptRewriteAsDraft: () => boolean;
  /** 清空所有结果（保留剧本输入） */
  clearResults: () => void;
  reset: () => void;
}

export type SandboxStore = SandboxData & SandboxActions;

const RESULT_RESET: Pick<
  SandboxData,
  | 'audit'
  | 'auditFingerprint'
  | 'comments'
  | 'telemetry'
  | 'simulationFingerprint'
  | 'simulationElapsedMs'
  | 'rewrite'
  | 'receipt'
  | 'bill'
  | 'tokenUsage'
  | 'usageTickets'
  | 'phase'
  | 'streaming'
  | 'error'
> = {
  audit: null,
  auditFingerprint: null,
  comments: [],
  telemetry: [],
  simulationFingerprint: null,
  simulationElapsedMs: null,
  rewrite: null,
  receipt: null,
  bill: null,
  tokenUsage: { ...EMPTY_USAGE },
  usageTickets: {},
  phase: 'idle',
  streaming: '',
  error: null,
};

const initialData: SandboxData = {
  mode: 'live',
  replaySpeed: 'normal',
  busy: false,
  activePresetId: null,
  factItems: [],
  draft: { ...EMPTY_DRAFT },
  signerName: '企业公关负责人',
  injectEvents: [],
  draftHistory: [],
  ...RESULT_RESET,
};

const roundIndex = (t: RoundTelemetry) => ROUND_ORDER.indexOf(t.round);

export const useSandboxStore = create<SandboxStore>((set, get) => ({
  ...initialData,

  setMode: (mode) => set({ mode }),
  setReplaySpeed: (replaySpeed) => set({ replaySpeed }),
  setPhase: (phase) => set({ phase }),
  setBusy: (busy) => set({ busy }),
  setStreaming: (streaming) => set({ streaming }),
  setError: (error) => set({ error }),
  setSignerName: (signerName) => set({ signerName }),

  loadPreset: (preset) =>
    set({
      ...RESULT_RESET,
      activePresetId: preset.id,
      factItems: preset.facts.map((f) => ({ ...f })),
      draft: { ...preset.draft, channels: [...preset.draft.channels] },
      injectEvents: [],
      draftHistory: [],
    }),
  setFactItems: (factItems) => set({ factItems }),
  addFact: ({ statement, source }) =>
    set((s) => ({
      factItems: [
        ...s.factItems,
        { id: nextFactId(s.factItems), statement: statement.trim(), source: source.trim() || '内部核查', citable: true },
      ],
    })),
  removeFactItem: (id) => set((s) => ({ factItems: s.factItems.filter((f) => f.id !== id) })),
  toggleFactCitable: (id) =>
    set((s) => ({ factItems: s.factItems.map((f) => (f.id === id ? { ...f, citable: !f.citable } : f)) })),
  setDraft: (draft) => set({ draft }),
  patchDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  replaceInDraft: (quote, replacement) => {
    const { draft } = get();
    if (!quote || !draft.body.includes(quote)) return false;
    set({ draft: { ...draft, body: draft.body.replace(quote, replacement) } });
    return true;
  },

  setAudit: (audit, fingerprint) => {
    const { draft, factItems } = get();
    set({ audit, auditFingerprint: audit ? (fingerprint ?? inputFingerprint(draft, factItems)) : null });
  },
  appendComment: (c) =>
    set((s) => (s.comments.some((old) => old.id === c.id) ? s : { comments: [...s.comments, c] })),
  appendTelemetry: (t) =>
    set((s) => ({
      // 流水线编排下遥测可能乱序到达，按回合顺序保存，保证「最新回合」语义正确
      telemetry: [...s.telemetry.filter((old) => old.round !== t.round), t].sort((a, b) => roundIndex(a) - roundIndex(b)),
    })),
  markSimulationComplete: (simulationFingerprint, simulationElapsedMs) => set({ simulationFingerprint, simulationElapsedMs }),
  clearSimulation: () =>
    set((s) => ({
      comments: [],
      telemetry: [],
      simulationFingerprint: null,
      simulationElapsedMs: null,
      rewrite: null,
      receipt: null,
      bill: null,
      tokenUsage: { ...s.tokenUsage, simulate: 0, rewrite: 0 },
      usageTickets: { audit: s.usageTickets.audit },
    })),
  addInject: (e) =>
    set((s) => (s.injectEvents.some((old) => old.id === e.id) ? s : { injectEvents: [...s.injectEvents, e] })),
  removeInject: (id) => set((s) => ({ injectEvents: s.injectEvents.filter((e) => e.id !== id) })),
  clearInjects: () => set({ injectEvents: [] }),
  setRewrite: (rewrite) => set({ rewrite }),
  setReceipt: (receipt) => set({ receipt }),
  setBill: (bill) => set({ bill }),
  setStageUsage: (stage, tokens, ticket) =>
    set((s) => ({
      tokenUsage: { ...s.tokenUsage, [stage]: tokens },
      usageTickets: ticket ? { ...s.usageTickets, [stage]: ticket } : s.usageTickets,
    })),

  adoptRewriteAsDraft: () => {
    const s = get();
    if (!s.rewrite?.body) return false;
    const finalTele = s.telemetry[s.telemetry.length - 1];
    const version = s.draftHistory.length + 1;
    set({
      ...RESULT_RESET,
      draftHistory: [
        ...s.draftHistory,
        { version, draft: s.draft, finalBlastRate: finalTele?.round === 'r3_24h' ? finalTele.blastRate : null },
      ],
      draft: { title: s.rewrite.title, body: s.rewrite.body, channels: s.draft.channels },
    });
    return true;
  },
  clearResults: () => set({ ...RESULT_RESET }),
  reset: () => set({ ...initialData, mode: get().mode, replaySpeed: get().replaySpeed }),
}));

// ---------- 派生选择器 ----------

export function selectWorkflowSnapshot(s: SandboxStore): WorkflowSnapshot {
  const fp = inputFingerprint(s.draft, s.factItems);
  return {
    busy: s.busy,
    hasDraft: Boolean(s.draft.body.trim()),
    auditCurrent: Boolean(s.audit) && s.auditFingerprint === fp,
    simulationComplete: ROUND_ORDER.every((r) => s.telemetry.some((t) => t.round === r)),
    simulationCurrent: Boolean(s.simulationFingerprint) && s.simulationFingerprint === fp,
    rewriteExists: Boolean(s.rewrite?.body),
  };
}

export function selectCorpusRefs(s: Pick<SandboxStore, 'audit' | 'rewrite'>): string[] {
  return Array.from(new Set([...(s.audit?.corpusRefs ?? []), ...(s.rewrite?.corpusRefs ?? [])]));
}
