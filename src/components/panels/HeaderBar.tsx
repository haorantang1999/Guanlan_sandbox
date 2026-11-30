'use client';

// 顶栏：品牌标识 + 运行模式切换 + 实时词元电表

import { useShallow } from 'zustand/react/shallow';
import { selectCorpusRefs, useSandboxStore } from '@/store/useSandboxStore';
import { estimateLiveCost } from '@/lib/billing/tokenMeter';

const METER_SOURCE_LABEL = {
  signed_ticket: '服务端签名计量',
  client_reported: '客户端自报',
  replay_snapshot: '路演快照计量',
} as const;

export default function HeaderBar() {
  const { mode, setMode, busy, tokenUsage, bill, corpusHits } = useSandboxStore(
    useShallow((s) => ({
      mode: s.mode,
      setMode: s.setMode,
      busy: s.busy,
      tokenUsage: s.tokenUsage,
      bill: s.bill,
      corpusHits: selectCorpusRefs(s).length,
    })),
  );
  const isReplay = mode === 'replay';
  const liveTokens = bill?.tokens ?? tokenUsage.audit + tokenUsage.simulate + tokenUsage.rewrite;
  const liveCost = bill?.total ?? estimateLiveCost(tokenUsage, corpusHits);

  return (
    <header className="rounded-2xl border border-slate-800/90 bg-slate-950/85 backdrop-blur px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-rose-600 flex items-center justify-center font-black text-white text-lg shadow-lg shadow-blue-950/50">
          澜
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-50">观澜沙盘 · 危机公关「红蓝对抗」推演系统</h1>
            <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
              OPC 决策工作台
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            发声前先让 6 类本土化网民「压测一遍」 · 事前推演舆情（非舆情预测） · 三审三校可信存证
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs" role="tablist">
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode('live')}
            className={`px-3 py-1.5 rounded-md transition disabled:cursor-not-allowed ${
              !isReplay ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            实时 LLM 推演
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode('replay')}
            className={`px-3 py-1.5 rounded-md transition disabled:cursor-not-allowed ${
              isReplay ? 'bg-violet-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            路演回放（零卡顿）
          </button>
        </div>

        <div
          className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs flex items-center gap-2 tabular-nums"
          title={bill?.meterSource ? `计量来源：${METER_SOURCE_LABEL[bill.meterSource]}` : '实时估算（存证时由服务端结算）'}
        >
          <span className={`w-2 h-2 rounded-full ${busy ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-400'}`} />
          <span className="text-slate-400">词元电表</span>
          <span className="font-bold text-emerald-400">¥{liveCost.toFixed(4)}</span>
          <span className="text-slate-500 text-[11px]">({liveTokens.toLocaleString()} tok)</span>
          {bill?.meterSource && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
              {METER_SOURCE_LABEL[bill.meterSource]}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
