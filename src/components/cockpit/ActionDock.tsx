'use client';

// D7 行动坞（ActionDock）+ 状态提示栈（StatusStack）+ D15 二次复测对比条（RetestBanner）
// 顶部切换式工作流联动：点击任意步骤执行后自动切换至对应结果功能区，无需长页面下滑

import { useShallow } from 'zustand/react/shallow';
import {
  Bracket,
  Button,
  Callout,
  Glyph,
  MonoLabel,
  Segmented,
  StatusDot,
} from '@/components/ui';
import { runAttest, runAudit, runReplay, runRewrite, runSimulation } from '@/lib/client/workflow';
import { LIMITS } from '@/lib/contracts/limits';
import { checkAction, type WorkflowAction } from '@/lib/domain/workflow';
import { selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import { getPreset } from '@data/demo_presets';
import type { CockpitTab } from './TopNav';

const LIVE_STEPS: {
  num: number;
  action: WorkflowAction;
  label: string;
  targetTab: CockpitTab;
  run: () => Promise<boolean>;
}[] = [
  { num: 1, action: 'audit', label: '左脑审校', targetTab: 'simulation', run: runAudit },
  { num: 2, action: 'simulate', label: '舆论推演', targetTab: 'simulation', run: runSimulation },
  { num: 3, action: 'rewrite', label: '定调重写', targetTab: 'rewrite', run: runRewrite },
  { num: 4, action: 'attest', label: '生成存证', targetTab: 'attest', run: runAttest },
];

export interface ActionDockProps {
  onNavigate?: (tab: CockpitTab, opts?: { simSub?: 'roster' | 'audit' | 'telemetry' | 'feed' }) => void;
}

export function ActionDock({ onNavigate }: ActionDockProps) {
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const { mode, busy, replaySpeed, setReplaySpeed, signerName, setSignerName, presetName, hasReceipt } =
    useSandboxStore(
      useShallow((s) => ({
        mode: s.mode,
        busy: s.busy,
        replaySpeed: s.replaySpeed,
        setReplaySpeed: s.setReplaySpeed,
        signerName: s.signerName,
        setSignerName: s.setSignerName,
        presetName: s.activePresetId ? getPreset(s.activePresetId)?.name : undefined,
        hasReceipt: Boolean(s.receipt),
      })),
    );

  const nextRecommended: WorkflowAction | null = !snapshot.auditCurrent
    ? 'audit'
    : !snapshot.simulationComplete || !snapshot.simulationCurrent
      ? 'simulate'
      : !snapshot.rewriteExists
        ? 'rewrite'
        : !hasReceipt
          ? 'attest'
          : null;

  const isDone = (action: WorkflowAction) => {
    if (action === 'audit') return snapshot.auditCurrent;
    if (action === 'simulate') return snapshot.simulationComplete && snapshot.simulationCurrent;
    if (action === 'rewrite') return snapshot.rewriteExists;
    if (action === 'attest') return hasReceipt;
    return false;
  };

  const handleRunStep = async (step: (typeof LIVE_STEPS)[number]) => {
    if (step.action === 'simulate') onNavigate?.(step.targetTab, { simSub: 'roster' });
    const ok = await step.run();
    if (ok) {
      if (step.action === 'audit') onNavigate?.(step.targetTab, { simSub: 'audit' });
      else if (step.action === 'simulate') onNavigate?.(step.targetTab, { simSub: 'roster' });
      else onNavigate?.(step.targetTab);
    }
  };

  const handleRunReplay = () => {
    onNavigate?.('simulation', { simSub: 'roster' });
    void runReplay();
  };

  return (
    <section
      aria-label="推演控制栏"
      className="rounded-panel bg-ink text-ink-inv px-5 py-3.5 shadow-lift flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        {mode === 'replay' ? (
          <>
            <Button variant="signal" size="md" icon="play" disabled={busy} onClick={handleRunReplay}>
              一键回放完整四步推演（{presetName ?? '默认剧本'}）
            </Button>
            <div className="bg-shell/10 rounded-full p-1 inline-flex">
              <Segmented
                size="sm"
                value={replaySpeed}
                onChange={setReplaySpeed}
                accent="signal"
                ariaLabel="回放速度"
                options={[
                  { value: 'normal', label: '路演节奏 1x' },
                  { value: 'fast', label: '快速预览 2x' },
                ]}
              />
            </div>
          </>
        ) : (
          LIVE_STEPS.map((step) => {
            const g = checkAction(step.action, snapshot);
            const done = isDone(step.action);
            const isNext = nextRecommended === step.action && g.ok;
            return (
              <button
                key={step.action}
                type="button"
                onClick={() => void handleRunStep(step)}
                disabled={!g.ok}
                title={g.ok ? (isNext ? `推荐下一步：${step.label}` : step.label) : g.reason}
                className={`h-10 px-4 rounded-full text-caption font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                  isNext
                    ? 'bg-signal text-white hover:bg-signal-deep shadow-press'
                    : done
                      ? 'bg-shell text-ink hover:bg-well'
                      : 'bg-white/10 text-ink-inv hover:bg-white/20'
                }`}
              >
                {done ? (
                  <Glyph name="check" size={15} className="text-ok" strokeWidth={2.5} />
                ) : (
                  <Bracket
                    current={step.num}
                    total={4}
                    className={isNext ? 'text-white/85' : 'text-ink-3'}
                  />
                )}
                <span>{step.label}</span>
              </button>
            );
          })
        )}
      </div>

      <label className="flex items-center gap-2 text-caption text-ink-3">
        <span>签发人</span>
        <input
          type="text"
          value={signerName}
          maxLength={LIMITS.signer}
          onChange={(e) => setSignerName(e.target.value)}
          className="w-36 h-9 rounded-full bg-white/10 border border-white/15 px-3.5 text-caption font-bold text-ink-inv placeholder:text-ink-3 focus:outline-none focus:border-signal"
        />
      </label>
    </section>
  );
}

