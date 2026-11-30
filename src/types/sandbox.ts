// 危机公关红蓝对抗推演沙盘 — 核心数据结构定义
// 依据：《危机公关红蓝对抗推演沙盘.md》§3「数据结构定义」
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
  /** 审校执行模式（LLM 融合 / 本地规则降级） */
  mode?: 'llm' | 'local_fallback';
}

// ---------- Step2 右脑红蓝对抗推演 ----------

export type PersonaId =
  | 'peng_hua_farmer'   // 细节较真型
  | 'wei_bo_warrior'    // 微博冲塔型
  | 'zhihu_thinker'     // 知乎理中客
  | 'old_account_hunter'// 翻旧账猎手
  | 'video_slicer'      // 切片断章取义型
  | 'neutral_bystander';// 中立吃瓜路人

export type Stance = 'red' | 'blue' | 'neutral';
export type RoundId = 'r1_1h' | 'r2_6h' | 'r3_24h';

/** 单条评论（蓝军输出） */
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
  /** 阵营分布（红/蓝/中立占比） */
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

// ---------- Step3 红军定调重写 ----------

/** 定调范式：真诚共情→坦诚事实→明确担责→长效整改 */
export interface RewriteResult {
  /** V2 稿标题 */
  title: string;
  /** V2 稿正文 */
  body: string;
  /** 吸收了哪些蓝军雷点 */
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
  /** 重写模式 */
  mode?: 'llm' | 'local_fallback';
}

// ---------- Step4 人民链三审三校存证 ----------

/** 三审三校存证回执 */
export interface AttestationReceipt {
  /** 一审：事实核查 Hash */
  auditHash: string;
  /** 二审：压测报告 Hash */
  simulationHash: string;
  /** 三审：定调重写稿 Hash */
  rewriteHash?: string;
  /** 三审：签发人签名 Hash（ECDSA） */
  signatureHash: string;
  /** ECDSA 签名（Hex，用于本地/链上验签） */
  signature?: string;
  /** 签发人公钥（SPKI PEM，用于独立验签） */
  publicKey?: string;
  /** Merkle 根 */
  merkleRoot: string;
  /** 模拟 TxHash（人民链格式） */
  txHash: string;
  /** 时间戳（ISO） */
  timestamp: string;
  /** 签发人（脱敏） */
  signer: string;
  /** 本地验签状态 */
  verified?: boolean;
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
}

/** 各阶段实时词元统计 */
export interface TokenUsageTracker {
  audit: number;
  simulate: number;
  rewrite: number;
}

// ---------- 全局沙盘状态 ----------

export type SandboxPhase = 'idle' | 'audit' | 'simulating' | 'rewriting' | 'attested';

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
