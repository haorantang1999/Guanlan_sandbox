'use client';

// D1 顶部胶囊导航（TopNav）—— 顶栏多视图切换（告别长页面下滑）+ 运行模式 + 词元电表 + 密钥设置入口

import { useShallow } from 'zustand/react/shallow';
import { BRAND_MARK, Glyph, PixelMark, Segmented, StatusDot } from '@/components/ui';
import { estimateLiveCost } from '@/lib/billing/tokenMeter';
import { selectCorpusRefs, useSandboxStore } from '@/store/useSandboxStore';
import { useSettingsStore } from '@/store/useSettingsStore';

export type CockpitTab = 'overview' | 'workbench' | 'simulation' | 'rewrite' | 'attest';

export interface TopNavProps {
  activeTab: CockpitTab;
  onSelectTab: (tab: CockpitTab) => void;
}

export default function TopNav({ activeTab, onSelectTab }: TopNavProps) {
  const { mode, setMode, busy, tokenUsage, bill, corpusHits, hasAudit, commentCount, hasRewrite, hasReceipt } =
    useSandboxStore(
      useShallow((s) => ({
        mode: s.mode,
        setMode: s.setMode,
        busy: s.busy,
        tokenUsage: s.tokenUsage,
        bill: s.bill,
        corpusHits: selectCorpusRefs(s).length,
        hasAudit: Boolean(s.audit),
        commentCount: s.comments.length,
        hasRewrite: Boolean(s.rewrite),
        hasReceipt: Boolean(s.receipt),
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
  const liveTokens = bill?.tokens ?? tokenUsage.audit + tokenUsage.simulate + tokenUsage.rewrite;
  const liveCost = bill?.total ?? estimateLiveCost(tokenUsage, corpusHits);

  const tabs: { id: CockpitTab; label: string; badge?: string; done?: boolean }[] = [
    { id: 'overview', label: '概览' },
    { id: 'workbench', label: '推演工作台' },
    {
      id: 'simulation',
      label: '审校与推演',
      badge: commentCount > 0 ? String(commentCount) : hasAudit ? '一审' : undefined,
      done: commentCount > 0,
    },
    { id: 'rewrite', label: '定调重构', done: hasRewrite },
    { id: 'attest', label: '存证与词元', done: hasReceipt },
  ];

  return (
    <header className="sticky top-0 z-30 -mx-5 sm:-mx-8 px-5 sm:px-8 pt-1 pb-4 bg-shell/95 backdrop-blur-md border-b border-line space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* 左：品牌标识 + 顶栏 5 大功能区胶囊切换 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="inline-flex items-center gap-2.5 h-11 pl-1.5 pr-4 rounded-full bg-ink text-ink-inv hover:bg-[#262626] transition-colors mr-1"
            aria-label="返回观澜沙盘概览"
          >
            <span className="w-8 h-8 rounded-full bg-shell flex items-center justify-center">
              <PixelMark matrix={BRAND_MARK} cell={2.6} />
            </span>
            <span className="text-body font-black tracking-tight">观澜沙盘</span>
          </button>

          <nav className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="功能区切换">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectTab(t.id)}
                  className={`h-10 px-4 rounded-full text-caption font-bold inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-signal text-white shadow-press'
                      : 'bg-well text-ink hover:bg-[#d9d9d4]'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.badge && (
                    <span
                      className={`font-mono text-micro px-1.5 py-0.5 rounded-full leading-none tabular-nums ${
                        active ? 'bg-white/25 text-white' : 'bg-ink text-ink-inv'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                  {!t.badge && t.done && (
                    <span
                      className={`w-2 h-2 rounded-full ${active ? 'bg-white' : 'bg-ok'}`}
                      aria-label="已有结果"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 右：模式切换 + 词元电表（点击切存证与词元）+ 密钥设置按钮 */}
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            value={mode}
            onChange={setMode}
            disabled={busy}
            accent="ink"
            ariaLabel="推演模式切换"
            options={[
              { value: 'live', label: '实时推演' },
              { value: 'replay', label: '路演回放' },
            ]}
          />

          <button
            type="button"
            onClick={() => onSelectTab('attest')}
            className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full bg-ink text-ink-inv text-caption font-bold tabular-nums hover:bg-[#262626] transition-colors"
            title="点击查看词元电表账单与人民链存证"
          >
            <StatusDot tone={busy ? 'signal' : 'ok'} live={busy} />
            <span className="text-ink-3 hidden sm:inline">词元</span>
            <span className="inline-flex items-baseline text-signal-2">
              <span className="font-sans text-caption font-black mr-0.5">¥</span>
              <span className="font-pixel text-body font-bold">{liveCost.toFixed(4)}</span>
            </span>
            <span className="hidden xl:inline font-mono text-caption text-ink-3">
              {liveTokens.toLocaleString()} tok
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full text-caption font-bold transition-colors border ${
              keyReady
                ? 'bg-shell border-line text-ink hover:border-ink'
                : 'bg-warn-soft border-warn/40 text-warn hover:bg-warn hover:text-white'
            }`}
            title="装配模型 API Key、Base URL 与测试连通性"
          >
            <Glyph name="key" size={15} />
            <span>{keyReady ? '密钥已装配' : '装配密钥'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
