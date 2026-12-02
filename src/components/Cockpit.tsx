'use client';

// E1 指挥舱（Cockpit）—— 顶栏多视图切换式桌面级 Web App 架构（彻底告别一直往下滑的长页面）
// 5 大顶栏功能区：概览 / 推演工作台 / 审校与推演 / 定调重构 / 存证与词元
// 内置：模型与密钥装配弹窗（SettingsModal）、工作台→推演直通发射台、完整的人民链存证与词元工厂工作区

import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  Glyph,
  MonoLabel,
  Panel,
  Segmented,
  Tag,
} from '@/components/ui';
import TopNav, { type CockpitTab } from './cockpit/TopNav';
import { Hero } from './cockpit/Hero';
import {
  DraftEditor,
  FactList,
  InjectPanel,
  WorkbenchHeader,
  WorkbenchLaunchpad,
} from './cockpit/Workbench';
import { ActionDock, RetestBanner, StatusStack } from './cockpit/ActionDock';
import AuditTarget from './cockpit/AuditTarget';
import RiskGauge from './cockpit/RiskGauge';
import ContagionMap from './cockpit/ContagionMap';
import TelemetryBoard from './cockpit/TelemetryBoard';
import BrawlFeed from './cockpit/BrawlFeed';
import PersonaRoster from './cockpit/PersonaRoster';
import RewriteCompare from './cockpit/RewriteCompare';
import AttestStudio from './cockpit/AttestStudio';
import { SiteFooter } from './cockpit/TrustFoundations';
import SettingsModal from './cockpit/SettingsModal';
import {
  abort,
  applySuggestion,
  loadPresetById,
  retestWithRewrite,
  runAudit,
  runReplay,
  runRewrite,
  runSimulation,
} from '@/lib/client/workflow';
import { checkAction } from '@/lib/domain/workflow';
import { buildMarkdownReport, buildTokenDatasetJsonl, downloadTextFile } from '@/lib/exportReport';
import { useAttestLedgerStore } from '@/store/useAttestLedgerStore';
import { selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';
import type { PersonaId } from '@/types/sandbox';

export type SimSubView = 'roster' | 'audit' | 'telemetry' | 'feed';

/** URL、本地密钥与存证记录簿初始化 */
function useAppBootstrap(setTab: (t: CockpitTab) => void) {
  useEffect(() => {
    useSettingsStore.getState().hydrate();
    useAttestLedgerStore.getState().hydrate();
    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get('mode');
    if (urlMode === 'stage_replay' || urlMode === 'replay') {
      useSandboxStore.getState().setMode('replay');
    }
    const urlTab = params.get('tab') as CockpitTab | null;
    if (urlTab && ['overview', 'workbench', 'simulation', 'rewrite', 'attest'].includes(urlTab)) {
      setTab(urlTab);
    }
    const urlPreset = params.get('preset');
    loadPresetById(urlPreset && getPreset(urlPreset) ? urlPreset : DEMO_PRESETS[0].id);
    return () => abort();
  }, [setTab]);
}

function exportPayload() {
  const s = useSandboxStore.getState();
  return {
    presetId: s.activePresetId,
    presetName: s.activePresetId ? getPreset(s.activePresetId)?.name : undefined,
    facts: s.factItems,
    draft: s.draft,
    draftHistory: s.draftHistory,
    audit: s.audit,
    comments: s.comments,
    telemetry: s.telemetry,
    injectEvents: s.injectEvents,
    rewrite: s.rewrite,
    receipt: s.receipt,
    bill: s.bill,
  };
}

function handleExportMarkdown() {
  downloadTextFile(`guanlan-report-${Date.now()}.md`, buildMarkdownReport(exportPayload()), 'text/markdown;charset=utf-8');
}

function handleExportJson() {
  downloadTextFile(
    `guanlan-snapshot-${Date.now()}.json`,
    JSON.stringify({ exportedAt: new Date().toISOString(), ...exportPayload() }, null, 2),
    'application/json;charset=utf-8',
  );
}

function handleExportTokenJsonl() {
  const jsonl = buildTokenDatasetJsonl(exportPayload());
  if (!jsonl) return;
  downloadTextFile(`guanlan-tokens-${Date.now()}.jsonl`, jsonl, 'application/x-ndjson;charset=utf-8');
}

/** 视图 3：审校与推演（顶部显示来自工作台的素材来源条 + 六类像素公众矩阵 + 一审标靶 + 遥测大屏 + 反馈实录） */
function SimulationView({
  sub,
  onChangeSub,
  onNavigate,
}: {
  sub: SimSubView;
  onChangeSub: (s: SimSubView) => void;
  onNavigate: (tab: CockpitTab, opts?: { simSub?: SimSubView }) => void;
}) {
  const [selectedPersona, setSelectedPersona] = useState<PersonaId | null>(null);
  const { audit, telemetry, comments, mode, busy, phase, streaming, draft, factItems, injectEvents, version } =
    useSandboxStore(
      useShallow((s) => ({
        audit: s.audit,
        telemetry: s.telemetry,
        comments: s.comments,
        mode: s.mode,
        busy: s.busy,
        phase: s.phase,
        streaming: s.streaming,
        draft: s.draft,
        factItems: s.factItems,
        injectEvents: s.injectEvents,
        version: s.draftHistory.length + 1,
      })),
    );
  const latestTele = telemetry.length ? telemetry[telemetry.length - 1] : null;
  const simulating = busy && phase === 'simulating';
  const citableCount = factItems.filter((f) => f.citable).length;
  const hiddenCount = factItems.length - citableCount;

  const handleSelectPersona = (pid: PersonaId | null) => {
    setSelectedPersona(pid);
  };

  return (
    <div className="space-y-5">
      {/* 来自「推演工作台」的素材上下文条：双向打通工作台与审校推演的连接关系 */}
      <div className="rounded-card bg-stage border border-line px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0 text-caption">
          <Tag tone="ink">来自推演工作台</Tag>
          <span className="font-bold text-ink truncate max-w-[300px] sm:max-w-[420px]">
            V{version}「{draft.title || '未命名声明'}」
          </span>
          <span className="text-ink-3 hidden sm:inline">·</span>
          <span className="text-ink-2 tabular-nums">
            对照事实标尺 {factItems.length} 条（公开 {citableCount} / 脱敏 {hiddenCount}）
          </span>
          {injectEvents.length > 0 && (
            <Tag tone="warn">已挂突发变量 {injectEvents.length} 项</Tag>
          )}
        </div>
        <Button size="sm" variant="outline" icon="pen" onClick={() => onNavigate('workbench')}>
          返回工作台修改素材
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<SimSubView>
          value={sub}
          onChange={onChangeSub}
          accent="ink"
          ariaLabel="审校与推演子视图"
          options={[
            { value: 'roster', label: '角色矩阵与风险概览' },
            { value: 'audit', label: `一审标靶${audit ? ` (${audit.issues.length})` : ''}` },
            { value: 'telemetry', label: `遥测大屏 (${telemetry.length}/3)` },
            { value: 'feed', label: `公众反馈实录 (${comments.length})` },
          ]}
        />
        <div className="flex items-center gap-2">
          <Button size="sm" variant="signal" iconRight="arrow-right" onClick={() => onNavigate('rewrite')}>
            前往定调重构
          </Button>
        </div>
      </div>

      <RetestBanner />

      {sub === 'roster' && (
        <div className="space-y-6">
          <PersonaRoster
            comments={comments}
            telemetry={telemetry}
            simulating={simulating}
            streamingText={streaming}
            selectedPersona={selectedPersona}
            onSelectPersona={handleSelectPersona}
            actions={{
              mode,
              busy,
              onAudit: () => {
                onChangeSub('audit');
                void runAudit();
              },
              onSimulate: () => void runSimulation(),
              onReplay: () => void runReplay(),
              onEditDraft: () => onNavigate('workbench'),
            }}
          />

          {latestTele && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5">
                <RiskGauge
                  blastRate={latestTele.blastRate}
                  roundLabel={latestTele.label}
                  focusShift={latestTele.focusShift}
                />
              </div>
              <div className="lg:col-span-7">
                <ContagionMap comments={comments} />
              </div>
            </div>
          )}

          {selectedPersona && comments.length > 0 && (
            <BrawlFeed
              comments={comments}
              personaFilter={selectedPersona}
              onClearPersonaFilter={() => setSelectedPersona(null)}
            />
          )}

          {audit && <AuditTarget audit={audit} onApplySuggestion={applySuggestion} />}
        </div>
      )}

      {sub === 'audit' &&
        (audit ? (
          <div className="space-y-4">
            <AuditTarget audit={audit} onApplySuggestion={applySuggestion} />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="ghost" onClick={() => onNavigate('workbench')}>
                回工作台微调初稿
              </Button>
              <Button
                variant="signal"
                iconRight="arrow-right"
                disabled={busy}
                onClick={() => {
                  onChangeSub('roster');
                  void runSimulation();
                }}
              >
                继续执行 ② 6 类公众三轮舆论推演
              </Button>
            </div>
          </div>
        ) : (
          <Panel tone="stage" className="py-12 text-center space-y-3">
            <p className="text-body text-ink-2">尚未执行一审左脑审校，将对照工作台左侧事实标尺逐条核查声明硬伤</p>
            <Button variant="signal" icon="scan" onClick={() => void runAudit()} disabled={busy}>
              立即执行 ① 一审合规审校
            </Button>
          </Panel>
        ))}

      {sub === 'telemetry' &&
        (telemetry.length > 0 ? (
          <TelemetryBoard telemetry={telemetry} />
        ) : (
          <Panel tone="stage" className="py-12 text-center space-y-3">
            <p className="text-body text-ink-2">尚未产生遥测数据，启动「二审舆论推演」后实时更新 1h / 6h / 24h 曲线</p>
            <Button
              variant="ink"
              icon="users"
              disabled={busy}
              onClick={() => {
                onChangeSub('roster');
                void runSimulation();
              }}
            >
              启动 ② 舆论推演
            </Button>
          </Panel>
        ))}

      {sub === 'feed' && (
        <BrawlFeed
          comments={comments}
          personaFilter={selectedPersona}
          onClearPersonaFilter={() => setSelectedPersona(null)}
        />
      )}
    </div>
  );
}

