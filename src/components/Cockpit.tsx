'use client';

// E1 指挥舱（Cockpit）—— 顶栏多视图切换式桌面级 Web App 架构（彻底告别一直往下滑的长页面）
// 5 大顶栏功能区：概览 / 推演工作台 / 审校与推演 / 定调重构 / 存证与词元
// 内置：模型与密钥装配弹窗（SettingsModal）、实时词元电表与脱敏词元资产导出、人民链三审防篡改演练

import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  EcoBadge,
  Glyph,
  MonoLabel,
  Panel,
  SectionHeader,
  Segmented,
  SimulatedMark,
  Tag,
} from '@/components/ui';
import TopNav, { type CockpitTab } from './cockpit/TopNav';
import { Hero } from './cockpit/Hero';
import { DraftEditor, FactList, InjectPanel, WorkbenchHeader } from './cockpit/Workbench';
import { ActionDock, RetestBanner, StatusStack } from './cockpit/ActionDock';
import AuditTarget from './cockpit/AuditTarget';
import RiskGauge from './cockpit/RiskGauge';
import ContagionMap from './cockpit/ContagionMap';
import TelemetryBoard from './cockpit/TelemetryBoard';
import BrawlFeed from './cockpit/BrawlFeed';
import PersonaRoster from './cockpit/PersonaRoster';
import RewriteCompare from './cockpit/RewriteCompare';
import AttestationCertificate from './cockpit/AttestationCertificate';
import { SiteFooter, TrustFoundations } from './cockpit/TrustFoundations';
import SettingsModal from './cockpit/SettingsModal';
import {
  abort,
  applySuggestion,
  loadPresetById,
  retestWithRewrite,
  runAttest,
  runAudit,
  runReplay,
  runRewrite,
  runSimulation,
  verifyReceipt,
  verifyTamperDemo,
} from '@/lib/client/workflow';
import { checkAction } from '@/lib/domain/workflow';
import { estimateLiveCost } from '@/lib/billing/tokenMeter';
import { buildMarkdownReport, buildTokenDatasetJsonl, downloadTextFile } from '@/lib/exportReport';
import { selectCorpusRefs, selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';
import type { PersonaId } from '@/types/sandbox';

type SimSubView = 'roster' | 'audit' | 'telemetry' | 'feed';

/** URL 与本地密钥状态初始化 */
function useAppBootstrap(setTab: (t: CockpitTab) => void) {
  useEffect(() => {
    useSettingsStore.getState().hydrate();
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

/** 视图 3：审校与推演（内置六类 Claude 像素风公众角色卡 + 实时推演动画 + 子标签聚焦切换） */
function SimulationView({ onNavigate }: { onNavigate: (tab: CockpitTab) => void }) {
  const [sub, setSub] = useState<SimSubView>('roster');
  const [selectedPersona, setSelectedPersona] = useState<PersonaId | null>(null);
  const { audit, telemetry, comments, mode, busy, phase, streaming } = useSandboxStore(
    useShallow((s) => ({
      audit: s.audit,
      telemetry: s.telemetry,
      comments: s.comments,
      mode: s.mode,
      busy: s.busy,
      phase: s.phase,
      streaming: s.streaming,
    })),
  );
  const latestTele = telemetry.length ? telemetry[telemetry.length - 1] : null;
  const simulating = busy && phase === 'simulating';

  const handleSelectPersona = (pid: PersonaId | null) => {
    setSelectedPersona(pid);
    if (pid && comments.length > 0 && sub === 'roster') {
      // 保留在当前视图，用户可直接看下方筛选后的反馈或切换至评论流
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<SimSubView>
          value={sub}
          onChange={setSub}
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
          <Button size="sm" variant="ghost" onClick={() => onNavigate('workbench')}>
            修改初稿
          </Button>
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
              onAudit: () => void runAudit(),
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
          <AuditTarget audit={audit} onApplySuggestion={applySuggestion} />
        ) : (
          <Panel tone="stage" className="py-12 text-center space-y-3">
            <p className="text-body text-ink-2">尚未执行一审左脑审校</p>
            <Button variant="signal" onClick={() => void runAudit()} disabled={busy}>
              立即执行左脑审校
            </Button>
          </Panel>
        ))}

      {sub === 'telemetry' &&
        (telemetry.length > 0 ? (
          <TelemetryBoard telemetry={telemetry} />
        ) : (
          <Panel tone="stage" className="py-12 text-center text-body text-ink-2">
            尚未产生遥测数据，启动「二审舆论推演」后实时更新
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
function RewriteView({ onNavigate }: { onNavigate: (tab: CockpitTab) => void }) {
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
    onNavigate('simulation');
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
        <MonoLabel>STAGE 03 · TONE RECONSTRUCTION</MonoLabel>
        <Button size="sm" variant="ink" iconRight="arrow-right" onClick={() => onNavigate('attest')}>
          前往人民链存证与词元账本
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

/** 视图 5：存证与词元（人民链三审存证 + 人民词元工厂电表与资产沉淀 + 内生架构） */
function AttestView({ onNavigate }: { onNavigate: (tab: CockpitTab) => void }) {
  const { receipt, bill, tokenUsage, corpusRefs } = useSandboxStore(
    useShallow((s) => ({
      receipt: s.receipt,
      bill: s.bill,
      tokenUsage: s.tokenUsage,
      corpusRefs: selectCorpusRefs(s),
    })),
  );
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const attestGuard = checkAction('attest', snapshot);
  const liveTokens = tokenUsage.audit + tokenUsage.simulate + tokenUsage.rewrite;
  const liveCost = estimateLiveCost(tokenUsage, corpusRefs.length);

  return (
    <div className="space-y-6">
      {receipt ? (
        <AttestationCertificate
          key={receipt.txHash}
          receipt={receipt}
          bill={bill}
          onVerify={verifyReceipt}
          onTamperDemo={verifyTamperDemo}
          onExportMarkdown={handleExportMarkdown}
          onExportJson={handleExportJson}
          onExportTokenJsonl={handleExportTokenJsonl}
        />
      ) : (
        <Panel tone="shell" className="border-[1.5px] border-ink space-y-6">
          <SectionHeader
            level={2}
            index="STAGE 04"
            en="PEOPLE CHAIN × TOKEN FACTORY"
            title="三审锚定与词元电表预结算台"
            desc="完成一审与二审后，可将全部事实、压测报告与 V2 稿封存为三叶 Merkle 哈希回执，并结算词元与语料分润"
            aside={
              <div className="flex flex-wrap items-center gap-2">
                <EcoBadge kind="chain" compact />
                <SimulatedMark>架构级模拟</SimulatedMark>
              </div>
            }
          />

          {/* 三审就绪进度 + 实时词元读数 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: '一审 · 合规锚点', ready: snapshot.auditCurrent, tok: tokenUsage.audit },
              {
                label: '二审 · 压测锚点',
                ready: snapshot.simulationComplete && snapshot.simulationCurrent,
                tok: tokenUsage.simulate,
              },
              { label: '三审 · 定调锚点（可选）', ready: snapshot.rewriteExists, tok: tokenUsage.rewrite },
            ].map((st) => (
              <div key={st.label} className="rounded-card bg-stage p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-caption font-bold text-ink">{st.label}</span>
                  <Tag tone={st.ready ? 'ok' : 'neutral'}>{st.ready ? '已就绪' : '待完成'}</Tag>
                </div>
                <div className="font-mono text-caption text-ink-2 tabular-nums">
                  消耗 {st.tok.toLocaleString()} 词元
                </div>
              </div>
            ))}

            <div className="rounded-card bg-ink text-ink-inv p-4 space-y-1.5">
              <span className="text-caption text-ink-3 block">当前实时词元估算</span>
              <div className="flex items-baseline gap-1 text-signal-2 tabular-nums">
                <span className="font-sans text-body font-black">¥</span>
                <span className="font-pixel text-h2 font-bold">{liveCost.toFixed(4)}</span>
              </div>
              <span className="font-mono text-caption text-ink-3 block tabular-nums">
                {liveTokens.toLocaleString()} tok · 引用语料 {corpusRefs.length} 条
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
            <span className="text-caption text-ink-2 flex items-center gap-2">
              <Glyph name="shield" size={16} />
              {attestGuard.ok ? '三审条件已齐备，可立即签发存证回执与正式账单' : attestGuard.reason}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="signal"
                icon="shield"
                disabled={!attestGuard.ok}
                title={attestGuard.reason}
                onClick={() => void runAttest()}
              >
                生成三审三校存证回执
              </Button>
              <Button variant="ghost" onClick={() => onNavigate('workbench')}>
                返回工作台
              </Button>
            </div>
          </div>
        </Panel>
      )}

      <TrustFoundations />
    </div>
  );
}

export default function Cockpit() {
  const [activeTab, setActiveTab] = useState<CockpitTab>('overview');
  useAppBootstrap(setActiveTab);

  const navigate = (tab: CockpitTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen px-3 sm:px-6 py-4 sm:py-6">
      <main className="max-w-[1320px] mx-auto bg-shell rounded-shell shadow-shell p-5 sm:p-8 space-y-6">
        <TopNav activeTab={activeTab} onSelectTab={navigate} />

        {/* 全局实时状态条（运行中 / 过期提醒 / 错误 + 快捷装配密钥） */}
        <StatusStack />

        {/* 顶栏切换的 5 大功能区：每次聚焦当前工作区，告别一直往下滑 */}
        <div className="min-h-[540px]">
          {activeTab === 'overview' && <Hero onNavigate={navigate} />}

          {activeTab === 'workbench' && (
            <section className="space-y-5">
              <WorkbenchHeader />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <FactList />
                <DraftEditor />
              </div>
              <InjectPanel />
              <ActionDock onNavigate={navigate} />
            </section>
          )}

          {activeTab === 'simulation' && (
            <section className="space-y-5">
              <ActionDock onNavigate={navigate} />
              <SimulationView onNavigate={navigate} />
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
              <AttestView onNavigate={navigate} />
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
