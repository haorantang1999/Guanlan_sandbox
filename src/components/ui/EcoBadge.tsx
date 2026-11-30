// 人民数据生态标识：人民词元工厂（平台支持）/ 人民链（可信存证）/ 大赛
// 说明：不使用任何官方 Logo 图形（避免商标误用），以文字徽记 + 像素印章表达从属关系；
//       「人民链」相关处一律附带「架构级模拟」说明（诚信约束，见 PRD §5.5-5）。

import type { ReactNode } from 'react';

export type EcoKind = 'factory' | 'chain' | 'race';

export const ECO: Record<EcoKind, { name: string; role: string; en: string; url?: string; note?: string }> = {
  factory: {
    name: '人民词元工厂',
    role: '平台支持',
    en: 'PEOPLE TOKEN FACTORY',
    note: '作品提交与词元计量平台',
  },
  chain: {
    name: '人民链',
    role: '可信存证',
    en: 'PEOPLE CHAIN',
    note: '按人民链可信存证标准接口架构级模拟 · 预留 OpenAPI',
  },
  race: {
    name: '第二届全国人工智能应用创新大赛',
    role: '人民数据 OPC 创业专项赛',
    en: 'AI-RACE.COM.CN',
    url: 'https://www.ai-race.com.cn/#/',
  },
};

/** 像素印章：2×2 方块中一格为橙色，象征「人民」生态中的一枚可信组件 */
export function EcoSeal({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 4 4" className={`pixelated shrink-0 ${className}`} aria-hidden>
      <rect x="0" y="0" width="4" height="4" fill="#0D0D0D" />
      <rect x="2" y="0.6" width="1.4" height="1.4" fill="#FF5A1F" />
      <rect x="0.6" y="2" width="1.4" height="1.4" fill="#FAFAF8" />
    </svg>
  );
}

/** 生态徽记（行内） */
export function EcoBadge({ kind, compact = false, className = '' }: { kind: EcoKind; compact?: boolean; className?: string }) {
  const e = ECO[kind];
  const body: ReactNode = (
    <>
      <EcoSeal size={compact ? 14 : 18} />
      <span className="font-bold text-ink">{e.name}</span>
      {!compact && <span className="text-ink-3">·</span>}
      {!compact && <span className="text-ink-2">{e.role}</span>}
    </>
  );
  const cls = `inline-flex items-center gap-2 rounded-full border border-line bg-shell px-3 ${compact ? 'h-7 text-caption' : 'h-9 text-caption'} ${className}`;
  return e.url ? (
    <a href={e.url} target="_blank" rel="noreferrer" className={`${cls} hover:border-ink transition-colors`}>
      {body}
    </a>
  ) : (
    <span className={cls} title={e.note}>
      {body}
    </span>
  );
}

/** 「架构级模拟」诚信标记：虚线胶囊 = 模拟/预留（全站统一语义） */
export function SimulatedMark({ children = '架构级模拟 · 非真实上链' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full border border-dashed border-ink-2 text-caption text-ink-2 whitespace-nowrap">
      {children}
    </span>
  );
}
