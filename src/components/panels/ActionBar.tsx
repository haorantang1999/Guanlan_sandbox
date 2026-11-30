'use client';

// 核心动作控制栏（按工作流状态机守卫禁用并提示原因）+ 状态条 / 错误条 / 过期提示

import { useShallow } from 'zustand/react/shallow';
import { selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { checkAction, type WorkflowAction } from '@/lib/domain/workflow';
import { LIMITS } from '@/lib/contracts/limits';
import { getPreset } from '@data/demo_presets';
import { runAttest, runAudit, runReplay, runRewrite, runSimulation } from '@/lib/client/workflow';

const LIVE_ACTIONS: { action: WorkflowAction; label: string; cls: string; run: () => unknown }[] = [
  { action: 'audit', label: '① 左脑审校', cls: 'bg-blue-600 hover:bg-blue-500', run: runAudit },
  { action: 'simulate', label: '② 红蓝推演', cls: 'bg-rose-600 hover:bg-rose-500', run: runSimulation },
  { action: 'rewrite', label: '③ 红军重写', cls: 'bg-amber-600 hover:bg-amber-500', run: runRewrite },
  { action: 'attest', label: '④ 存证计费', cls: 'bg-emerald-600 hover:bg-emerald-500', run: runAttest },
];

export function ActionBar() {
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const { mode, busy, replaySpeed, setReplaySpeed, signerName, setSignerName, presetName } =
    useSandboxStore(
      useShallow((s) => ({
        mode: s.mode,
        busy: s.busy,
        replaySpeed: s.replaySpeed,
        setReplaySpeed: s.setReplaySpeed,
        signerName: s.signerName,
        setSignerName: s.setSignerName,
        presetName: s.activePresetId ? getPreset(s.activePresetId)?.name : undefined,
      })),
    );

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-950/90 p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {mode === 'replay' ? (
          <>
            <button
              type="button"
              onClick={() => void runReplay()}
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-40 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition"
            >
              ▶ 一键回放完整四步推演（{presetName ?? '默认剧本'}）
            </button>
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
              {(['normal', 'fast'] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setReplaySpeed(sp)}
                  className={`px-2.5 py-1 rounded-md ${replaySpeed === sp ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
                >
                  {sp === 'normal' ? '路演节奏 1x' : '快速预览 2x'}
                </button>
              ))}
            </div>
          </>
        ) : (
          LIVE_ACTIONS.map(({ action, label, cls, run }) => {
            const g = checkAction(action, snapshot);
            return (
              <button
                key={action}
                type="button"
                onClick={() => void run()}
                disabled={!g.ok}
                title={g.ok ? undefined : g.reason}
                className={`px-4 py-2 rounded-xl ${cls} disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold text-white transition`}
              >
                {label}
              </button>
            );
          })
        )}
      </div>

      <label className="flex items-center gap-2 text-xs">
        <span className="text-slate-500">签发人：</span>
        <input
          type="text"
          value={signerName}
          maxLength={LIMITS.signer}
          onChange={(e) => setSignerName(e.target.value)}
          className="w-32 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
        />
      </label>
    </section>
  );
}

export function StatusBanner() {
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const { busy, streaming, error, setError, hasAudit, hasSim, elapsedMs, mode } = useSandboxStore(
    useShallow((s) => ({
      busy: s.busy,
      streaming: s.streaming,
      error: s.error,
      setError: s.setError,
      hasAudit: Boolean(s.audit),
      hasSim: s.telemetry.length > 0,
      elapsedMs: s.simulationElapsedMs,
      mode: s.mode,
    })),
  );
  const stale =
    !busy && ((hasAudit && !snapshot.auditCurrent) || (hasSim && snapshot.simulationComplete && !snapshot.simulationCurrent));

  return (
    <>
      {busy && streaming && (
        <div className="rounded-xl border border-blue-500/40 bg-blue-950/30 px-4 py-2.5 text-xs text-blue-200 flex items-center gap-2.5" role="status">
          <span className="inline-block w-2 h-2 rounded-full bg-blue-400 animate-ping" />
          <span>{streaming}</span>
        </div>
      )}

      {stale && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
          ⚠️ 初稿或事实清单已修改，下方审校/推演结果对应的是修改前的版本，请重新执行后再存证（防止「审 A 稿、发 B 稿」）。
        </div>
      )}

      {!busy && mode === 'live' && elapsedMs !== null && snapshot.simulationComplete && (
        <div className="text-[11px] text-slate-500 text-right tabular-nums">
          本次 3 轮推演耗时 {(elapsedMs / 1000).toFixed(1)}s（PRD 目标 12–15s）
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-2" role="alert">
          <span>⚠️ {error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-300 hover:text-white shrink-0">
            关闭
          </button>
        </div>
      )}
    </>
  );
}
