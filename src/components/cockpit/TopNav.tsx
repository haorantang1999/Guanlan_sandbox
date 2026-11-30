'use client';

// D1 顶部胶囊导航（TopNav）—— 复刻参考图顶栏：圆形像素标 + 锚点胶囊 + 虚线生态胶囊 + 模式切换 + 黑色词元电表 + # 大赛外链

import Link from 'next/link';
import { useShallow } from 'zustand/react/shallow';
import {
  BRAND_MARK,
  ECO,
  EcoSeal,
  Glyph,
  PixelMark,
  Segmented,
  StatusDot,
} from '@/components/ui';
import { estimateLiveCost } from '@/lib/billing/tokenMeter';
import { selectCorpusRefs, useSandboxStore } from '@/store/useSandboxStore';

export default function TopNav() {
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

  const liveTokens = bill?.tokens ?? tokenUsage.audit + tokenUsage.simulate + tokenUsage.rewrite;
  const liveCost = bill?.total ?? estimateLiveCost(tokenUsage, corpusHits);

  return (
    <header className="flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-line">
      {/* 左：品牌圆标 + 锚点胶囊 */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 h-11 pl-1.5 pr-4 rounded-full bg-ink text-ink-inv hover:bg-[#262626] transition-colors"
          aria-label="观澜沙盘首页"
        >
          <span className="w-8 h-8 rounded-full bg-shell flex items-center justify-center">
            <PixelMark matrix={BRAND_MARK} cell={2.6} />
          </span>
          <span className="text-body font-black tracking-tight">观澜沙盘</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1.5" aria-label="页面导航">
          {[
            { href: '#workbench', label: '工作台' },
            { href: '#results', label: '推演结果' },
            { href: '#trust', label: '可信基座' },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="h-10 px-4 rounded-full bg-well text-ink text-caption font-bold inline-flex items-center hover:bg-[#d9d9d4] transition-colors"
            >
              {item.label}
            </a>
          ))}
          <Link
            href="/design"
            className="h-10 px-4 rounded-full bg-well text-ink text-caption font-bold inline-flex items-center hover:bg-signal hover:text-white transition-colors"
          >
            组件图录
          </Link>
        </nav>

        {/* 虚线生态胶囊（参考图 "DISCOVER ALL OUR PRODUCTS" 虚线胶囊） */}
        <a
          href="#trust"
          className="hidden xl:inline-flex items-center gap-2 h-10 px-4 rounded-full border-[1.5px] border-dashed border-ink text-caption font-bold text-ink hover:bg-well transition-colors"
          title="查看观澜沙盘与人民词元工厂、人民链的对应关系"
        >
          <EcoSeal size={15} />
          <span>人民词元工厂 × 人民链</span>
        </a>
      </div>

      {/* 右：运行模式切换 + 黑色词元电表 + # 大赛外链 */}
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={mode}
          onChange={setMode}
          disabled={busy}
          accent="signal"
          ariaLabel="推演模式切换"
          options={[
            { value: 'live', label: '实时推演' },
            { value: 'replay', label: '路演回放' },
          ]}
        />

        <a
          href="#results"
          className="inline-flex items-center gap-2.5 h-10 px-4 rounded-full bg-ink text-ink-inv text-caption font-bold tabular-nums hover:bg-[#262626] transition-colors"
          title="人民词元工厂 · 实时词元电表"
        >
          <StatusDot tone={busy ? 'signal' : 'ok'} live={busy} />
          <span className="text-ink-3">词元电表</span>
          <span className="inline-flex items-baseline text-signal-2">
            <span className="font-sans text-caption font-black mr-0.5">¥</span>
            <span className="font-pixel text-body font-bold">{liveCost.toFixed(4)}</span>
          </span>
          <span className="hidden sm:inline font-mono text-caption text-ink-3">
            {liveTokens.toLocaleString()} tok
          </span>
        </a>

        <a
          href={ECO.race.url}
          target="_blank"
          rel="noreferrer"
          aria-label="访问第二届全国人工智能应用创新大赛官网"
          title="访问大赛官网：ai-race.com.cn"
          className="w-10 h-10 rounded-full bg-well text-ink inline-flex items-center justify-center hover:bg-ink hover:text-ink-inv transition-colors"
        >
          <Glyph name="hash" size={18} />
        </a>
      </div>
    </header>
  );
}