/** 视图 4：定调重构（三审 V1/V2 对比 + 二次入沙盘复测） */
function RewriteView({ onNavigate }: { onNavigate: (tab: CockpitTab, opts?: { simSub?: SimSubView }) => void }) {
  const { rewrite, draftBody, previousBody, mode } = useSandboxStore(
    useShallow((s) => ({
      rewrite: s.rewrite,
      draftBody: s.draft.body,
      previousBody: s.draftHistory[s.draftHistory.length - 1]?.draft.body,
      mode: s.mode,
    })),
  );
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const rewriteGuard = checkAction('rewrite', snapshot);
  const retestGuard = checkAction('retest', snapshot);
  const retestDisabledReason =
    mode === 'replay' ? '路演回放模式不支持二次复测（需实时 LLM 推演）' : retestGuard.ok ? undefined : retestGuard.reason;

  const handleRetest = async () => {
    onNavigate('simulation', { simSub: 'roster' });
    await retestWithRewrite();
  };

  if (!rewrite) {
    return (
      <Panel tone="stage" className="py-16 text-center space-y-5">
        <MonoLabel>MAINSTREAM CORPUS · V2 REWRITE</MonoLabel>
        <h2 className="text-h2 text-ink">尚未生成三审定调重构稿（V2）</h2>
        <p className="text-body text-ink-2 max-w-lg mx-auto">
          {rewriteGuard.ok
            ? '已完成前置审校/推演，现在可调用人民信源主流价值语料按四段范式重构 V2 稿。'
            : rewriteGuard.reason}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="signal"
            size="lg"
            icon="pen"
            disabled={!rewriteGuard.ok}
            title={rewriteGuard.reason}
            onClick={() => void runRewrite()}
          >
            启动 ③ 定调重构重写
          </Button>
          <Button variant="ghost" onClick={() => onNavigate('simulation')}>
            查看审校与推演
          </Button>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-caption text-ink-2">
          <Glyph name="pen" size={15} />
          <MonoLabel>STAGE 03 · TONE RECONSTRUCTION</MonoLabel>
        </span>
        <Button size="sm" variant="ink" iconRight="arrow-right" onClick={() => onNavigate('attest')}>
          前往人民链存证与词元中心
        </Button>
      </div>
      <RetestBanner />
      <RewriteCompare
        rewrite={rewrite}
        originalDraftBody={draftBody || previousBody}
        onAdoptAndRetest={() => void handleRetest()}
        retestDisabledReason={retestDisabledReason}
      />
    </div>
  );
}

export default function Cockpit() {
  const [activeTab, setActiveTab] = useState<CockpitTab>('overview');
  const [simSub, setSimSub] = useState<SimSubView>('roster');
  useAppBootstrap(setActiveTab);

  const navigate = (tab: CockpitTab, opts?: { simSub?: SimSubView }) => {
    setActiveTab(tab);
    if (opts?.simSub) setSimSub(opts.simSub);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen px-3 sm:px-6 py-4 sm:py-6">
      <main className="max-w-[1320px] mx-auto bg-shell rounded-shell shadow-shell p-5 sm:p-8 space-y-6">
        <TopNav activeTab={activeTab} onSelectTab={(t) => navigate(t)} />

        {/* 全局实时状态条（运行中 / 过期提醒 / 错误 + 快捷装配密钥） */}
        <StatusStack />

        {/* 顶栏切换的 5 大功能区：每次聚焦当前工作区，告别一直往下滑 */}
        <div className="min-h-[540px]">
          {activeTab === 'overview' && <Hero onNavigate={(t) => navigate(t)} />}

          {activeTab === 'workbench' && (
            <section className="space-y-5">
              <WorkbenchHeader />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <FactList />
                <DraftEditor />
              </div>
              <InjectPanel />
              <WorkbenchLaunchpad onNavigate={navigate} />
            </section>
          )}

          {activeTab === 'simulation' && (
            <section className="space-y-5">
              <ActionDock onNavigate={navigate} />
              <SimulationView sub={simSub} onChangeSub={setSimSub} onNavigate={navigate} />
            </section>
          )}

          {activeTab === 'rewrite' && (
            <section className="space-y-5">
              <ActionDock onNavigate={navigate} />
              <RewriteView onNavigate={navigate} />
            </section>
          )}

          {activeTab === 'attest' && (
            <section className="space-y-5">
              <AttestStudio
                onNavigate={(t) => navigate(t)}
                onExportMarkdown={handleExportMarkdown}
                onExportJson={handleExportJson}
                onExportTokenJsonl={handleExportTokenJsonl}
              />
            </section>
          )}
        </div>

        <SiteFooter />
      </main>

      {/* 模型与密钥装配弹窗 */}
      <SettingsModal />
    </div>
  );
}
