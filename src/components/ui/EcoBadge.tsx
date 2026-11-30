// 人民词元工厂 & 人民链 —— 内生能力标识（无外链广告，仅作为产品内部能力机制的视觉印记）
// 说明：
//   · 人民词元工厂 = 把原始公关素材精炼加工为可复用高质量词元资产，并按词元/语料调用实时计量分润；
//   · 人民链 = 权威可信区块链基础设施，提供三审三校 Merkle 哈希树、ECDSA 签发与防篡改验签；
//   · 人民链字样旁一律附带「架构级模拟」虚线标记（诚信约束）。

import type { ReactNode } from 'react';

export type EcoKind = 'factory' | 'chain';

export const ECO: Record<EcoKind, { name: string; role: string; en: string; note: string }> = {
  factory: {
    name: '人民词元工厂',
    role: '词元精炼与计量',
    en: 'TOKEN FACTORY PIPELINE',
    note: '将原始事实与声明精炼为高质量合规语料资产，并按词元/语料分润透明计量',
  },
  chain: {
    name: '人民链',
    role: '三审可信存证',
    en: 'PEOPLE CHAIN ATTESTATION',
    note: '按人民链可信存证标准构建三叶 Merkle 树与 ECDSA 签发验签（单机架构级模拟，预留 OpenAPI）',
  },
};

/** 像素印章：2×2 方块中一格为橙色，象征可信底座中的一枚组件 */
export function EcoSeal({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 4 4" className={`pixelated shrink-0 ${className}`} aria-hidden>
      <rect x="0" y="0" width="4" height="4" fill="#0D0D0D" />
      <rect x="2" y="0.6" width="1.4" height="1.4" fill="#FF5A1F" />
      <rect x="0.6" y="2" width="1.4" height="1.4" fill="#FAFAF8" />
    </svg>
  );
}

/** 内生能力徽记（纯静态标识，不作为外部广告超链接） */
export function EcoBadge({ kind, compact = false, className = '' }: { kind: EcoKind; compact?: boolean; className?: string }) {
  const e = ECO[kind];
  return (
    <span
      title={e.note}
      className={`inline-flex items-center gap-2 rounded-full border border-line bg-shell px-3 ${
        compact ? 'h-7 text-caption' : 'h-9 text-caption'
      } ${className}`}
    >
      <EcoSeal size={compact ? 14 : 18} />
      <span className="font-bold text-ink">{e.name}</span>
      {!compact && <span className="text-ink-3">·</span>}
      {!compact && <span className="text-ink-2">{e.role}</span>}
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
