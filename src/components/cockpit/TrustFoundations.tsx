'use client';

// D16 可信基座映射（TrustFoundations）+ D17 页脚（SiteFooter）
// 无外部广告超链接；聚焦说明「词元工坊（精炼词元资产 + 权威信源 + 词元电表）」与「可信存证链（三审存证与防篡改）」如何内嵌于产品

import Link from 'next/link';
import {
  BRAND_MARK,
  Button,
  Divider,
  EcoBadge,
  MonoLabel,
  Panel,
  PixelMark,
  SectionHeader,
  SimulatedMark,
  Tag,
} from '@/components/ui';

const FOUNDATIONS: {
  num: string;
  base: string;
  en: string;
  step: string;
  detail: string;
  simulated?: boolean;
}[] = [
  {
    num: '01',
    base: '查证验证',
    en: 'FACT VERIFICATION',
    step: '内嵌于 ① 左脑审校',
    detail: '比对已核实客观事实清单与雷区措辞词典，自动拦截数据幻觉、过度承诺与内部脱敏事实泄露。',
  },
  {
    num: '02',
    base: '权威信源底座',
    en: 'MAINSTREAM CORPUS RAG',
    step: '内嵌于 ③ 定调重构',
    detail: '检索主流价值语料与权威表述规范，按「真诚共情→坦诚事实→明确担责→长效整改」重构 V2 声明并标注溯源 ID。',
  },
  {
    num: '03',
    base: '可信存证链锚定',
    en: 'TRUST CHAIN ATTESTATION',
    step: '内嵌于 ④ 三审封存',
    detail: '对一审合规、二审压测、三审定稿原文规范化求哈希并构建 Merkle 树 + ECDSA 签发验真，预留外部存证链 OpenAPI 装配槽。',
    simulated: true,
  },
  {
    num: '04',
    base: '词元电表与资产沉淀',
    en: 'TOKEN WORKSHOP METERING',
    step: '贯穿全链路计费',
    detail: '服务端签发 HMAC 计量票据复核词元与语料分润（¥0.02/千词元 + ¥0.15/条语料），并一键沉淀脱敏词元资产 (.jsonl)。',
  },
];

export function TrustFoundations() {
  return (
    <Panel tone="stage" as="section" className="space-y-5">
      <SectionHeader
        level={2}
        index="ARCHITECTURE"
        en="TOKEN WORKSHOP × TRUST CHAIN"
        title="可信底座内生机制"
        desc="把「词元精炼加工、信源定调、透明分润计量」与「三审哈希存证、原文防篡改验真」直接融入四步推演流程"
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <EcoBadge kind="factory" compact />
            <EcoBadge kind="chain" compact />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-4 rounded-panel bg-shell border border-line p-5 flex flex-col items-center text-center space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/visuals/chain-blocks.png"
            alt="三审三校区块结构示意：白橙黑三色立方体由链环串联"
            className="w-44 h-44 object-contain select-none drop-shadow-[0_16px_22px_rgba(13,13,13,0.14)]"
          />
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <Tag tone="ink">一审 · 二审 · 三审</Tag>
            <SimulatedMark>架构级模拟</SimulatedMark>
          </div>
          <p className="text-caption text-ink-2">
            从输入原始素材到产出脱敏词元资产与可验真回执，全链路留痕可追溯。
          </p>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {FOUNDATIONS.map((item) => (
            <article key={item.num} className="rounded-card bg-shell border border-line p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-body font-bold text-signal">{item.num}</span>
                <MonoLabel>{item.en}</MonoLabel>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-h3 text-ink">{item.base}</h3>
                <Tag tone="neutral">{item.step}</Tag>
                {item.simulated && <SimulatedMark>架构级模拟</SimulatedMark>}
              </div>
              <p className="text-caption text-ink-2">{item.detail}</p>
            </article>
          ))}
        </div>
      </div>
    </Panel>
  );
}

export function SiteFooter() {
  return (
    <footer className="pt-4 space-y-4">
      <Divider />
      <div className="flex flex-wrap items-center justify-between gap-4 text-caption text-ink-2">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-full bg-ink flex items-center justify-center shrink-0">
            <PixelMark matrix={BRAND_MARK} cell={2.4} ink="#FAFAF8" accent="#FF5A1F" />
          </span>
          <span>
            <strong className="text-ink">观澜沙盘</strong> · 危机公关事前压力测试工作台 · 诚信声明：可信存证当前为单机 crypto 架构级模拟（非真实上链）；推演为事前压力测试（非舆情预测）。
          </span>
        </div>
        <Link href="/design">
          <Button variant="ghost" size="sm">
            组件图录
          </Button>
        </Link>
      </div>
    </footer>
  );
}
