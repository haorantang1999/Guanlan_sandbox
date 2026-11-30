// 危机公关红蓝对抗推演沙盘 — Zustand 全局状态中枢
// 贯通前端交互、SSE 流式结果、上帝视角注入、实时词元追踪与离线回放

import { create } from 'zustand';
import type {
  AttestationReceipt,
  AuditResult,
  BrawlComment,
  DraftInput,
  FactItem,
  InjectEvent,
  RewriteResult,
  RoundTelemetry,
  SandboxPhase,
  TokenBill,
  TokenUsageTracker,
} from '../types/sandbox';

interface SandboxStore {
  phase: SandboxPhase;
  activePresetId: string | null;
  factItems: FactItem[];
  draft: DraftInput | null;
  audit: AuditResult | null;
  comments: BrawlComment[];
  telemetry: RoundTelemetry[];
  injectEvents: InjectEvent[];
  rewrite: RewriteResult | null;
  receipt: AttestationReceipt | null;
  bill: TokenBill | null;
  /** 各阶段实时词元用量 */
  tokenUsage: TokenUsageTracker;
  /** 当前流式进度提示 */
  streaming: string;
  error: string | null;

  setPhase: (p: SandboxPhase) => void;
  setActivePresetId: (id: string | null) => void;
  setFactItems: (items: FactItem[]) => void;
  addFactItem: (item: FactItem) => void;
  removeFactItem: (id: string) => void;
  toggleFactCitable: (id: string) => void;
  setDraft: (d: DraftInput | null) => void;
  setAudit: (a: AuditResult | null) => void;
  appendComment: (c: BrawlComment) => void;
  appendTelemetry: (t: RoundTelemetry) => void;
  clearSimulation: () => void;
  addInject: (e: InjectEvent) => void;
  removeInject: (id: string) => void;
  clearInjects: () => void;
  setRewrite: (r: RewriteResult | null) => void;
  setReceipt: (r: AttestationReceipt | null) => void;
  setBill: (b: TokenBill | null) => void;
  setStageTokens: (stage: keyof TokenUsageTracker, tokens: number) => void;
  setStreaming: (s: string) => void;
  setError: (e: string | null) => void;
  reset: () => void;
}

const initialState = {
  phase: 'idle' as SandboxPhase,
  activePresetId: null as string | null,
  factItems: [] as FactItem[],
  draft: null as DraftInput | null,
  audit: null as AuditResult | null,
  comments: [] as BrawlComment[],
  telemetry: [] as RoundTelemetry[],
  injectEvents: [] as InjectEvent[],
  rewrite: null as RewriteResult | null,
  receipt: null as AttestationReceipt | null,
  bill: null as TokenBill | null,
  tokenUsage: { audit: 0, simulate: 0, rewrite: 0 } as TokenUsageTracker,
  streaming: '',
  error: null as string | null,
};

export const useSandboxStore = create<SandboxStore>((set) => ({
  ...initialState,

  setPhase: (phase) => set({ phase }),
  setActivePresetId: (activePresetId) => set({ activePresetId }),
  setFactItems: (factItems) => set({ factItems }),
  addFactItem: (item) => set((s) => ({ factItems: [...s.factItems, item] })),
  removeFactItem: (id) =>
    set((s) => ({ factItems: s.factItems.filter((f) => f.id !== id) })),
  toggleFactCitable: (id) =>
    set((s) => ({
      factItems: s.factItems.map((f) => (f.id === id ? { ...f, citable: !f.citable } : f)),
    })),
  setDraft: (draft) => set({ draft }),
  setAudit: (audit) => set({ audit }),
  appendComment: (c) =>
    set((s) => {
      // 防止重复 ID 造成 React key 冲突
      if (s.comments.some((old) => old.id === c.id)) return s;
      return { comments: [...s.comments, c] };
    }),
  appendTelemetry: (t) =>
    set((s) => ({
      telemetry: [...s.telemetry.filter((old) => old.round !== t.round), t],
    })),
  clearSimulation: () =>
    set({
      comments: [],
      telemetry: [],
      rewrite: null,
      receipt: null,
      bill: null,
    }),
  addInject: (e) =>
    set((s) => {
      if (s.injectEvents.some((old) => old.id === e.id)) return s;
      return { injectEvents: [...s.injectEvents, e] };
    }),
  removeInject: (id) =>
    set((s) => ({ injectEvents: s.injectEvents.filter((e) => e.id !== id) })),
  clearInjects: () => set({ injectEvents: [] }),
  setRewrite: (rewrite) => set({ rewrite }),
  setReceipt: (receipt) => set({ receipt }),
  setBill: (bill) => set({ bill }),
  setStageTokens: (stage, tokens) =>
    set((s) => ({ tokenUsage: { ...s.tokenUsage, [stage]: tokens } })),
  setStreaming: (streaming) => set({ streaming }),
  setError: (error) => set({ error }),
  reset: () =>
    set({
      ...initialState,
      factItems: [],
      comments: [],
      telemetry: [],
      injectEvents: [],
      tokenUsage: { audit: 0, simulate: 0, rewrite: 0 },
    }),
}));
