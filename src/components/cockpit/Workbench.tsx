'use client';

// D4 事实清单（FactList）+ D5 声明编辑器（DraftEditor）+ D6 上帝视角注入（InjectPanel）+ 剧本栏
// HCI 交互优化：
//   · 雷区词徽章支持「点击直接替换」+ 一键「撤销修改」，减少来回滚动；
//   · 编辑器支持 Ctrl/Cmd + Enter 触发当前推荐的下一步工作流；
//   · 上帝视角自定义输入采用渐进披露，减少首屏视觉负担。

import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  FieldLabel,
  Glyph,
  IconButton,
  MonoLabel,
  Panel,
  SectionHeader,
  Segmented,
  Tag,
  TextArea,
  TextInput,
  ToggleChip,
} from '@/components/ui';
import { scanTabooWords } from '@/lib/audit/tabooScanner';
import {
  abort,
  loadPresetById,
  resetSandbox,
  runAttest,
  runAudit,
  runReplay,
  runRewrite,
  runSimulation,
} from '@/lib/client/workflow';
import { LIMITS } from '@/lib/contracts/limits';
import { selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { ALL_CHANNELS, ROUND_META, ROUND_ORDER, type Channel, type RoundId } from '@/types/sandbox';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';

export function WorkbenchHeader() {
  const { activePresetId, busy } = useSandboxStore(
    useShallow((s) => ({ activePresetId: s.activePresetId, busy: s.busy })),
  );

  return (
    <div className="space-y-4">
      <SectionHeader
        level={1}
        index="STEP 01"
        en="INPUT WORKBENCH"
        title="事实底座与声明初稿工作台"
        desc="选择演练剧本或粘贴真实声明，标记内部脱敏事实并挂载可选的突发黑天鹅变量"
        aside={
          <div className="flex items-center gap-2">
            {busy && (
              <Button variant="signal" size="sm" icon="stop" onClick={abort}>
                中止运行
              </Button>
            )}
            <Button variant="outline" size="sm" icon="refresh" onClick={resetSandbox}>
              重置沙盘
            </Button>
          </div>
        }
      />

      {/* 一键演练剧本 */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-caption font-bold text-ink-2 mr-1">一键演练剧本：</span>
        {DEMO_PRESETS.map((p) => {
          const active = activePresetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              title={p.scene}
              onClick={() => loadPresetById(p.id)}
              className={`h-9 px-4 rounded-full text-caption font-bold transition-colors ${
                active ? 'bg-ink text-ink-inv' : 'bg-well text-ink hover:bg-[#d9d9d4]'
              }`}
            >
              {p.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** D4 已核实客观事实清单 */
export function FactList() {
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
    <Panel tone="stage" className="lg:col-span-5 flex flex-col justify-between space-y-4">
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <MonoLabel>VERIFIED FACTS</MonoLabel>
            <h3 className="text-h3 text-ink mt-0.5">已核实客观事实清单</h3>
          </div>
          <span className="text-caption text-ink-2 tabular-nums">
            {factItems.length} / {LIMITS.facts} 条
          </span>
        </div>
        <p className="text-caption text-ink-2">
          点击状态胶囊可切换「可公开 / 内部脱敏」：内部脱敏事实仅用于左脑核查，不向模拟网民泄露。
        </p>

        <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1 scrollbar-thin">
          {factItems.length === 0 && (
            <div className="rounded-card border border-dashed border-ink-3 p-6 text-center text-body text-ink-3">
              请点击上方剧本载入，或在下方手动添加已核实事实
            </div>
          )}
          {factItems.map((f) => (
            <div key={f.id} className="rounded-card bg-shell border border-line p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-caption font-bold text-ink-3">{f.id}</span>
                  <Tag tone="neutral">{f.source}</Tag>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggleFactCitable(f.id)}
                    title={f.citable ? '可公开：模拟公众可知晓' : '内部脱敏：仅用于审校比对，不进入模拟网民上下文'}
                    className={`h-6 px-2.5 rounded-full text-caption font-bold transition-colors ${
                      f.citable ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'
                    }`}
                  >
                    {f.citable ? '可公开' : '内部脱敏'}
                  </button>
                  <IconButton
                    icon="x"
                    label={`删除事实 ${f.id}`}
                    size={26}
                    disabled={busy}
                    onClick={() => removeFactItem(f.id)}
                  />
                </div>
              </div>
              <p className="text-body text-ink">{f.statement}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 新增事实 */}
      <div className="pt-3 border-t border-line flex flex-wrap gap-2">
        <TextInput
          value={source}
          maxLength={LIMITS.factSource}
          onChange={(e) => setSource(e.target.value)}
          placeholder="信源（如市监通报）"
          className="w-32 shrink-0"
        />
        <TextInput
          value={statement}
          maxLength={LIMITS.factStatement}
          onChange={(e) => setStatement(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={atLimit ? `最多 ${LIMITS.facts} 条事实` : '新增客观事实，回车添加…'}
          disabled={atLimit}
          className="flex-1 min-w-[140px]"
        />
        <Button variant="ink" icon="plus" onClick={submit} disabled={atLimit || !statement.trim()}>
          添加
        </Button>
      </div>
    </Panel>
  );
}

/** D5 拟发布公关声明编辑器 + 毫秒级雷区扫描（点击雷区词即可原地替换 + 撤销） */
export function DraftEditor() {
  const { draft, patchDraft, version, mode, busy } = useSandboxStore(
    useShallow((s) => ({
      draft: s.draft,
      patchDraft: s.patchDraft,
      version: s.draftHistory.length + 1,
      mode: s.mode,
      busy: s.busy,
    })),
  );
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const liveTabooHits = useMemo(() => scanTabooWords(draft.body), [draft.body]);

  const toggleChannel = (ch: Channel) => {
    const next = draft.channels.includes(ch) ? draft.channels.filter((c) => c !== ch) : [...draft.channels, ch];
    patchDraft({ channels: next });
  };

  const handleQuickReplace = (word: string, replacement: string) => {
    if (!draft.body.includes(word)) return;
    setUndoStack((stk) => [...stk.slice(-9), draft.body]);
    patchDraft({ body: draft.body.replace(word, replacement) });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((stk) => stk.slice(0, -1));
    patchDraft({ body: prev });
  };

  const handleShortcut = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey) || e.key !== 'Enter' || busy) return;
    e.preventDefault();
    if (mode === 'replay') {
      void runReplay();
      return;
    }
    const snap = selectWorkflowSnapshot(useSandboxStore.getState());
    if (!snap.auditCurrent) void runAudit();
    else if (!snap.simulationComplete || !snap.simulationCurrent) void runSimulation();
    else if (!snap.rewriteExists) void runRewrite();
    else void runAttest();
  };

  return (
    <Panel tone="stage" className="lg:col-span-7 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <MonoLabel>PUBLIC STATEMENT DRAFT</MonoLabel>
          <div className="flex items-center gap-2.5 mt-0.5">
            <h3 className="text-h3 text-ink">拟发布公关声明</h3>
            <span className="font-pixel text-body font-bold px-2.5 py-0.5 rounded-full bg-ink text-ink-inv">
              V{version}
            </span>
            {version > 1 && <Tag tone="ok">已采纳定调重构稿</Tag>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {undoStack.length > 0 && (
            <Button size="sm" variant="outline" icon="refresh" onClick={handleUndo}>
              撤销修改
            </Button>
          )}
          <span
            className={`text-caption font-bold tabular-nums ${
              draft.body.length > LIMITS.draftBody ? 'text-danger' : 'text-ink-2'
            }`}
          >
            {draft.body.length} / {LIMITS.draftBody} 字
          </span>
          {liveTabooHits.length > 0 ? (
            <Tag tone="danger">实时检出 {liveTabooHits.length} 处雷区词</Tag>
          ) : draft.body.trim() ? (
            <Tag tone="ok">词典初筛无高危官话</Tag>
          ) : null}
        </div>
      </div>

      <div>
        <FieldLabel>声明标题</FieldLabel>
        <TextInput
          inputSize="lg"
          value={draft.title}
          maxLength={LIMITS.draftTitle}
          onChange={(e) => patchDraft({ title: e.target.value })}
          placeholder="例如：关于个别门店后厨卫生问题的声明"
        />
      </div>

      <div>
        <FieldLabel hint="Ctrl + Enter 快捷执行下一步">声明正文</FieldLabel>
        <TextArea
          value={draft.body}
          onChange={(e) => patchDraft({ body: e.target.value })}
          onKeyDown={handleShortcut}
          rows={5}
          placeholder="粘贴拟发布的声明 / 致歉信 / 通报正文…"
        />
      </div>

      {liveTabooHits.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-caption font-bold text-ink-2 mr-1">点击雷区词一键优化：</span>
          {liveTabooHits.map((hit) =>
            hit.replacement ? (
              <button
                key={hit.word}
                type="button"
                disabled={busy}
                onClick={() => handleQuickReplace(hit.word, hit.replacement!)}
                title={`[${hit.group}] 点击替换为「${hit.replacement}」`}
                className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-signal-soft text-signal-deep hover:bg-signal hover:text-white text-caption font-bold transition-colors disabled:opacity-40"
              >
                <span>{hit.word}</span>
                <Glyph name="arrow-right" size={12} />
                <span>{hit.replacement}</span>
              </button>
            ) : (
              <Tag key={hit.word} tone="signal" title={`[${hit.group}] 建议：${hit.suggestion}`}>
                {hit.word}
              </Tag>
            ),
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-caption font-bold text-ink-2 mr-1">拟发布渠道：</span>
        {ALL_CHANNELS.map((ch) => (
          <ToggleChip key={ch} selected={draft.channels.includes(ch)} onClick={() => toggleChannel(ch)}>
            {ch}
          </ToggleChip>
        ))}
      </div>
    </Panel>
  );
}

/** D6 上帝视角：突发黑天鹅变量注入（自定义输入渐进披露） */
export function InjectPanel() {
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
  const [customOpen, setCustomOpen] = useState(false);
  const preset = useMemo(() => (activePresetId ? getPreset(activePresetId) : undefined), [activePresetId]);
  const atLimit = injectEvents.length >= LIMITS.injectEvents;

  const addCustom = () => {
    const desc = text.trim();
    if (!desc || atLimit) return;
    addInject({ id: `custom_${Date.now()}`, description: desc, atRound: round });
    setText('');
  };

  return (
    <Panel tone="stage" className="space-y-4 border border-dashed border-ink-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <MonoLabel>GOD-VIEW INJECTION · OPTIONAL</MonoLabel>
          <h3 className="text-h3 text-ink mt-0.5">上帝视角 · 突发黑天鹅变量注入（可选）</h3>
          <p className="text-caption text-ink-2 mt-0.5">
            指定注入回合后勾选预设或自定义突发事件（如曝光内部聊天截图），观察爆雷率在该回合的跳变
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            value={round}
            onChange={setRound}
            ariaLabel="突发变量注入回合"
            options={ROUND_ORDER.map((r) => ({ value: r, label: `${ROUND_META[r].short} 注入` }))}
          />
          <Button size="sm" variant="dashed" icon={customOpen ? 'x' : 'plus'} onClick={() => setCustomOpen((v) => !v)}>
            {customOpen ? '收起自定义' : '自定义变量'}
          </Button>
          {injectEvents.length > 0 && (
            <Button size="sm" variant="ghost" disabled={busy} onClick={clearInjects}>
              清空（{injectEvents.length}）
            </Button>
          )}
        </div>
      </div>

      {preset && preset.injectOptions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {preset.injectOptions.map((opt) => {
            const mounted = injectEvents.find((e) => e.id === opt.id);
            return (
              <ToggleChip
                key={opt.id}
                selected={Boolean(mounted)}
                disabled={busy || (!mounted && atLimit)}
                onClick={() =>
                  mounted
                    ? removeInject(opt.id)
                    : addInject({ id: opt.id, description: opt.description, atRound: round })
                }
              >
                {mounted ? `[${ROUND_META[mounted.atRound].short}] ` : '+ '}
                {opt.description}
              </ToggleChip>
            );
          })}
        </div>
      )}

      {customOpen && (
        <div className="flex flex-wrap gap-2 pt-1">
          <TextInput
            value={text}
            maxLength={LIMITS.injectDescription}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addCustom()}
            placeholder={
              atLimit
                ? `最多注入 ${LIMITS.injectEvents} 个变量`
                : '自定义突发黑天鹅事件（如：媒体曝光高管不当发言录屏）…'
            }
            disabled={atLimit || busy}
            className="flex-1 min-w-[220px]"
          />
          <Button variant="ink" icon="bolt" onClick={addCustom} disabled={atLimit || busy || !text.trim()}>
            注入变量
          </Button>
        </div>
      )}

      {injectEvents.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {injectEvents.map((inj) => (
            <span
              key={inj.id}
              className="inline-flex items-center gap-2 h-8 pl-3 pr-1.5 rounded-full bg-warn-soft text-warn text-caption font-bold"
            >
              <span className="font-mono">[{ROUND_META[inj.atRound].short}]</span>
              <span>{inj.description}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => removeInject(inj.id)}
                className="w-5 h-5 rounded-full hover:bg-warn hover:text-white inline-flex items-center justify-center transition-colors"
                aria-label="移除该变量"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </Panel>
  );
}
