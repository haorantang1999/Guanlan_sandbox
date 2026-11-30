'use client';

// E1 指挥舱页面组合层（Cockpit）—— 「词元工业」白色大圆角外壳包裹全部功能区块
// 职责：页面骨架组合与 URL 初始化；业务流程见 lib/client/workflow.ts，状态见 store/useSandboxStore.ts。

import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { SectionHeader } from '@/components/ui';
import TopNav from './cockpit/TopNav';
import { EcoStrip, Hero } from './cockpit/Hero';
import { DraftEditor, FactList, InjectPanel, WorkbenchHeader } from './cockpit/Workbench';
import { ActionDock, RetestBanner, StatusStack } from './cockpit/ActionDock';
import AuditTarget from './cockpit/AuditTarget';
import RiskGauge from './cockpit/RiskGauge';
import ContagionMap from './cockpit/ContagionMap';
import TelemetryBoard from './cockpit/TelemetryBoard';
import BrawlFeed from './cockpit/BrawlFeed';
import RewriteCompare from './cockpit/RewriteCompare';
import AttestationCertificate from './cockpit/AttestationCertificate';
import { SiteFooter, TrustFoundations } from './cockpit/TrustFoundations';
import { abort, applySuggestion, loadPresetById, retestWithRewrite, verifyReceipt } from '@/lib/client/workflow';
import { checkAction } from '@/lib/domain/workflow';
import { buildMarkdownReport, downloadTextFile } from '@/lib/exportReport';
import { selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';

/** URL 初始化：?mode=stage_replay（路演保命）与 ?preset=food_safety|product_recall|gov_notice */
function useUrlBootstrap() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get('mode');
    if (urlMode === 'stage_replay' || urlMode === 'replay') useSandboxStore.getState().setMode('replay');
    const urlPreset = params.get('preset');
    loadPresetById(urlPreset && getPreset(urlPreset) ? urlPreset : DEMO_PRESETS[0].id);
    return () => abort();
  }, []);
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

function ResultsSection() {
  const { audit, telemetry, comments, rewrite, receipt, bill, draftBody, previousBody, mode } = useSandboxStore(
    useShallow((s) => ({
      audit: s.audit,
      telemetry: s.telemetry,
      comments: s.comments,
      rewrite: s.rewrite,
      receipt: s.receipt,
      bill: s.bill,
      draftBody: s.draft.body,
      previousBody: s.draftHistory[s.draftHistory.length - 1]?.draft.body,
      mode: s.mode,
    })),
  );
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const retestGuard = checkAction('retest', snapshot);
  const retestDisabledReason =
    mode === 'replay' ? '路演回放模式不支持二次复测（需实时 LLM 推演）' : retestGuard.ok ? undefined : retestGuard.reason;
  const latestTele = telemetry.length ? telemetry[telemetry.length - 1] : null;
  const hasAnyResult = Boolean(audit || latestTele || comments.length > 0 || rewrite || receipt);

  return (
    <section id="results" className="space-y-6 scroll-mt-6">
      {hasAnyResult && (
        <SectionHeader
          level={1}
          index="STEP 02"
          en="SANDBOX OUTPUTS"
          title="舆论攻防推演与三审存证结果"
          desc="从一审合规狙击、二审舆论质询到三审定调逆转与人民链存证回执"
          aside={
            <div className="flex flex-wrap items-center gap-1.5">
              <a href="#workbench" className="h-8 px-3 rounded-full bg-well text-caption font-bold text-ink inline-flex items-center hover:bg-ink hover:text-ink-inv transition-colors">
                回到工作台
              </a>
              {audit && (
                <a href="#step-audit" className="h-8 px-3 rounded-full bg-well text-caption font-bold text-ink inline-flex items-center hover:bg-ink hover:text-ink-inv transition-colors">
                  一审审校
                </a>
              )}
              {latestTele && (
                <a href="#step-sim" className="h-8 px-3 rounded-full bg-well text-caption font-bold text-ink inline-flex items-center hover:bg-ink hover:text-ink-inv transition-colors">
                  二审推演
                </a>
              )}
              {rewrite && (
                <a href="#step-rewrite" className="h-8 px-3 rounded-full bg-well text-caption font-bold text-ink inline-flex items-center hover:bg-ink hover:text-ink-inv transition-colors">
                  三审重写
                </a>
              )}
              {receipt && (
                <a href="#step-attest" className="h-8 px-3 rounded-full bg-ink text-caption font-bold text-ink-inv inline-flex items-center hover:bg-signal transition-colors">
                  人民链存证
                </a>
              )}
            </div>
          }
        />
      )}

      {audit && (
        <div id="step-audit" className="scroll-mt-6">
          <AuditTarget audit={audit} onApplySuggestion={applySuggestion} />
        </div>
      )}

      <RetestBanner />

      {latestTele && (
        <div id="step-sim" className="scroll-mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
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

      {telemetry.length > 0 && <TelemetryBoard telemetry={telemetry} />}

      {comments.length > 0 && <BrawlFeed comments={comments} />}

      {rewrite && (
        <div id="step-rewrite" className="scroll-mt-6">
          <RewriteCompare
            rewrite={rewrite}
            originalDraftBody={draftBody || previousBody}
            onAdoptAndRetest={() => void retestWithRewrite()}
            retestDisabledReason={retestDisabledReason}
          />
        </div>
      )}

      {receipt && (
        <div id="step-attest" className="scroll-mt-6">
          <AttestationCertificate
            key={receipt.txHash}
            receipt={receipt}
            bill={bill}
            onVerify={verifyReceipt}
            onExportMarkdown={handleExportMarkdown}
            onExportJson={handleExportJson}
          />
        </div>
      )}
    </section>
  );
}

export default function Cockpit() {
  useUrlBootstrap();

  return (
    <div className="min-h-screen px-3 sm:px-6 py-4 sm:py-8">
      <main className="max-w-[1320px] mx-auto bg-shell rounded-shell shadow-shell p-5 sm:p-8 space-y-12">
        <TopNav />
        <Hero />
        <EcoStrip />

        <section id="workbench" className="space-y-6 scroll-mt-6">
          <WorkbenchHeader />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <FactList />
            <DraftEditor />
          </div>
          <InjectPanel />
          <StatusStack />
          <ActionDock />
        </section>

        <ResultsSection />
        <TrustFoundations />
        <SiteFooter />
      </main>
    </div>
  );
}
