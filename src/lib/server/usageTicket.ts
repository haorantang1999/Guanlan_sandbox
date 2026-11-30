// 词元电表计量票据：服务端对每阶段真实 LLM 用量签发 HMAC 票据，存证结算时复核。
// 解决旧实现「词元数由前端自报 → 账单可被任意篡改」的问题，使「词元电表」具备可信计量属性。
// 密钥：METER_SECRET（建议生产配置）；未配置时进程内随机生成（重启后旧票据失效，属预期行为）。

import crypto from 'crypto';
import type { TokenUsageTracker, UsageStage, UsageTicket } from '@/types/sandbox';

const SECRET_SLOT = '__guanlanMeterSecret__';
/** 票据有效期：24h */
const TICKET_TTL_MS = 24 * 60 * 60 * 1000;

function secret(): string {
  const g = globalThis as unknown as Record<string, string | undefined>;
  if (!g[SECRET_SLOT]) {
    g[SECRET_SLOT] = process.env.METER_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
  }
  return g[SECRET_SLOT] as string;
}

function macOf(t: Omit<UsageTicket, 'mac'>): string {
  return crypto
    .createHmac('sha256', secret())
    .update(`${t.stage}|${t.tokens}|${t.issuedAt}|${t.nonce}`)
    .digest('hex');
}

export function issueUsageTicket(stage: UsageStage, tokens: number, now = new Date()): UsageTicket {
  const body = {
    stage,
    tokens: Math.max(0, Math.round(tokens)),
    issuedAt: now.toISOString(),
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  return { ...body, mac: macOf(body) };
}

export function verifyUsageTicket(t: UsageTicket, now = new Date()): boolean {
  const expected = macOf(t);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(t.mac, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  const age = now.getTime() - new Date(t.issuedAt).getTime();
  return Number.isFinite(age) && age >= 0 && age <= TICKET_TTL_MS;
}

/**
 * 汇总票据为分阶段用量：同一 nonce 只计一次；同一阶段多张票据取最后签发的一张（重跑覆盖）。
 * 返回 null 表示没有任何有效票据。
 */
export function sumVerifiedTickets(
  tickets: UsageTicket[],
  now = new Date(),
): { usage: TokenUsageTracker; rejected: number } | null {
  const latest = new Map<UsageStage, UsageTicket>();
  const seen = new Set<string>();
  let rejected = 0;
  for (const t of tickets) {
    if (seen.has(t.nonce) || !verifyUsageTicket(t, now)) {
      rejected++;
      continue;
    }
    seen.add(t.nonce);
    const prev = latest.get(t.stage);
    if (!prev || prev.issuedAt <= t.issuedAt) latest.set(t.stage, t);
  }
  if (latest.size === 0) return null;
  return {
    usage: {
      audit: latest.get('audit')?.tokens ?? 0,
      simulate: latest.get('simulate')?.tokens ?? 0,
      rewrite: latest.get('rewrite')?.tokens ?? 0,
    },
    rejected,
  };
}
