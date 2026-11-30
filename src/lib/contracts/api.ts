// 危机公关舆论攻防推演沙盘 — API 契约层（Zod Schema 单一事实来源）
// 设计：四个 API 路由共享同一套输入校验，含长度/数量上限以控制单次推演的词元成本（PRD §1.5「成本」）

import { z } from 'zod';
import { ALL_CHANNELS, VALID_TRIGGERS, type Channel, type TriggerId } from '@/types/sandbox';
import { LIMITS } from './limits';

export { LIMITS };

export const RoundIdSchema = z.enum(['r1_1h', 'r2_6h', 'r3_24h']);

export const FactItemSchema = z.object({
  id: z.string().min(1).max(32),
  statement: z.string().trim().min(1).max(LIMITS.factStatement),
  source: z.string().trim().max(LIMITS.factSource).default('内部核查'),
  citable: z.boolean().default(true),
});

export const FactListSchema = z.array(FactItemSchema).max(LIMITS.facts).default([]);

export const DraftSchema = z.object({
  title: z.string().max(LIMITS.draftTitle).default(''),
  body: z.string().trim().min(1, '声明初稿不能为空').max(LIMITS.draftBody, `声明初稿不能超过 ${LIMITS.draftBody} 字`),
  channels: z
    .array(z.string())
    .default([])
    .transform((arr) => arr.filter((c): c is Channel => (ALL_CHANNELS as string[]).includes(c))),
});

export const InjectEventSchema = z.object({
  id: z.string().min(1).max(64),
  description: z.string().trim().min(1).max(LIMITS.injectDescription),
  atRound: RoundIdSchema,
});

export const AuditIssueSchema = z.object({
  id: z.string(),
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  category: z.enum(['fact_conflict', 'overpromise', 'liability_gap', 'wording_risk']),
  quote: z.string(),
  problem: z.string(),
  refIds: z.array(z.string()).default([]),
  suggestion: z.string(),
  source: z.enum(['rule', 'llm']).optional(),
});

export const UsageTicketSchema = z.object({
  stage: z.enum(['audit', 'simulate', 'rewrite']),
  tokens: z.number().int().min(0),
  issuedAt: z.string(),
  nonce: z.string(),
  mac: z.string(),
});

export const AuditResultSchema = z.object({
  score: z.number(),
  issues: z.array(AuditIssueSchema),
  passed: z.boolean(),
  corpusRefs: z.array(z.string()).default([]),
  usageTokens: z.number().optional(),
  usageTicket: UsageTicketSchema.optional(),
  mode: z.enum(['llm', 'local_fallback']).optional(),
});

export const BrawlCommentSchema = z.object({
  id: z.string(),
  persona: z.enum([
    'peng_hua_farmer',
    'wei_bo_warrior',
    'zhihu_thinker',
    'old_account_hunter',
    'video_slicer',
    'neutral_bystander',
  ]),
  text: z.string().max(600),
  replyTo: z.string().nullable(),
  sentiment: z.number(),
  likes: z.number(),
  infectCount: z.number(),
  round: RoundIdSchema,
  triggers: z.array(z.string()).transform((arr) => arr.filter((t): t is TriggerId => (VALID_TRIGGERS as string[]).includes(t))),
  injectedTrigger: z.string().optional(),
});

export const RoundTelemetrySchema = z.object({
  round: RoundIdSchema,
  label: z.string(),
  blastRate: z.number(),
  hotTopics: z.array(z.string()),
  stanceDist: z.object({ red: z.number(), blue: z.number(), neutral: z.number() }),
  sentimentCurve: z.array(z.object({ t: z.number(), value: z.number() })),
  focusShift: z.string(),
  injectedEvents: z.array(z.string()).optional(),
});

export const RewriteResultSchema = z.object({
  title: z.string(),
  body: z.string(),
  resolvedIssues: z.array(z.string()).default([]),
  corpusRefs: z.array(z.string()).default([]),
  blastRateBefore: z.number().optional(),
  blastRateAfter: z.number().optional(),
  blastRateEvaluation: z.string().optional(),
  usageTokens: z.number().optional(),
  usageTicket: UsageTicketSchema.optional(),
  mode: z.enum(['llm', 'local_fallback']).optional(),
});

// ---------- 各路由请求体 ----------

export const AuditRequestSchema = z.object({
  facts: FactListSchema,
  draftBody: DraftSchema.shape.body,
});

export const SimulateRequestSchema = z.object({
  draft: DraftSchema,
  facts: FactListSchema,
  injectEvents: z.array(InjectEventSchema).max(LIMITS.injectEvents).default([]),
});

export const RewriteRequestSchema = z.object({
  draft: DraftSchema,
  facts: FactListSchema,
  /** 最近一轮推演的爆雷率；未推演时由服务端依据审校分估算 */
  blastRate: z.number().min(0).max(100).optional(),
  comments: z.array(BrawlCommentSchema).max(LIMITS.comments).default([]),
  auditIssues: z.array(AuditIssueSchema).max(40).default([]),
  auditScore: z.number().min(0).max(100).optional(),
});

export const AttestRequestSchema = z.object({
  payload: z.object({
    audit: z.object({ facts: FactListSchema, draft: DraftSchema, result: AuditResultSchema }),
    simulation: z.object({
      draft: DraftSchema,
      injectEvents: z.array(InjectEventSchema).default([]),
      comments: z.array(BrawlCommentSchema).min(1, '缺少二审推演评论，无法存证'),
      telemetry: z.array(RoundTelemetrySchema).min(1, '缺少二审遥测报告，无法存证'),
    }),
    rewrite: RewriteResultSchema.optional(),
  }),
  signer: z.string().trim().max(LIMITS.signer).default('企业公关签发人'),
  /** 服务端签发的计量票据（优先使用，防篡改） */
  usageTickets: z.array(UsageTicketSchema).max(10).default([]),
  /** 无票据时的客户端自报用量（如路演回放），账单会标注来源 */
  stageUsage: z
    .object({
      audit: z.number().min(0).default(0),
      simulate: z.number().min(0).default(0),
      rewrite: z.number().min(0).default(0),
    })
    .optional(),
  corpusRefs: z.array(z.string()).max(50).default([]),
  meterSourceHint: z.enum(['client_reported', 'replay_snapshot']).optional(),
});

export const ReceiptSchema = z.object({
  version: z.literal(2).optional(),
  auditHash: z.string().min(1),
  simulationHash: z.string().min(1),
  rewriteHash: z.string().optional(),
  signatureHash: z.string().min(1),
  signature: z.string().optional(),
  publicKey: z.string().optional(),
  keyId: z.string().optional(),
  merkleRoot: z.string().min(1),
  txHash: z.string().min(1),
  timestamp: z.string(),
  signer: z.string(),
  verified: z.boolean().optional(),
});

export const VerifyRequestSchema = z.object({
  receipt: ReceiptSchema,
  /** 可选：提供三审原文以复算内容哈希（真正的「防篡改」校验） */
  payload: AttestRequestSchema.shape.payload.optional(),
});

export type AuditRequest = z.infer<typeof AuditRequestSchema>;
export type SimulateRequest = z.infer<typeof SimulateRequestSchema>;
export type RewriteRequest = z.infer<typeof RewriteRequestSchema>;
export type AttestRequest = z.infer<typeof AttestRequestSchema>;
export type VerifyRequest = z.infer<typeof VerifyRequestSchema>;
