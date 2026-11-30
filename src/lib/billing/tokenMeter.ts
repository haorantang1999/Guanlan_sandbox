// 危机公关舆论攻防推演沙盘 — 词元电表计费（前后端同构，无 Node 依赖）
// 依据：PRD §1.5「18,420 词元 ≈ ¥0.36 算力 + ¥0.60 语料分润」
//   → 算力 ¥0.02 / 千词元；语料分润按「调用条数」计价 ¥0.15 / 条（4 条 = ¥0.60）
// 修复：旧实现把语料分润算成「算力成本 × 15%」，与语料命中条数无关，也与 PRD 示例相差 10 倍。

import type { TokenBill, TokenUsageTracker } from '@/types/sandbox';

export const PRICING = {
  /** 每千词元算力单价（元） */
  computePer1k: 0.02,
  /** 每条主流价值语料调用分润（元） */
  corpusRoyaltyPerHit: 0.15,
} as const;

const STAGE_LABEL: Record<keyof TokenUsageTracker, string> = {
  audit: '一审·左脑合规审校',
  simulate: '二审·右脑 6 类模拟网民三轮推演',
  rewrite: '三审·公关定调重写与复测',
};

const round4 = (n: number) => Number(n.toFixed(4));

export function computeCost(tokens: number, pricing = PRICING): number {
  return round4((Math.max(0, tokens) / 1000) * pricing.computePer1k);
}

export function corpusRoyalty(hits: number, pricing = PRICING): number {
  return round4(Math.max(0, Math.round(hits)) * pricing.corpusRoyaltyPerHit);
}

/** 实时估算（顶栏电表在正式出账前跳动用） */
export function estimateLiveCost(usage: TokenUsageTracker, corpusHits: number, pricing = PRICING): number {
  const tokens = usage.audit + usage.simulate + usage.rewrite;
  return round4(computeCost(tokens, pricing) + corpusRoyalty(corpusHits, pricing));
}

export interface TokenBillInput {
  stageUsage: Partial<TokenUsageTracker>;
  corpusHits: number;
  meterSource?: TokenBill['meterSource'];
  pricing?: typeof PRICING;
}

/** 词元电表账单（Step4 输出） */
export function calcTokenBill(input: TokenBillInput): TokenBill {
  const pricing = input.pricing ?? PRICING;
  const usage: TokenUsageTracker = {
    audit: Math.max(0, Math.round(input.stageUsage.audit ?? 0)),
    simulate: Math.max(0, Math.round(input.stageUsage.simulate ?? 0)),
    rewrite: Math.max(0, Math.round(input.stageUsage.rewrite ?? 0)),
  };
  const tokens = usage.audit + usage.simulate + usage.rewrite;
  const breakdown: TokenBill['breakdown'] = (Object.keys(STAGE_LABEL) as (keyof TokenUsageTracker)[])
    .filter((k) => usage[k] > 0)
    .map((k) => ({ item: STAGE_LABEL[k], tokens: usage[k], cost: computeCost(usage[k], pricing) }));

  const compute = round4(breakdown.reduce((s, b) => s + b.cost, 0));
  const royalty = corpusRoyalty(input.corpusHits, pricing);
  breakdown.push({ item: '主流价值语料调用分润', tokens: Math.max(0, Math.round(input.corpusHits)), cost: royalty });

  return {
    tokens,
    computeCost: compute,
    corpusRoyalty: royalty,
    total: round4(compute + royalty),
    breakdown,
    ...(input.meterSource ? { meterSource: input.meterSource } : {}),
  };
}
