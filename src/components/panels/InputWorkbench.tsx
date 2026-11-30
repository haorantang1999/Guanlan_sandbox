'use client';

// 输入工作台：左 = 可编辑事实清单，右 = 声明初稿 + 实时雷区扫描 + 渠道多选

import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useSandboxStore } from '@/store/useSandboxStore';
import { scanTabooWords } from '@/lib/audit/tabooScanner';
import { LIMITS } from '@/lib/contracts/limits';
import { ALL_CHANNELS, type Channel } from '@/types/sandbox';

export function FactListPanel() {
  const { factItems, busy, addFact, removeFactItem, toggleFactCitable } = useSandboxStore(
    useShallow((s) => ({
      factItems: s.factItems,
      busy: s.busy,
      addFact: s.addFact,
      removeFactItem: s.removeFactItem,
      toggleFactCitable: s.toggleFactCitable,
    })),
  );
  const [source, setSource] = useState('');
  const [statement, setStatement] = useState('');
  const atLimit = factItems.length >= LIMITS.facts;

  const submit = () => {
    if (!statement.trim() || atLimit) return;
    addFact({ statement, source });
    setSource('');
    setStatement('');
  };

  return (
    <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-950/80 p-4 flex flex-col justify-between space-y-3">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">已核实客观事实清单</h2>
          <span className="text-[11px] text-slate-400 tabular-nums">
            {factItems.length} 条（点击徽章切换可公开状态）
          </span>
        </div>

        <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
          {factItems.length === 0 && (
            <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-800 rounded-lg">
              可点击上方剧本载入，或在下方手动添加已核实事实
            </div>
          )}
          {factItems.map((f) => (
            <div key={f.id} className="rounded-lg bg-slate-900/80 border border-slate-800/90 p-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-slate-500">{f.id}</span>
                  <span className="text-sky-300 font-medium">[{f.source}]</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleFactCitable(f.id)}
                    title={f.citable ? '可公开：蓝军（模拟公众）可知晓' : '内部脱敏：仅用于审校比对，不进入蓝军上下文'}
                    className={`text-[10px] px-1.5 py-0.5 rounded border transition ${
                      f.citable
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-950/60 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {f.citable ? '可公开' : '内部脱敏'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeFactItem(f.id)}
                    className="text-slate-500 hover:text-rose-400 px-1"
                    title="删除该事实"
                    aria-label={`删除事实 ${f.id}`}
                  >
                    ×
                  </button>
                </div>
              </div>
              <p className="text-slate-200 leading-relaxed">{f.statement}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-slate-800/80 flex gap-2">
        <input
          type="text"
          value={source}
          maxLength={LIMITS.factSource}
          onChange={(e) => setSource(e.target.value)}
          placeholder="信源（如市监通报）"
          className="w-28 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500"
        />
        <input
          type="text"
          value={statement}
          maxLength={LIMITS.factStatement}
          onChange={(e) => setStatement(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={atLimit ? `最多 ${LIMITS.facts} 条事实` : '新增客观事实，按回车添加…'}
          disabled={atLimit}
          className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500"
        />
        <button
          type="button"
          onClick={submit}
          disabled={atLimit || !statement.trim()}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs text-slate-200 transition"
        >
          添加
        </button>
      </div>
    </div>
  );
}

export function DraftEditor() {
  const { draft, patchDraft, version } = useSandboxStore(
    useShallow((s) => ({ draft: s.draft, patchDraft: s.patchDraft, version: s.draftHistory.length + 1 })),
  );
  const liveTabooHits = useMemo(() => scanTabooWords(draft.body), [draft.body]);

  const toggleChannel = (ch: Channel) => {
    const next = draft.channels.includes(ch) ? draft.channels.filter((c) => c !== ch) : [...draft.channels, ch];
    patchDraft({ channels: next });
  };

  return (
    <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">
          拟发布公关声明（V{version}）
          {version > 1 && <span className="ml-2 text-[11px] text-emerald-400 font-normal">已采纳红军定调稿</span>}
        </h2>
        <div className="flex items-center gap-2 text-[11px] tabular-nums">
          <span className={draft.body.length > LIMITS.draftBody ? 'text-rose-400' : 'text-slate-400'}>
            {draft.body.length} / {LIMITS.draftBody} 字
          </span>
          {liveTabooHits.length > 0 ? (
            <span className="px-2 py-0.5 rounded-full bg-rose-950/80 text-rose-300 border border-rose-500/40 font-medium">
              ⚡ 实时检出 {liveTabooHits.length} 处高危雷区词
            </span>
          ) : draft.body.trim() ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">
              ✓ 词典初筛无高危官话
            </span>
          ) : null}
        </div>
      </div>

      <input
        type="text"
        value={draft.title}
        maxLength={LIMITS.draftTitle}
        onChange={(e) => patchDraft({ title: e.target.value })}
        placeholder="声明标题（如：关于某事件的情况说明）"
        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm font-medium text-slate-100 focus:outline-none focus:border-blue-500"
      />

      <textarea
        value={draft.body}
        onChange={(e) => patchDraft({ body: e.target.value })}
        rows={5}
        placeholder="粘贴拟发布的声明 / 致歉信 / 通报正文…"
        className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm text-slate-100 leading-relaxed resize-y focus:outline-none focus:border-blue-500"
      />

      {liveTabooHits.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-500">雷区预警：</span>
          {liveTabooHits.map((hit) => (
            <span
              key={hit.word}
              title={`[${hit.group}] 建议：${hit.suggestion}`}
              className="px-2 py-0.5 rounded bg-rose-950/70 text-rose-300 border border-rose-500/30 cursor-help"
            >
              {hit.word}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] text-slate-500 mr-1">拟发布渠道：</span>
        {ALL_CHANNELS.map((ch) => {
          const selected = draft.channels.includes(ch);
          return (
            <button
              key={ch}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleChannel(ch)}
              className={`text-[11px] px-2.5 py-1 rounded-full border transition ${
                selected
                  ? 'bg-blue-600/20 border-blue-500/50 text-blue-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {selected ? '✓ ' : ''}
              {ch}
            </button>
          );
        })}
      </div>
    </div>
  );
}
