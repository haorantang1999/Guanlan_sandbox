// Step4 存证计费服务：三叶 Merkle 内容绑定回执 + 可信词元电表结算

import { generateAttestation } from '../blockchain/peopleChainMock';
import { calcTokenBill } from '../billing/tokenMeter';
import { getCorpusByIds } from '../rag/matcher';
import { sumVerifiedTickets } from '../server/usageTicket';
import type { AttestRequest } from '../contracts/api';
import type { AttestationPayload, AttestationReceipt, TokenBill } from '@/types/sandbox';

export interface AttestOutput {
  receipt: AttestationReceipt;
  bill: TokenBill;
  meter: { source: NonNullable<TokenBill['meterSource']>; rejectedTickets: number };
}

export function runAttest(req: AttestRequest, now = new Date()): AttestOutput {
  const payload = req.payload as AttestationPayload;
  const receipt = generateAttestation(payload, req.signer, now);

  // 计量：优先采信服务端签名票据；无有效票据时才使用客户端自报并在账单中标注来源
  const verified = sumVerifiedTickets(req.usageTickets, now);
  const source: NonNullable<TokenBill['meterSource']> = verified
    ? 'signed_ticket'
    : (req.meterSourceHint ?? 'client_reported');
  const stageUsage = verified?.usage ?? req.stageUsage ?? {};

  // 语料分润按服务端可识别的去重语料 ID 计数（不信任前端传来的条数）
  const refIds = new Set([
    ...(payload.audit.result.corpusRefs ?? []),
    ...(payload.rewrite?.corpusRefs ?? []),
    ...req.corpusRefs,
  ]);
  const corpusHits = getCorpusByIds([...refIds]).length;

  const bill = calcTokenBill({ stageUsage, corpusHits, meterSource: source });
  return { receipt, bill, meter: { source, rejectedTickets: verified?.rejected ?? 0 } };
}
