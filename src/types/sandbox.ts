// 危机公关舆论攻防推演沙盘 — 核心数据结构定义
// 依据：《危机公关舆论攻防推演沙盘.md》§3「数据结构定义」
// 用途：贯穿全链路的强类型契约，约束 LLM 的 JSON 输出、前端渲染、存证哈希

// ---------- 输入层 ----------

/** 用户输入：已核实客观事实清单 */
export interface FactItem {
  /** 事实 ID，供审校比对与溯源 */
  id: string;
  /** 事实陈述原文 */
  statement: string;
  /** 事实来源（如「市监局通报」「公司财报」） */
  source: string;
  /** 是否可公开引用（脱敏/授权状态） */
  citable: boolean;
}

/** 用户输入：拟发布公关声明初稿（V1） */
export interface DraftInput {
  /** 初稿标题 */
  title: string;
  /** 初稿正文 */
  body: string;
  /** 拟发布渠道 */
  channels: Channel[];
}

export type Channel = '官方微博' | '官方公众号' | '官网声明' | '新闻发布会' | '抖音官方号';

export const ALL_CHANNELS: Channel[] = [
  '官方微博',
  '官方公众号',
  '官网声明',
  '新闻发布会',
  '抖音官方号',
];

// ---------- Step1 左脑审校 ----------

export interface AuditIssue {
  id: string;
  /** 严重级别 */
  severity: 'critical' | 'high' | 'medium' | 'low';
  /** 类别：事实冲突 / 过度承诺 / 免责声明缺失 / 措辞雷区 */
  category: 'fact_conflict' | 'overpromise' | 'liability_gap' | 'wording_risk';
  /** 原文定位（引用句） */
  quote: string;
  /** 问题描述 */
  problem: string;
  /** 命中的事实清单 ID 或语料 ID */
  refIds: string[];
  /** 修改建议 */
  suggestion: string;
  /** 来源引擎：规则词典秒扫 / LLM 深度语义审校 */
  source?: 'rule' | 'llm';
}

/** 一审输出：合规审校结果 */
export interface AuditResult {
  /** 合规分 0-100 */
  score: number;
  /** 逐条问题 */
  issues: AuditIssue[];
  /** 是否通过（critical/high 数量为 0） */
  passed: boolean;
  /** 命中语料 ID 列表（用于存证溯源） */
  corpusRefs: string[];
  /** 本步骤消耗词元数 */
  usageTokens?: number;
  /** 服务端签发的计量票据 */
  usageTicket?: UsageTicket;
  /** 审校执行模式（LLM 融合 / 本地规则降级） */
  mode?: 'llm' | 'local_fallback';
}

// ---------- Step2 右脑舆论攻防推演 ----------

export type PersonaId =
  | 'peng_hua_farmer'   // 事实核验型公众
  | 'wei_bo_warrior'    // 情绪关切型公众
  | 'zhihu_thinker'     // 深度建言型公众
  | 'old_account_hunter'// 历史溯源型公众
  | 'video_slicer'      // 焦点提炼型公众
  | 'neutral_bystander';// 理性观望型公众

export type Stance = 'red' | 'blue' | 'neutral';
export type RoundId = 'r1_1h' | 'r2_6h' | 'r3_24h';

/** 推演回合元数据（前后端唯一事实来源） */
export const ROUND_META: Record<RoundId, { label: string; short: string; tBase: number; tStep: number }> = {
  r1_1h: { label: '1h 发酵期', short: '1h', tBase: 0, tStep: 15 },
  r2_6h: { label: '6h 破圈期（互撕高潮）', short: '6h', tBase: 60, tStep: 60 },
  r3_24h: { label: '24h 定调期', short: '24h', tBase: 360, tStep: 270 },
};

/** 回合时间顺序 */
export const ROUND_ORDER: RoundId[] = ['r1_1h', 'r2_6h', 'r3_24h'];

/** 单条评论（质询网民输出） */
export interface BrawlComment {
  id: string;
  /** 发出者人设 */
  persona: PersonaId;
  /** 内容 */
  text: string;
  /** 针对哪条内容（评论 ID 或 null） */
  replyTo: string | null;
  /** 情绪极性 -1~1 */
  sentiment: number;
  /** 模拟点赞数 */
  likes: number;
  /** 感染节点数（转发/扩散） */
  infectCount: number;
  /** 所属回合 */
  round: RoundId;
  /** 命中的中式舆论触发机制 */
  triggers: TriggerId[];
  /** 若由突发变量触发，记录突发事件描述 */
  injectedTrigger?: string;
}

export type TriggerId = '断章取义' | '立场预判' | '翻旧账' | '道德绑架' | '反转打脸' | '玩梗解构';

export const VALID_TRIGGERS: TriggerId[] = [
  '断章取义',
  '立场预判',
  '翻旧账',
  '道德绑架',
  '反转打脸',
  '玩梗解构',
];

/** 每轮遥测（研判官输出） */
export interface RoundTelemetry {
  round: RoundId;
  /** 时间标签：1h 发酵期 / 6h 破圈期 / 24h 定调期 */
  label: string;
  /** 爆雷率 0-100 */
  blastRate: number;
  /** 热搜词条候选 */
  hotTopics: string[];
  /** 阵营分布（正向/质疑/中立占比） */
  stanceDist: Record<Stance, number>;
  /** 情绪曲线（时序） */
  sentimentCurve: { t: number; value: number }[];
  /** 舆论焦点转移路径描述 */
  focusShift: string;
  /** 本轮生效的突发事件描述 */
  injectedEvents?: string[];
}

/** 上帝视角注入的突发变量 */
export interface InjectEvent {
  id: string;
  /** 事件描述，如「曝光内部聊天截图」 */
  description: string;
  /** 注入时机（回合） */
  atRound: RoundId;
}

