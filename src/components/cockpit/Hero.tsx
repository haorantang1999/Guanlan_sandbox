'use client';

// D2 概览首屏（Hero）—— 清晰立体「观澜」主标 + 透明 3D 推演机 + 词元工坊/可信存证链有机四阶流转图
// 彻底移除外部推广链接与广告横幅，改为「直接驱动软件功能区」的交互式总览大厅

import {
  Bracket,
  BrandWordmark,
  Button,
  EcoBadge,
  Glyph,
  MonoLabel,
  Panel,
  SimulatedMark,
} from '@/components/ui';
import { runReplay } from '@/lib/client/workflow';
import { useSandboxStore } from '@/store/useSandboxStore';
import { useSettingsStore } from '@/store/useSettingsStore';
import type { CockpitTab } from './TopNav';

export interface HeroProps {
  onNavigate: (tab: CockpitTab) => void;
}

const PIPELINE_STEPS: {
  num: string;
  title: string;
  capability: string;
  desc: string;
  tab: CockpitTab;
  simulated?: boolean;
}[] = [
  {
    num: '01',
    title: '左脑查证审校',
    capability: '词元工坊 · 查证验证',
    desc: '比对已核实事实清单与雷区词典，阻断数据幻觉与脱敏事实外泄。',
    tab: 'workbench',
  },
  {
    num: '02',
    title: '多视角舆论压测',
    capability: '原创 6×3 攻防引擎',
    desc: '6 类本土化模拟网民 3 轮并发质询，可注入突发黑天鹅变量。',
    tab: 'simulation',
  },
  {
    num: '03',
    title: '权威信源定调重构',
    capability: '词元工坊 · 权威信源',
    desc: '调用主流价值语料范式重写 V2 稿，支持采纳后二次入沙盘复测。',
    tab: 'rewrite',
  },
  {
    num: '04',
    title: '三审存证与词元资产',
    capability: '可信存证链 × 词元电表',
    desc: '三叶 Merkle 防篡改验签，按词元与语料分润出账，沉淀脱敏词元集。',
    tab: 'attest',
    simulated: true,
  },
];

