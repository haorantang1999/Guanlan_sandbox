'use client';

// 观澜沙盘 · 危机公关红蓝对抗推演指挥舱（组合层）
// 职责：仅负责页面布局与 URL 初始化；业务流程见 lib/client/workflow.ts，状态见 store/useSandboxStore.ts。
// 四步闭环：事实与初稿工作台 → ① 左脑审校 → ② 右脑推演 → ③ 红军重写（可二次复测）→ ④ 人民链存证计费

import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { checkAction } from '@/lib/domain/workflow';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';
import { buildMarkdownReport, downloadTextFile } from '@/lib/exportReport';
import { abort, applySuggestion, loadPresetById, retestWithRewrite, verifyReceipt } from '@/lib/client/workflow';
import HeaderBar from './panels/HeaderBar';
import { PresetBar, StepNav } from './panels/StepNav';
import { DraftEditor, FactListPanel } from './panels/InputWorkbench';
import InjectPanel from './panels/InjectPanel';
import { ActionBar, StatusBanner } from './panels/ActionBar';
import ContagionStarMap from './vfx/ContagionStarMap';
import BrawlFeedStream from './vfx/BrawlFeedStream';
import SniperTarget from './vfx/SniperTarget';
import DefconAlert from './vfx/DefconAlert';
import RedGreenReversal from './vfx/RedGreenReversal';
import TelemetryDashboard from './vfx/TelemetryDashboard';
import AttestationCard from './vfx/AttestationCard';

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

/** 二次入沙盘复测对比条：上一版本终局爆雷率 → 当前版本终局爆雷率（均为真实推演结果） */
function RetestComparison() {
  const { prev, version, current } = useSandboxStore(
    useShallow((s) => {
      const last = s.telemetry[s.telemetry.length - 1];
      const prevVersion = s.draftHistory[s.draftHistory.length - 1];
      return {
        prev: prevVersion?.finalBlastRate ?? null,
        version: s.draftHistory.length + 1,
        current: last?.round === 'r3_24h' ? last.blastRate : null,
      };
    }),
  );
  if (prev === null || current === null) return null;
  const delta = prev - current;
  return (
    <section className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="text-sm text-slate-200">
        <span className="font-semibold text-emerald-300">二次入沙盘复测</span>
        <span className="text-slate-400 ml-2 text-xs">同一批蓝军人设、同等推演条件下的真实对比</span>
      </div>
      <div className="flex items-center gap-3 tabular-nums">
        <span className="text-xs text-slate-400">V{version - 1}</span>
        <span className="text-2xl font-black text-rose-500">{prev}%</span>
        <span className={delta > 0 ? 'text-emerald-400' : 'text-amber-400'}>{delta > 0 ? '↘' : '→'}</span>
        <span className="text-xs text-slate-400">V{version}</span>
        <span className={`text-2xl font-black ${delta > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>{current}%</span>
        {delta !== 0 && (
          <span className="text-xs font-bold text-emerald-400">
            {delta > 0 ? `-${delta}` : `+${-delta}`}pt
          </span>
        )}
      </div>
    </section>
  );
}

function Results() {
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

  return (
    <>
      {audit && (
        <section className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">一审 · 左脑合规审校与句级狙击标靶</h2>
            <span className="text-[11px] text-slate-500">「采纳建议」直接修正初稿（修改后需重新审校）</span>
          </div>
          <SniperTarget audit={audit} onApplySuggestion={applySuggestion} />
        </section>
      )}

      <RetestComparison />

      {latestTele && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 flex flex-col">
            <DefconAlert blastRate={latestTele.blastRate} roundLabel={latestTele.label} focusShift={latestTele.focusShift} />
          </div>
          <div className="lg:col-span-7">
            <ContagionStarMap comments={comments} />
          </div>
        </section>
      )}

      {telemetry.length > 0 && <TelemetryDashboard telemetry={telemetry} />}

      {comments.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">二审 · 盖楼互撕评论区攻防实录</h2>
          <BrawlFeedStream comments={comments} />
        </section>
      )}

      {rewrite && (
        <RedGreenReversal
          rewrite={rewrite}
          originalDraftBody={draftBody || previousBody}
          onAdoptAndRetest={() => void retestWithRewrite()}
          retestDisabledReason={retestDisabledReason}
        />
      )}

      {receipt && (
        <AttestationCard
          key={receipt.txHash}
          receipt={receipt}
          bill={bill}
          onVerify={verifyReceipt}
          onExportMarkdown={handleExportMarkdown}
          onExportJson={handleExportJson}
        />
      )}
    </>
  );
}

export default function Sandbox() {
  useUrlBootstrap();
  return (
    <main className="min-h-screen px-4 sm:px-6 py-6 max-w-6xl mx-auto space-y-6">
      <HeaderBar />
      <StepNav />
      <PresetBar />
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <FactListPanel />
        <DraftEditor />
      </section>
      <InjectPanel />
      <ActionBar />
      <StatusBanner />
      <Results />
    </main>
  );
}
