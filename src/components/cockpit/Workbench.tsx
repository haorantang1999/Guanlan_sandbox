'use client';

// D4 事实标尺（FactList）+ D5 拟发声明（DraftEditor）+ D6 突发变量注入（InjectPanel，渐进披露）
// + D4-0 工作台用法指引与剧本案情条 + D7-W 工作台→审校与推演交接发射台（WorkbenchLaunchpad）
// HCI 优化目标：
//   · 让初次使用者 3 秒看懂「事实标尺」和「拟发声明」各起什么作用，以及如何流向「审校与推演」；
//   · 一键「送入审校与推演（一审+二审连跑）」直达下一环节，未配密钥时引导装配密钥或零门槛回放体验；
//   · 雷区词支持点击原地替换 + 撤销修改；突发变量默认折叠降低首屏认知负担。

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
  runAuditAndSimulate,
  runReplay,
  runRewrite,
  runSimulation,
} from '@/lib/client/workflow';
import { LIMITS } from '@/lib/contracts/limits';
import { selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { ALL_CHANNELS, ROUND_META, ROUND_ORDER, type Channel, type RoundId } from '@/types/sandbox';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';
import type { CockpitTab } from './TopNav';

const FLOW_CARDS = [
  {
    step: '01',
    title: '左侧：事实标尺（裁判标准）',
    role: '不是对外正文',
    desc: '录入已核实的客观真相。下一步「一审」会逐条拿声明对照这里查错防编造；标为「可公开」的会告知 6 类模拟公众，标为「内部脱敏」的则严格隔离防泄密。',
    flow: '供一审核查 · 同步二审背景',
  },
  {
    step: '02',
    title: '右侧：拟发声明（被测对象）',
    role: '准备对外发布',
    desc: '粘贴或编辑拟发布的公关声明/通报草稿。输入时实时标出高危官话，点击即可一键替换优化，确认后送入下一栏接受压力测试。',
    flow: '送入一审体检 · 接受二审质询',
  },
  {
    step: '03',
    title: '下一步：送入「审校与推演」',
    role: '自动衔接下一栏',
    desc: '点击页面下方「一键送入审校与推演」，系统会带着左右两份素材自动跳转至「审校与推演」，先揪出合规硬伤，再让 6 类模拟公众连测 3 轮测出爆雷率。',
    flow: '产出体检报告 · 爆雷率与争议焦点',
  },
] as const;

export function WorkbenchHeader() {
  const { activePresetId, busy, factItems, draftBody } = useSandboxStore(
    useShallow((s) => ({
      activePresetId: s.activePresetId,
      busy: s.busy,
      factItems: s.factItems,
      draftBody: s.draft.body,
    })),
  );
  const [guideOpen, setGuideOpen] = useState(true);
  const activePreset = useMemo(() => (activePresetId ? getPreset(activePresetId) : undefined), [activePresetId]);
  const hiddenCount = factItems.filter((f) => !f.citable).length;
  const tabooCount = useMemo(() => scanTabooWords(draftBody).length, [draftBody]);

  return (
    <div className="space-y-4">
      <SectionHeader
        level={1}
        index="STEP 01"
        en="INPUT WORKBENCH"
        title="推演素材准备台"
        desc="在此准备好「事实标尺（真相依据）」与「拟发声明（待测草稿）」，确认后直接送入下一栏「审校与推演」"
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => setGuideOpen((v) => !v)}>
              {guideOpen ? '收起用法说明' : '展开用法说明'}
            </Button>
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

      {/* 三步流向指引带：一眼看懂左右两栏的作用以及与「审校与推演」的连接关系 */}
      {guideOpen && (
        <div className="rounded-panel bg-stage border border-line p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag tone="ink">操作指引</Tag>
              <span className="text-body font-bold text-ink">
                工作台怎么用？两份素材填完后，如何进入「审校与推演」？
              </span>
            </div>
            <MonoLabel>WORKBENCH → AUDIT & SIMULATION</MonoLabel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {FLOW_CARDS.map((card, idx) => (
              <div
                key={card.step}
                className="rounded-card bg-shell border border-line p-3.5 flex flex-col justify-between gap-2.5 relative"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-pixel text-caption font-bold px-2 py-0.5 rounded-full bg-signal text-white">
                        {card.step}
                      </span>
                      <span className="text-caption font-bold text-ink">{card.title}</span>
                    </span>
                    <Tag tone="neutral">{card.role}</Tag>
                  </div>
                  <p className="text-caption text-ink-2 leading-relaxed">{card.desc}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-line text-caption">
                  <span className="font-bold text-signal-deep">{card.flow}</span>
                  {idx < 2 && <Glyph name="arrow-right" size={14} className="text-ink-3 hidden lg:block" />}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 一键演练剧本 + 案情上下文摘要条 */}
      <div className="rounded-card bg-stage px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-caption font-bold text-ink-2 mr-1">快捷载入演练剧本：</span>
            {DEMO_PRESETS.map((p) => {
              const active = activePresetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  title={p.scene}
                  onClick={() => loadPresetById(p.id)}
                  className={`h-9 px-4 rounded-full text-caption font-bold transition-colors ${
                    active ? 'bg-ink text-ink-inv' : 'bg-shell border border-line text-ink hover:border-ink'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-caption tabular-nums">
            <Tag tone="neutral">事实标尺 {factItems.length} 条</Tag>
            {hiddenCount > 0 && <Tag tone="warn">内部脱敏 {hiddenCount} 条</Tag>}
            <Tag tone={tabooCount > 0 ? 'signal' : 'ok'}>
              {tabooCount > 0 ? `初稿含 ${tabooCount} 处高危措辞` : '初稿初筛无高危官话'}
            </Tag>
          </div>
        </div>

        {activePreset && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line text-caption">
            <span className="font-bold text-ink">当前案情背景：</span>
            <span className="text-ink-2">{activePreset.scene}</span>
            <span className="text-ink-3">（下方已预填对应事实与故意埋雷的 V1 初稿，可直接修改或立即送审推演）</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** D4 已核实客观事实清单（裁判标准 / 事实标尺） */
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
  const citableCount = factItems.filter((f) => f.citable).length;
  const hiddenCount = factItems.length - citableCount;

  const submit = () => {
    if (!statement.trim() || atLimit) return;
    addFact({ statement, source });
    setSource('');
    setStatement('');
  };

  return (
    <Panel tone="stage" className="lg:col-span-5 flex flex-col justify-between space-y-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-pixel text-caption font-bold px-2 py-0.5 rounded-full bg-ink text-ink-inv">
                ①
              </span>
              <MonoLabel>FACT BASELINE · 裁判标准</MonoLabel>
            </div>
            <h3 className="text-h3 text-ink mt-1">事实标尺（已核实客观真相）</h3>
          </div>
          <span className="text-caption font-bold text-ink-2 tabular-nums">
            {factItems.length} / {LIMITS.facts} 条
          </span>
        </div>

        {/* 流向与用途直白说明 */}
        <div className="rounded-card bg-shell border border-line px-3.5 py-2.5 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-caption">
            <Tag tone="ok">可公开 {citableCount} 条</Tag>
            <span className="text-ink-2">→ 一审核对真伪 + 同步给 6 类模拟公众</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-caption">
            <Tag tone="warn">内部脱敏 {hiddenCount} 条</Tag>
            <span className="text-ink-2">→ 仅一审防泄密（模拟公众不可见，词元导出自动剔除）</span>
          </div>
        </div>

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
                    title={f.citable ? '点击切换为内部脱敏：不向模拟公众透露' : '点击切换为可公开：模拟公众可知晓'}
                    className={`h-6 px-2.5 rounded-full text-caption font-bold transition-colors ${
                      f.citable ? 'bg-ok-soft text-ok hover:opacity-80' : 'bg-warn-soft text-warn hover:opacity-80'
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
          placeholder={atLimit ? `最多 ${LIMITS.facts} 条事实` : '补充一条已核实真相，回车添加…'}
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
          <div className="flex items-center gap-2">
            <span className="font-pixel text-caption font-bold px-2 py-0.5 rounded-full bg-signal text-white">
              ②
            </span>
            <MonoLabel>STATEMENT DRAFT · 待测正文</MonoLabel>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <h3 className="text-h3 text-ink">拟发布公关声明</h3>
            <span className="font-pixel text-caption font-bold px-2.5 py-0.5 rounded-full bg-ink text-ink-inv">
              V{version}
            </span>
            {version > 1 && <Tag tone="ok">已采纳定调重构稿</Tag>}
          </div>
          <p className="text-caption text-ink-2 mt-0.5">
            此声明将直接送入下一栏「审校与推演」：对照左侧事实标尺查错，并接受 6 类模拟公众 3 轮压力测试
          </p>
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
        <div className="rounded-card bg-shell border border-line p-3 flex flex-wrap items-center gap-1.5">
          <span className="text-caption font-bold text-ink-2 mr-1">点击高危词可先一键优化：</span>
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

/** D6 上帝视角：突发变量注入（默认折叠以减少认知负担，有已挂变量或展开时呈现完整面板） */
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
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState('');
  const [round, setRound] = useState<RoundId>('r2_6h');
  const [customOpen, setCustomOpen] = useState(false);
  const preset = useMemo(() => (activePresetId ? getPreset(activePresetId) : undefined), [activePresetId]);
  const atLimit = injectEvents.length >= LIMITS.injectEvents;
  const isOpen = expanded || injectEvents.length > 0;

  const addCustom = () => {
    const desc = text.trim();
    if (!desc || atLimit) return;
    addInject({ id: `custom_${Date.now()}`, description: desc, atRound: round });
    setText('');
  };

  if (!isOpen) {
    return (
      <div className="rounded-panel bg-stage border border-dashed border-ink-3 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Tag tone="dashed">可选进阶</Tag>
          <span className="text-body font-bold text-ink">推演中途注入突发加压变量（上帝视角）</span>
          <span className="text-caption text-ink-2">
            例如在 6h 回合模拟曝光新证据，测试声明抗压能力；不配置也可直接推演
          </span>
        </div>
        <Button size="sm" variant="outline" icon="plus" onClick={() => setExpanded(true)}>
          展开配置（{preset?.injectOptions.length ?? 0} 个预设）
        </Button>
      </div>
    );
  }

  return (
    <Panel tone="stage" className="space-y-4 border border-dashed border-ink-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <MonoLabel>OPTIONAL STRESS TEST · 进阶加压</MonoLabel>
          <h3 className="text-h3 text-ink mt-0.5">推演中途注入突发变量（可选）</h3>
          <p className="text-caption text-ink-2 mt-0.5">
            指定注入回合后勾选预设或自定义突发情况，观察进入「审校与推演」后该回合的舆论爆雷率跳变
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
          {injectEvents.length > 0 ? (
            <Button size="sm" variant="ghost" disabled={busy} onClick={clearInjects}>
              清空（{injectEvents.length}）
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setExpanded(false)}>
              收起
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
                : '自定义突发情况（如：媒体曝光高管不当发言录屏）…'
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

/** 工作台专属交接发射台：把本页「事实标尺 + 声明初稿」明确送入下一栏「审校与推演」 */
export function WorkbenchLaunchpad({
  onNavigate,
}: {
  onNavigate: (tab: CockpitTab, opts?: { simSub?: 'roster' | 'audit' | 'telemetry' | 'feed' }) => void;
}) {
  const { mode, setMode, busy, replaySpeed, setReplaySpeed, factItems, draft, injectEvents, version, presetName } =
    useSandboxStore(
      useShallow((s) => ({
        mode: s.mode,
        setMode: s.setMode,
        busy: s.busy,
        replaySpeed: s.replaySpeed,
        setReplaySpeed: s.setReplaySpeed,
        factItems: s.factItems,
        draft: s.draft,
        injectEvents: s.injectEvents,
        version: s.draftHistory.length + 1,
        presetName: s.activePresetId ? getPreset(s.activePresetId)?.name : undefined,
      })),
    );
  const { apiKey, serverKeyConfigured, setModalOpen } = useSettingsStore(
    useShallow((s) => ({
      apiKey: s.apiKey,
      serverKeyConfigured: s.serverStatus.serverKeyConfigured,
      setModalOpen: s.setModalOpen,
    })),
  );

  const keyReady = Boolean(apiKey.trim()) || serverKeyConfigured;
  const hasDraft = Boolean(draft.body.trim());
  const citableCount = factItems.filter((f) => f.citable).length;
  const hiddenCount = factItems.length - citableCount;

  const handleLaunchBoth = async () => {
    onNavigate('simulation', { simSub: 'roster' });
    await runAuditAndSimulate();
  };

  const handleAuditOnly = async () => {
    onNavigate('simulation', { simSub: 'audit' });
    await runAudit();
  };

  const handleSimOnly = async () => {
    onNavigate('simulation', { simSub: 'roster' });
    await runSimulation();
  };

  const handleReplay = () => {
    if (mode !== 'replay') setMode('replay');
    onNavigate('simulation', { simSub: 'roster' });
    void runReplay();
  };

  return (
    <section
      aria-label="送入审校与推演"
      className="rounded-panel bg-ink text-ink-inv p-5 shadow-lift space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* 左：待送检素材打包清单 */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="font-pixel text-caption font-bold px-2 py-0.5 rounded-full bg-signal text-white">
              STEP 02
            </span>
            <span className="text-body-lg font-extrabold text-ink-inv">
              素材已就绪 · 送入下一栏「审校与推演」
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-caption text-ink-3 tabular-nums">
            <span className="inline-flex items-center gap-1 text-ink-inv/90">
              <Glyph name="check" size={14} className="text-ok" />
              事实标尺 {factItems.length} 条（可公开 {citableCount} / 脱敏 {hiddenCount}）
            </span>
            <span>·</span>
            <span className={`inline-flex items-center gap-1 ${hasDraft ? 'text-ink-inv/90' : 'text-signal-2'}`}>
              <Glyph name={hasDraft ? 'check' : 'bolt'} size={14} className={hasDraft ? 'text-ok' : 'text-signal-2'} />
              {hasDraft ? `声明 V${version}（${draft.body.length} 字）` : '请先填写声明正文'}
            </span>
            <span>·</span>
            <span>突发变量 {injectEvents.length} 项</span>
          </div>
        </div>

        {/* 右：清晰主次动作 */}
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'replay' ? (
            <>
              <div className="bg-shell/10 rounded-full p-1 inline-flex">
                <Segmented
                  size="sm"
                  value={replaySpeed}
                  onChange={setReplaySpeed}
                  accent="signal"
                  ariaLabel="回放速度"
                  options={[
                    { value: 'normal', label: '1x 路演' },
                    { value: 'fast', label: '2x 快览' },
                  ]}
                />
              </div>
              <Button variant="signal" size="lg" icon="play" disabled={busy} onClick={handleReplay}>
                一键启动路演回放（{presetName ?? '当前剧本'}）
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="signal"
                size="lg"
                iconRight="arrow-right"
                disabled={busy || !hasDraft}
                onClick={() => void handleLaunchBoth()}
              >
                一键送入审校与推演（一审 + 二审）
              </Button>
              <button
                type="button"
                disabled={busy || !hasDraft}
                onClick={() => void handleAuditOnly()}
                className="h-11 px-4 rounded-full bg-white/10 hover:bg-white/20 text-caption font-bold text-ink-inv transition-colors disabled:opacity-35"
              >
                仅做 ① 一审审校
              </button>
              <button
                type="button"
                disabled={busy || !hasDraft}
                onClick={() => void handleSimOnly()}
                className="h-11 px-4 rounded-full bg-white/10 hover:bg-white/20 text-caption font-bold text-ink-inv transition-colors disabled:opacity-35"
              >
                仅做 ② 舆论推演
              </button>
            </>
          )}
        </div>
      </div>

      {/* 未装配密钥时的友好引导条（零门槛体验不卡壳） */}
      {mode === 'live' && !keyReady && (
        <div className="rounded-card bg-white/10 border border-white/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-caption text-ink-inv/90 flex items-center gap-2">
            <Glyph name="key" size={15} className="text-signal-2 shrink-0" />
            <span>
              当前尚未装配实时大模型密钥：您可立即装配 API Key 启动真实推演，或先一键体验离线「路演回放」查看全流程效果。
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="signal" icon="key" onClick={() => setModalOpen(true)}>
              装配密钥
            </Button>
            <button
              type="button"
              onClick={handleReplay}
              className="h-8 px-3.5 rounded-full bg-shell text-ink hover:bg-well text-caption font-bold transition-colors"
            >
              零密钥体验路演回放
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
