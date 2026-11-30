'use client';

// D2 首屏（Hero）+ D3 生态关系条（EcoStrip）
// 图层严格分离：z-0 斜向橙色光束与英文水印 → z-10 透明 PNG 3D 推演机与文字内容，杜绝光束遮挡图片

import {
  Bracket,
  Button,
  ECO,
  EcoBadge,
  Glyph,
  MonoLabel,
  Panel,
  PIXEL_STAIRS,
  PixelMark,
  PixelText,
  SimulatedMark,
} from '@/components/ui';
import { runReplay } from '@/lib/client/workflow';
import { useSandboxStore } from '@/store/useSandboxStore';

export function Hero() {
  const busy = useSandboxStore((s) => s.busy);
  const setMode = useSandboxStore((s) => s.setMode);

  const handleStartReplay = () => {
    setMode('replay');
    const el = document.getElementById('results') ?? document.getElementById('workbench');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void runReplay();
  };

  return (
    <Panel tone="stage" as="section" className="relative overflow-hidden p-6 sm:p-10 space-y-8">
      {/* z-0 背景层：斜向橙色光束 + 像素英文水印 */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-beam opacity-80" aria-hidden />
      <div
        className="pointer-events-none absolute -bottom-3 right-6 z-0 font-pixel text-[80px] sm:text-[128px] leading-none font-bold text-shell/75 select-none tracking-wider"
        aria-hidden
      >
        GUANLAN
      </div>

      {/* z-10 前景主视觉：md 起两栏排布，避免中等视口拉长 */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        {/* 左栏：像素巨字 + 主标题 + CTA（7 栏） */}
        <div className="md:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Bracket current={1} total={4} />
            <MonoLabel>TOKEN INDUSTRIAL · OPC AGENT</MonoLabel>
          </div>

          <div className="space-y-3">
            <div className="flex items-end gap-3">
              <PixelText text="观澜" cell={5} grid={14} color="#0D0D0D" />
              <PixelMark matrix={PIXEL_STAIRS} cell={5} className="mb-1.5" />
            </div>
            <h1 className="text-[42px] leading-[48px] sm:text-display text-ink">
              发声之前，
              <br />
              先过沙盘。
            </h1>
            <p className="text-body-lg text-ink-2 max-w-xl">
              把危机公关从「事后舆情监测」前移到「事前攻防推演」：左脑合规审校、6 类模拟网民 3 轮质询、定调重构重写、人民链三审三校存证。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a href="#workbench">
              <Button variant="signal" size="lg" iconRight="arrow-right">
                进入推演工作台
              </Button>
            </a>
            <Button variant="ink" size="lg" icon="play" disabled={busy} onClick={handleStartReplay}>
              一键路演回放
            </Button>
          </div>
        </div>

        {/* 右栏：透明底 3D 推演机（z-10 位于光束之上，清晰锐利无遮挡）（5 栏） */}
        <div className="md:col-span-5 flex flex-col items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/visuals/hero-terminal.png"
            alt="观澜舆情推演机三维概念图：复古橙色硬件终端，屏幕呈现多视角舆论网络"
            className="w-full max-w-[400px] h-auto object-contain select-none drop-shadow-[0_24px_30px_rgba(13,13,13,0.16)]"
          />
          <div className="flex items-center gap-2 text-caption font-medium text-ink bg-shell/85 backdrop-blur-sm border border-line rounded-full px-3.5 py-1 mt-1">
            <MonoLabel className="text-ink-2">SANDBOX TERMINAL</MonoLabel>
            <span className="text-ink-3">·</span>
            <span>事前压力测试沙盘（非舆情预测）</span>
          </div>
        </div>
      </div>

      {/* z-10 底部横向数据指标条：纯数字用像素字，符号用粗体无衬线/图标，杜绝缺字畸形 */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-line/80">
        <div className="rounded-card bg-shell/90 backdrop-blur-sm border border-line p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-ink tabular-nums">
            <Glyph name="arrow-down" size={24} strokeWidth={2.5} className="text-ok shrink-0" />
            <span className="font-pixel text-h2 font-bold text-danger">86</span>
            <Glyph name="arrow-right" size={18} strokeWidth={2.5} className="text-ink-3 shrink-0" />
            <span className="font-pixel text-h2 font-bold text-ok">12</span>
            <span className="font-sans text-h3 font-black text-ok">%</span>
          </div>
          <MonoLabel className="block">BLAST RATE REVERSAL</MonoLabel>
          <p className="text-caption text-ink-2">定调重构引擎按主流价值语料重写 V2 稿后，典型场景爆雷率显著回落</p>
        </div>

        <div className="rounded-card bg-shell/90 backdrop-blur-sm border border-line p-4 space-y-1.5">
          <div className="flex items-baseline gap-1.5 text-signal tabular-nums">
            <span className="font-pixel text-h2 font-bold">6</span>
            <span className="font-sans text-h3 font-black text-ink">×</span>
            <span className="font-pixel text-h2 font-bold">3</span>
            <span className="text-caption font-bold text-ink-2 ml-1">流水线并发</span>
          </div>
          <MonoLabel className="block">AGENTS × ROUNDS</MonoLabel>
          <p className="text-caption text-ink-2">6 类本土化模拟网民 × 1h/6h/24h 三轮推演（目标 12–15 秒播完）</p>
        </div>

        <div className="rounded-card bg-shell/90 backdrop-blur-sm border border-line p-4 flex flex-col justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <EcoBadge kind="factory" compact />
            <EcoBadge kind="chain" compact />
          </div>
          <p className="text-caption text-ink-2">
            人民词元工厂平台支持 · 人民链三审三校可信存证（架构级模拟）
          </p>
        </div>
      </div>
    </Panel>
  );
}

/** D3 生态关系条：人民词元工厂 / 人民链 / 大赛 三方从属关系 */
export function EcoStrip() {
  return (
    <section aria-label="人民数据生态合作与大赛背景" className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="rounded-card bg-stage px-5 py-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <EcoBadge kind="factory" />
          <MonoLabel>PLATFORM</MonoLabel>
        </div>
        <p className="text-body text-ink-2">
          以 <strong className="text-ink">OPC 一人公司</strong> 形态运行于人民词元工厂：接入查证验证、人民信源底座与词元电表分润计量。
        </p>
      </div>

      <div className="rounded-card bg-stage px-5 py-4 flex flex-col justify-between gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <EcoBadge kind="chain" />
          <SimulatedMark>架构级模拟</SimulatedMark>
        </div>
        <p className="text-body text-ink-2">
          按 <strong className="text-ink">人民链</strong> 三审三校可信存证标准构建 Merkle 哈希树与 ECDSA 签发验签，预留 OpenAPI 接口。
        </p>
      </div>

      <a
        href={ECO.race.url}
        target="_blank"
        rel="noreferrer"
        className="group rounded-card bg-ink text-ink-inv px-5 py-4 flex flex-col justify-between gap-2 hover:bg-[#1f1f1f] transition-colors"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-pixel text-caption font-bold text-signal-2">AI-RACE.COM.CN</span>
          <Glyph
            name="arrow-up-right"
            size={18}
            className="text-signal-2 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
          />
        </div>
        <div className="space-y-0.5">
          <p className="text-body font-bold text-ink-inv">{ECO.race.name}</p>
          <p className="text-caption text-ink-3">
            {ECO.race.role} · 社会治理与企业服务（企业声誉风险与公众沟通）
          </p>
        </div>
      </a>
    </section>
  );
}