export function StatusStack() {
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const setModalOpen = useSettingsStore((s) => s.setModalOpen);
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
    !busy &&
    ((hasAudit && !snapshot.auditCurrent) || (hasSim && snapshot.simulationComplete && !snapshot.simulationCurrent));
  const isKeyError = Boolean(error && /LLM_API_KEY|密钥|401/.test(error));

  if (!busy && !stale && !error && !(mode === 'live' && elapsedMs !== null && snapshot.simulationComplete)) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      {busy && streaming && (
        <Callout tone="live">
          <span className="inline-flex items-center gap-2">
            <StatusDot tone="signal" live />
            <span>{streaming}</span>
          </span>
        </Callout>
      )}

      {stale && (
        <Callout tone="warn">
          初稿或事实清单已修改，已有审校/推演结果对应的是修改前版本，请重新执行后再存证（防止「审 A 稿、发 B 稿」）。
        </Callout>
      )}

      {!busy && mode === 'live' && elapsedMs !== null && snapshot.simulationComplete && (
        <div className="flex items-center justify-end gap-2 text-caption text-ink-2 tabular-nums">
          <MonoLabel>ELAPSED</MonoLabel>
          <span>本次 3 轮推演耗时 {(elapsedMs / 1000).toFixed(1)} 秒（PRD 目标 12–15 秒）</span>
        </div>
      )}

      {error && (
        <Callout
          tone="danger"
          action={
            <div className="flex items-center gap-2 shrink-0">
              {isKeyError && (
                <Button size="sm" variant="ink" icon="key" onClick={() => setModalOpen(true)}>
                  立即装配密钥
                </Button>
              )}
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-caption font-bold underline shrink-0"
              >
                关闭
              </button>
            </div>
          }
        >
          {error}
        </Callout>
      )}
    </div>
  );
}

/** D15 二次入沙盘复测对比条 */
export function RetestBanner() {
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
    <section className="rounded-panel bg-signal text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-0.5">
        <span className="font-mono text-micro uppercase text-white/80 block">REAL RE-TEST RESULT</span>
        <p className="text-h3 text-white">二次入沙盘复测 · 真实推演对比</p>
        <p className="text-caption text-white/85">同一批 6 类模拟网民人设、同等推演条件下的终局爆雷率对比</p>
      </div>
      <div className="flex items-center gap-3 bg-ink text-ink-inv rounded-card px-5 py-3 tabular-nums">
        <span className="font-mono text-caption text-ink-3">V{version - 1}</span>
        <span className="flex items-baseline text-danger">
          <span className="font-pixel text-h2 font-bold">{prev}</span>
          <span className="font-sans text-body font-black ml-0.5">%</span>
        </span>
        <Glyph name="arrow-right" size={20} className="text-signal-2" />
        <span className="font-mono text-caption text-ink-3">V{version}</span>
        <span className={`flex items-baseline ${delta > 0 ? 'text-ok' : 'text-signal-2'}`}>
          <span className="font-pixel text-h2 font-bold">{current}</span>
          <span className="font-sans text-body font-black ml-0.5">%</span>
        </span>
        {delta !== 0 && (
          <span className="font-mono text-caption font-bold text-ok">
            {delta > 0 ? `-${delta}` : `+${-delta}`}pt
          </span>
        )}
      </div>
    </section>
  );
}
