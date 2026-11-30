'use client';

// 上帝视角：突发黑天鹅变量注入面板（预设 + 自定义，可指定注入回合）

import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useSandboxStore } from '@/store/useSandboxStore';
import { getPreset } from '@data/demo_presets';
import { LIMITS } from '@/lib/contracts/limits';
import { ROUND_META, ROUND_ORDER, type RoundId } from '@/types/sandbox';

export default function InjectPanel() {
  const { activePresetId, injectEvents, addInject, removeInject, clearInjects, busy } = useSandboxStore(
    useShallow((s) => ({
      activePresetId: s.activePresetId,
      injectEvents: s.injectEvents,
      addInject: s.addInject,
      removeInject: s.removeInject,
      clearInjects: s.clearInjects,
      busy: s.busy,
    })),
  );
  const [text, setText] = useState('');
  const [round, setRound] = useState<RoundId>('r2_6h');
  const preset = useMemo(() => (activePresetId ? getPreset(activePresetId) : undefined), [activePresetId]);
  const atLimit = injectEvents.length >= LIMITS.injectEvents;

  const addCustom = () => {
    const desc = text.trim();
    if (!desc || atLimit) return;
    addInject({ id: `custom_${Date.now()}`, description: desc, atRound: round });
    setText('');
  };

  return (
    <section className="rounded-xl border border-amber-500/25 bg-amber-950/10 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-amber-200">⚡ 上帝视角 · 突发黑天鹅变量注入（可选）</h2>
          <p className="text-[11px] text-slate-400">
            选择注入回合后勾选预设或自定义突发变量（如曝光内部截图、监管介入），观察爆雷率在该回合的跳变
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={round}
            onChange={(e) => setRound(e.target.value as RoundId)}
            aria-label="注入回合"
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            {ROUND_ORDER.map((r) => (
              <option key={r} value={r}>
                {ROUND_META[r].short} {ROUND_META[r].label.replace(/^\S+\s/, '')}注入
              </option>
            ))}
          </select>
          {injectEvents.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={clearInjects}
              className="text-[11px] text-amber-300 hover:underline"
            >
              清空（{injectEvents.length}）
            </button>
          )}
        </div>
      </div>

      {preset && preset.injectOptions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {preset.injectOptions.map((opt) => {
            const mounted = injectEvents.find((e) => e.id === opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                disabled={busy || (!mounted && atLimit)}
                onClick={() =>
                  mounted
                    ? removeInject(opt.id)
                    : addInject({ id: opt.id, description: opt.description, atRound: round })
                }
                className={`text-xs px-3 py-1.5 rounded-lg border text-left transition ${
                  mounted
                    ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-medium'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-amber-500/40'
                }`}
              >
                {mounted ? `✓ [${ROUND_META[mounted.atRound].short}注入] ` : '+ '}
                {opt.description}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={text}
          maxLength={LIMITS.injectDescription}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addCustom()}
          placeholder={atLimit ? `最多注入 ${LIMITS.injectEvents} 个变量` : '自定义突发黑天鹅事件（如：媒体曝光高管不当发言录屏）…'}
          disabled={atLimit || busy}
          className="flex-1 min-w-[220px] bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-amber-500"
        />
        <button
          type="button"
          onClick={addCustom}
          disabled={atLimit || busy || !text.trim()}
          className="px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 disabled:opacity-40 text-amber-200 border border-amber-500/40 text-xs font-medium transition"
        >
          注入变量
        </button>
      </div>

      {injectEvents.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {injectEvents.map((inj) => (
            <span
              key={inj.id}
              className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-200"
            >
              <span className="font-mono text-amber-400">[{ROUND_META[inj.atRound].short}]</span>
              {inj.description}
              <button
                type="button"
                disabled={busy}
                onClick={() => removeInject(inj.id)}
                className="text-amber-400 hover:text-white ml-0.5"
                aria-label="移除该变量"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
