'use client';

// 四步闭环进度指示器 + 剧本快捷栏（含中止 / 重置）

import { useShallow } from 'zustand/react/shallow';
import { useSandboxStore } from '@/store/useSandboxStore';
import { DEMO_PRESETS } from '@data/demo_presets';
import { abort, loadPresetById, resetSandbox } from '@/lib/client/workflow';
import type { SandboxPhase } from '@/types/sandbox';

const STEPS: { id: SandboxPhase; num: string; label: string; sub: string }[] = [
  { id: 'audit', num: '01', label: '左脑审校', sub: '事实比对与雷区拦截' },
  { id: 'simulating', num: '02', label: '红蓝推演', sub: '6类网民三轮围攻' },
  { id: 'rewriting', num: '03', label: '红军重写', sub: '四段定调与复测逆转' },
  { id: 'attested', num: '04', label: '存证计费', sub: '三审哈希链与词元电表' },
];

const PHASE_INDEX: Record<SandboxPhase, number> = { idle: -1, audit: 0, simulating: 1, rewriting: 2, attested: 3 };

export function StepNav() {
  const { phase, busy, hasReceipt } = useSandboxStore(
    useShallow((s) => ({ phase: s.phase, busy: s.busy, hasReceipt: Boolean(s.receipt) })),
  );
  const currentIdx = PHASE_INDEX[phase];
  return (
    <nav className="grid grid-cols-2 lg:grid-cols-4 gap-2.5" aria-label="四步闭环进度">
      {STEPS.map((step, idx) => {
        const isDone = currentIdx > idx || (idx === 3 && hasReceipt);
        const isCurrent = currentIdx === idx;
        return (
          <div
            key={step.id}
            aria-current={isCurrent ? 'step' : undefined}
            className={`rounded-xl border px-3.5 py-2.5 transition ${
              isCurrent
                ? 'border-blue-500/60 bg-blue-950/30'
                : isDone
                  ? 'border-emerald-500/35 bg-emerald-950/15'
                  : 'border-slate-800/80 bg-slate-950/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-[11px] font-mono font-bold ${
                  isCurrent ? 'text-blue-400' : isDone ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                STEP {step.num}
              </span>
              <span className="text-[11px]">{isDone ? '✓' : isCurrent && busy ? '●' : ''}</span>
            </div>
            <div className="text-sm font-semibold text-slate-100 mt-0.5">{step.label}</div>
            <div className="text-[11px] text-slate-400">{step.sub}</div>
          </div>
        );
      })}
    </nav>
  );
}

export function PresetBar() {
  const { activePresetId, busy } = useSandboxStore(
    useShallow((s) => ({ activePresetId: s.activePresetId, busy: s.busy })),
  );
  return (
    <section className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-400 mr-1">一键演练剧本：</span>
        {DEMO_PRESETS.map((p) => {
          const active = activePresetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              title={p.scene}
              onClick={() => loadPresetById(p.id)}
              className={`px-3 py-1.5 text-xs rounded-lg border transition ${
                active
                  ? 'bg-blue-600/20 border-blue-500/60 text-blue-200 font-medium'
                  : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {p.name}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        {busy && (
          <button
            type="button"
            onClick={abort}
            className="px-3 py-1.5 text-xs rounded-lg border border-amber-500/40 bg-amber-950/40 text-amber-300 hover:bg-amber-950/70 transition"
          >
            ■ 中止运行
          </button>
        )}
        <button
          type="button"
          onClick={resetSandbox}
          className="px-3 py-1.5 text-xs rounded-lg border border-slate-800 bg-slate-900/70 hover:bg-rose-950/40 hover:border-rose-500/40 text-rose-400 transition"
        >
          重置沙盘
        </button>
      </div>
    </section>
  );
}
