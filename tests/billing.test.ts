import { describe, expect, it } from 'vitest';
import { calcTokenBill, estimateLiveCost, PRICING } from '@/lib/billing/tokenMeter';
import { issueUsageTicket, sumVerifiedTickets, verifyUsageTicket } from '@/lib/server/usageTicket';
import { REPLAY_SNAPSHOTS } from '@data/stage_replay_snapshot';
import { snapshotStageUsage } from '@/lib/replay';

describe('词元电表', () => {
  it('与 PRD 示例一致：18,420 词元 ≈ ¥0.36 算力 + 4 条语料 ¥0.60 分润', () => {
    const bill = calcTokenBill({ stageUsage: { audit: 1680, simulate: 14600, rewrite: 2140 }, corpusHits: 4 });
    expect(bill.tokens).toBe(18420);
    expect(bill.computeCost).toBeCloseTo(0.3684, 4);
    expect(bill.corpusRoyalty).toBeCloseTo(0.6, 4);
    expect(bill.total).toBeCloseTo(0.9684, 4);
    expect(bill.breakdown.map((b) => b.item)).toHaveLength(4);
  });

  it('实时估算与正式账单口径一致', () => {
    const usage = { audit: 1000, simulate: 5000, rewrite: 2000 };
    expect(estimateLiveCost(usage, 3)).toBeCloseTo(calcTokenBill({ stageUsage: usage, corpusHits: 3 }).total, 4);
  });

  it('负数/小数输入被规范化', () => {
    const bill = calcTokenBill({ stageUsage: { audit: -5, simulate: 10.6 }, corpusHits: -1 });
    expect(bill.tokens).toBe(11);
    expect(bill.corpusRoyalty).toBe(0);
    expect(PRICING.corpusRoyaltyPerHit).toBe(0.15);
  });

  for (const [id, s] of Object.entries(REPLAY_SNAPSHOTS)) {
    it(`${id} 快照账单与计费口径一致`, () => {
      const corpusHits = s.bill.breakdown.find((b) => b.item.includes('语料'))?.tokens ?? 0;
      const expected = calcTokenBill({ stageUsage: snapshotStageUsage(s), corpusHits });
      expect(s.bill.total).toBeCloseTo(expected.total, 4);
      expect(s.bill.corpusRoyalty).toBeCloseTo(expected.corpusRoyalty, 4);
    });
  }
});

describe('计量票据（HMAC）', () => {
  it('合法票据可验证，篡改词元数即失效', () => {
    const t = issueUsageTicket('simulate', 12000);
    expect(verifyUsageTicket(t)).toBe(true);
    expect(verifyUsageTicket({ ...t, tokens: 1 })).toBe(false);
    expect(verifyUsageTicket({ ...t, mac: 'zz' })).toBe(false);
  });

  it('过期票据失效', () => {
    const t = issueUsageTicket('audit', 100, new Date('2020-01-01T00:00:00Z'));
    expect(verifyUsageTicket(t)).toBe(false);
  });

  it('汇总：同阶段取最后签发、重复 nonce 只计一次、无效票据计入 rejected', () => {
    const a1 = issueUsageTicket('audit', 100, new Date(Date.now() - 2000));
    const a2 = issueUsageTicket('audit', 300, new Date(Date.now() - 1000));
    const s = issueUsageTicket('simulate', 5000);
    const bad = { ...issueUsageTicket('rewrite', 10), tokens: 99999 };
    const res = sumVerifiedTickets([a1, a2, s, s, bad]);
    expect(res?.usage).toEqual({ audit: 300, simulate: 5000, rewrite: 0 });
    expect(res?.rejected).toBe(2);
  });

  it('无有效票据返回 null', () => {
    expect(sumVerifiedTickets([])).toBeNull();
  });
});