// ---------- Step3 公关定调重写 ----------

/** 定调范式：真诚共情→坦诚事实→明确担责→长效整改 */
export interface RewriteResult {
  /** V2 稿标题 */
  title: string;
  /** V2 稿正文 */
  body: string;
  /** 吸收了哪些舆论雷点 */
  resolvedIssues: string[];
  /** 引用的主流价值语料 ID */
  corpusRefs: string[];
  /** 对比 V1 的爆雷率变化（复测前/后） */
  blastRateBefore?: number;
  blastRateAfter?: number;
  /** 复测评估说明 */
  blastRateEvaluation?: string;
  /** 本步骤消耗词元数 */
  usageTokens?: number;
  /** 服务端签发的计量票据 */
  usageTicket?: UsageTicket;
  /** 重写模式 */
  mode?: 'llm' | 'local_fallback';
}

// ---------- Step4 人民链三审三校存证 ----------

/** 三审三校存证回执 */
export interface AttestationReceipt {
  /** 回执格式版本：2 = 内容绑定 + 签发人/时间戳纳入签名；缺省 = 旧版（仅签 Merkle Root） */
  version?: 2;
  /** 一审：事实核查 Hash（v2 绑定 事实清单 + V1 初稿 + 审校结果） */
  auditHash: string;
  /** 二审：压测报告 Hash（v2 绑定 V1 初稿 + 突发变量 + 评论流 + 遥测） */
  simulationHash: string;
  /** 三审：定调重写稿 Hash */
  rewriteHash?: string;
  /** 三审：签发人签名 Hash（ECDSA） */
  signatureHash: string;
  /** ECDSA 签名（Hex，用于本地/链上验签） */
  signature?: string;
  /** 签发人公钥（SPKI PEM，用于独立验签） */
  publicKey?: string;
  /** 平台签发密钥指纹（SPKI DER 的 SHA-256 前 16 位） */
  keyId?: string;
  /** Merkle 根 */
  merkleRoot: string;
  /** 模拟 TxHash（人民链格式） */
  txHash: string;
  /** 时间戳（ISO） */
  timestamp: string;
  /** 签发人（脱敏） */
  signer: string;
  /** @deprecated 旧版快照字段，验签结果请以 /api/attest/verify 为准 */
  verified?: boolean;
}

/** 存证三审原文载荷（服务端规范化序列化后计算叶子哈希，验签时可复算比对） */
export interface AttestationPayload {
  audit: { facts: FactItem[]; draft: DraftInput; result: AuditResult };
  simulation: {
    draft: DraftInput;
    injectEvents: InjectEvent[];
    comments: BrawlComment[];
    telemetry: RoundTelemetry[];
  };
  rewrite?: RewriteResult;
}

/** 验签结果 */
export interface VerifyResult {
  valid: boolean;
  merkleValid: boolean;
  txValid: boolean;
  signatureValid: boolean;
  /** 是否由本平台当前签发密钥签名（防止「自带公钥」伪造） */
  trustedSigner: boolean;
  /** 提供原文时：原文复算哈希是否与回执一致；未提供原文时为 null */
  contentValid: boolean | null;
  detail: string;
}

/** 词元电表账单 */
export interface TokenBill {
  /** 本次推演消耗词元 */
  tokens: number;
  /** 算力成本（元） */
  computeCost: number;
  /** 语料调用分润（元） */
  corpusRoyalty: number;
  /** 总额（元） */
  total: number;
  /** 分润明细 */
  breakdown: { item: string; tokens: number; cost: number }[];
  /** 计量来源：服务端签名计量票据 / 客户端自报 / 路演快照 */
  meterSource?: 'signed_ticket' | 'client_reported' | 'replay_snapshot';
}

export type UsageStage = 'audit' | 'simulate' | 'rewrite';

/** 服务端签发的词元计量票据（HMAC 防篡改，存证结算时复核） */
export interface UsageTicket {
  stage: UsageStage;
  tokens: number;
  issuedAt: string;
  nonce: string;
  mac: string;
}

/** 各阶段实时词元统计 */
export interface TokenUsageTracker {
  audit: number;
  simulate: number;
  rewrite: number;
}

// ---------- SSE 推演事件协议（服务端与前端共享） ----------

export type SimulationEvent =
  | { type: 'round_start'; data: { round: RoundId; label: string } }
  | { type: 'inject'; data: InjectEvent }
  | { type: 'comment'; data: BrawlComment }
  | { type: 'telemetry'; data: RoundTelemetry }
  | { type: 'usage'; data: { stage: 'simulate'; tokens: number } };

export type SimulationStreamEvent =
  | SimulationEvent
  | { type: 'done'; data: { totalTokens: number; ticket?: UsageTicket; elapsedMs: number } }
  | { type: 'error'; data: string };

// ---------- 全局沙盘状态 ----------

export type SandboxPhase = 'idle' | 'audit' | 'simulating' | 'rewriting' | 'attested';

/** 声明版本（支持 V2 采纳后二次入沙盘复测） */
export interface DraftVersion {
  version: number;
  draft: DraftInput;
  /** 该版本在沙盘中的终局爆雷率（未推演则为 null） */
  finalBlastRate: number | null;
}

export interface SandboxState {
  phase: SandboxPhase;
  factItems: FactItem[];
  draft: DraftInput | null;
  audit: AuditResult | null;
  comments: BrawlComment[];
  telemetry: RoundTelemetry[];
  injectEvents: InjectEvent[];
  rewrite: RewriteResult | null;
  receipt: AttestationReceipt | null;
  bill: TokenBill | null;
}
