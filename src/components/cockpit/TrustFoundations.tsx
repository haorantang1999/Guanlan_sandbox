'use client';

// D16 可信基座（TrustFoundations）+ D17 页脚（SiteFooter）
// 重点呈现：观澜沙盘四步闭环 ↔ 人民词元工厂四大可信基座 + 人民链三审三校存证

import Link from 'next/link';
import {
  BRAND_MARK,
  Button,
  Divider,
  ECO,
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
    step: '对应 ① 左脑审校',
    detail: '双引擎比对已核实事实清单与雷区措辞词典，阻断数据幻觉、过度承诺与内部脱敏事实泄露。',
  },
  {
    num: '02',
    base: '人民信源底座',
    en: 'MAINSTREAM CORPUS RAG',
    step: '对应 ③ 公关定调重写',
    detail: '检索脱敏整理的主流价值语料与表述规范，按「真诚共情→坦诚事实→明确担责→长效整改」输出 V2 稿。',
  },
  {
    num: '03',
    base: '人民链可信存证',
    en: 'PEOPLE CHAIN ATTESTATION',
    step: '对应 ④ 三审三校存证',
    detail: '一审合规 + 二审压测 + 三审定稿内容绑定 Merkle 哈希树 + 平台密钥 ECDSA 签发，已预留人民链 OpenAPI。',
    simulated: true,
  },
  {
    num: '04',
    base: '词元电表',
    en: 'TOKEN METERING',
    step: '贯穿全链路计费',
    detail: '服务端签发 HMAC 计量票据复核词元消耗，按 ¥0.02/千词元算力 + ¥0.15/条语料分润透明出账。',
  },
];

export function TrustFoundations() {
  return (
    <Panel tone="stage" as="section" id="trust" className="space-y-6">
      <SectionHeader
        level={1}
        index="STEP 03"
        en="PEOPLE TOKEN FACTORY × PEOPLE CHAIN"
        title="对齐人民词元工厂四大可信基座"
        desc="1 个原创舆论推演引擎 + 4 项人民数据可信基座能力，形成 OPC 轻创业闭环"
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <EcoBadge kind="factory" />
            <EcoBadge kind="chain" />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* 左：3D 人民链三审区块渲染图 + 关系说明 */}
        <div className="lg:col-span-4 rounded-panel bg-shell border border-line p-6 flex flex-col items-center text-center space-y-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/visuals/chain-blocks.png"
            alt="人民链三审三校区块结构示意：白橙黑三色立方体由链环串联"
            className="w-56 h-56 object-contain select-none drop-shadow-[0_18px_24px_rgba(13,13,13,0.14)]"
          />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Tag tone="ink">一审 · 二审 · 三审</Tag>
              <SimulatedMark />
            </div>
            <p className="text-body text-ink-2">
              每一份拟发声声明都经过「查证 → 压测 → 定调 → 存证」，让 AI 决策全程可追溯。
            </p>
          </div>
          <a href={ECO.race.url} target="_blank" rel="noreferrer">
            <Button variant="dashed" size="sm" iconRight="arrow-up-right">
              查看大赛与专项赛官网
            </Button>
          </a>
        </div>

        {/* 右：四大基座映射卡 */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FOUNDATIONS.map((item) => (
            <article key={item.num} className="rounded-card bg-shell border border-line p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-h3 font-bold text-signal">{item.num}</span>
                <MonoLabel>{item.en}</MonoLabel>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-h3 text-ink">{item.base}</h3>
                <Tag tone="neutral">{item.step}</Tag>
                {item.simulated && <SimulatedMark>架构级模拟</SimulatedMark>}
              </div>
              <p className="text-body text-ink-2">{item.detail}</p>
            </article>
          ))}
        </div>
      </div>
    </Panel>
  );
}

export function SiteFooter() {
  return (
    <footer className="pt-8 space-y-6">
      <Divider />
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-full bg-ink flex items-center justify-center shrink-0">
            <PixelMark matrix={BRAND_MARK} cell={3} ink="#FAFAF8" accent="#FF5A1F" />
          </span>
          <div className="space-y-1">
            <p className="text-body font-bold text-ink">
              观澜沙盘 · 危机公关「舆论攻防」推演系统
            </p>
            <p className="text-caption text-ink-2">
              {ECO.race.name} · {ECO.race.role}参赛作品 · 主办：中国技术经济学会 · 承办：人工智能应用专委会 / 人民数据 · 平台支持：人民词元工厂
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/design">
            <Button variant="ghost" size="sm">
              查看设计落款与组件图录
            </Button>
          </Link>
          <a href={ECO.race.url} target="_blank" rel="noreferrer">
            <Button variant="ink" size="sm" iconRight="arrow-up-right">
              ai-race.com.cn
            </Button>
          </a>
        </div>
      </div>

      {/* 诚信声明 */}
      <div className="rounded-card bg-stage px-5 py-3.5 text-caption text-ink-2 flex flex-wrap items-center justify-between gap-2">
        <span>
          诚信声明：① 人民链存证当前为单机 crypto 架构级模拟，非真实上链，不具备司法存证效力；② 推演为 LLM 事前压力测试，非真实舆情监测或预测；③ 未复制任何 AGPL/GPL 开源代码。
        </span>
        <MonoLabel>DESIGN SPEC V1.0</MonoLabel>
      </div>
    </footer>
  );
}