export function Hero({ onNavigate }: HeroProps) {
  const busy = useSandboxStore((s) => s.busy);
  const setMode = useSandboxStore((s) => s.setMode);
  const setModalOpen = useSettingsStore((s) => s.setModalOpen);

  const handleStartReplay = () => {
    setMode('replay');
    onNavigate('simulation');
    void runReplay();
  };

  return (
    <div className="space-y-6">
      <Panel tone="stage" as="section" className="relative overflow-hidden p-6 sm:p-9 space-y-7">
        {/* z-0 背景层：斜向橙色光束 + 像素英文水印 */}
        <div className="pointer-events-none absolute inset-0 z-0 bg-beam opacity-80" aria-hidden />
        <div
          className="pointer-events-none absolute -bottom-3 right-6 z-0 font-pixel text-[80px] sm:text-[128px] leading-none font-bold text-shell/75 select-none tracking-wider"
          aria-hidden
        >
          GUANLAN
        </div>

        {/* z-10 前景主视觉 */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* 左栏：清晰的「观澜」压印立体主标 + 核心价值 + 操作 */}
          <div className="md:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Bracket current={1} total={4} />
              <MonoLabel>TOKEN INDUSTRIAL · CRISIS PR SANDBOX</MonoLabel>
            </div>

            <div className="space-y-3">
              <BrandWordmark text="观澜" code="GL-01" />
              <h1 className="text-[38px] leading-[44px] sm:text-[54px] sm:leading-[60px] font-black tracking-tight text-ink">
                发声之前，先过沙盘。
              </h1>
              <p className="text-body-lg text-ink-2 max-w-xl">
                将危机公关从「事后舆情监测」前移至「事前压力测试」：融合词元工坊的语料精炼与词元电表计量，及三审三校 Merkle 可信存证机制，让每一次公开发声先在数字沙盘零风险试错。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="signal" size="lg" iconRight="arrow-right" onClick={() => onNavigate('workbench')}>
                进入推演工作台
              </Button>
              <Button variant="ink" size="lg" icon="play" disabled={busy} onClick={handleStartReplay}>
                一键路演回放
              </Button>
              <Button variant="outline" size="md" icon="key" onClick={() => setModalOpen(true)}>
                装配模型密钥
              </Button>
            </div>
          </div>

          {/* 右栏：透明底 3D 推演机（z-10 清晰置于光束之上） */}
          <div className="md:col-span-5 flex flex-col items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/visuals/hero-terminal.png"
              alt="观澜舆情推演机三维概念图：复古橙色硬件终端，屏幕呈现多视角舆论网络"
              className="w-full max-w-[380px] h-auto object-contain select-none drop-shadow-[0_24px_30px_rgba(13,13,13,0.16)]"
            />
            <div className="flex items-center gap-2 text-caption font-medium text-ink bg-shell/90 backdrop-blur-sm border border-line rounded-full px-3.5 py-1 mt-1">
              <MonoLabel className="text-ink-2">SANDBOX TERMINAL</MonoLabel>
              <span className="text-ink-3">·</span>
              <span>事前压力测试沙盘（非舆情预测）</span>
            </div>
          </div>
        </div>

        {/* z-10 底部横向核心数据指标条 */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 pt-5 border-t border-line/80">
          <div className="rounded-card bg-shell/90 backdrop-blur-sm border border-line p-4 space-y-1">
            <div className="flex items-center gap-2 text-ink tabular-nums">
              <Glyph name="arrow-down" size={22} strokeWidth={2.5} className="text-ok shrink-0" />
              <span className="font-pixel text-h2 font-bold text-danger">86</span>
              <Glyph name="arrow-right" size={18} strokeWidth={2.5} className="text-ink-3 shrink-0" />
              <span className="font-pixel text-h2 font-bold text-ok">12</span>
              <span className="font-sans text-h3 font-black text-ok">%</span>
            </div>
            <MonoLabel className="block">BLAST RATE REVERSAL</MonoLabel>
            <p className="text-caption text-ink-2">经权威信源语料重构 V2 稿后，典型场景爆雷率显著回落</p>
          </div>

          <div className="rounded-card bg-shell/90 backdrop-blur-sm border border-line p-4 space-y-1">
            <div className="flex items-baseline gap-1.5 text-signal tabular-nums">
              <span className="font-pixel text-h2 font-bold">6</span>
              <span className="font-sans text-h3 font-black text-ink">×</span>
              <span className="font-pixel text-h2 font-bold">3</span>
              <span className="text-caption font-bold text-ink-2 ml-1">流水线并发</span>
            </div>
            <MonoLabel className="block">AGENTS × ROUNDS</MonoLabel>
            <p className="text-caption text-ink-2">6 类本土化模拟网民 × 1h/6h/24h 三轮推演（目标 12–15s）</p>
          </div>

          <div className="rounded-card bg-shell/90 backdrop-blur-sm border border-line p-4 flex flex-col justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <EcoBadge kind="factory" compact />
              <EcoBadge kind="chain" compact />
            </div>
            <p className="text-caption text-ink-2">
              全流程产出脱敏词元资产与三审 Merkle 存证回执，透明计量算力与语料分润
            </p>
          </div>
        </div>
      </Panel>

      {/* 四阶可信闭环直达卡（有机融入词元工坊与可信存证链机制，点击直接切换至对应功能区） */}
      <section aria-label="四阶可信推演闭环" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {PIPELINE_STEPS.map((st) => (
          <button
            key={st.num}
            type="button"
            onClick={() => onNavigate(st.tab)}
            className="group text-left rounded-panel bg-stage hover:bg-well border border-transparent hover:border-ink p-5 flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-h3 font-bold text-signal">{st.num}</span>
                <Glyph
                  name="arrow-up-right"
                  size={18}
                  className="text-ink-3 group-hover:text-ink group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                />
              </div>
              <div className="space-y-1">
                <span className="text-caption font-bold text-signal-deep block">{st.capability}</span>
                <h2 className="text-h3 text-ink">{st.title}</h2>
              </div>
              <p className="text-caption text-ink-2">{st.desc}</p>
            </div>
            {st.simulated && (
              <div>
                <SimulatedMark>架构级模拟</SimulatedMark>
              </div>
            )}
          </button>
        ))}
      </section>
    </div>
  );
}
