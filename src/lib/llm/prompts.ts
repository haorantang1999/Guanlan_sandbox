// 危机公关舆论攻防推演沙盘 — 三大引擎的 Prompt 正文
// 依据：《危机公关舆论攻防推演沙盘.md》§一「左脑/右脑/回应方」三大引擎 + §四「多智能体编排」
// 设计要点：强类型 Schema 约束 JSON 输出，支持事实感知、跨轮接力、突发变量注入与 V2 复测

import { TRIGGERS } from './personas';

// ---------- Step1 左脑·信源与合规审校 ----------

/** 审校 Prompt：比对事实清单 + 检索法规库，标红硬伤 */
export function buildAuditPrompt(
  factText: string,
  draftBody: string,
  corpusText = '',
): string {
  return `你是企业危机公关的「左脑合规审校官」。你的唯一职责是：在声明对外发布前，找出其中会引发二次危机的硬伤。

【已核实客观事实清单】
${factText || '（用户未提供额外事实清单，请基于通用危机公关合规标准审校）'}

【参考合规与主流表述语料】
${corpusText || '（按通用危机公关合规标准执行）'}

【拟发布公关声明初稿】
${draftBody}

请逐项完成以下审查，并输出 JSON：
1. 事实冲突（fact_conflict）：声明中的数字、时间、责任归属是否与事实清单矛盾（防止数据幻觉、推卸责任、前后打脸），以及是否泄露了标记为「不可公开」的事实。
2. 过度承诺（overpromise）：是否存在「绝对安全」「百分之百」「永不再发生」等无法兑现的绝对化表述。
3. 免责与行动缺失（liability_gap）：涉及事故原因、赔偿承诺、法律责任的表述，是否存在「未调查清楚就下结论」「缺少法定免责边界」或「以官方通报为准」式装死回避。
4. 措辞雷区（wording_risk）：是否存在「甩锅」「深表遗憾」「高度重视」等缺乏共情、会激化舆论的官话。

要求：
- 只基于「事实清单」与「参考语料/通用危机公关合规规范」判断，不臆造事实清单之外的信息。
- refIds 填写命中的事实 ID（如 "f1"）或语料 ID（如 "mv_007"），无则为空数组 []。
- 输出严格符合以下 JSON Schema（不要输出任何多余文字）：
{
  "score": number,
  "passed": boolean,
  "issues": [
    {
      "severity": "critical" | "high" | "medium" | "low",
      "category": "fact_conflict" | "overpromise" | "liability_gap" | "wording_risk",
      "quote": string,
      "problem": string,
      "refIds": string[],
      "suggestion": string
    }
  ]
}`;
}

// ---------- Step2 右脑·舆论攻防推演 ----------

/** 单轮质询评论 Prompt 入参 */
export interface BrawlPromptInput {
  personaSystem: string;
  draftBody: string;
  roundLabel: string;
  /** 前序回合高赞评论（带 ID，供盖楼接力） */
  recentComments: string;
  /** 仅「可公开」事实 —— 模拟公众不应知晓内部未公开信息 */
  publicFactText?: string;
  injectedEventsText?: string;
  /** 拟发布渠道（不同渠道的受众与传播形态不同） */
  channelsText?: string;
}

/** 单轮质询评论生成 Prompt（由编排层并发调用，支持事实核对、跨轮盖楼接力、突发事件刺激） */
export function buildBrawlCommentPrompt(input: BrawlPromptInput): string {
  const { personaSystem, draftBody, roundLabel, recentComments, publicFactText = '', injectedEventsText = '', channelsText = '' } = input;
  return `${personaSystem}

【当前企业声明】
${draftBody}
${channelsText ? `\n【声明发布渠道】${channelsText}（请贴合该渠道评论区的语境与传播方式发言）\n` : ''}
【公众/媒体已知的客观事实背景】
${publicFactText || '（暂无额外公开事实，仅基于声明本身评论）'}

【当前舆论阶段】${roundLabel}
${injectedEventsText ? `\n【⚠️ 本阶段突发黑天鹅事件（请重点围绕此事件发声！）】\n${injectedEventsText}\n` : ''}
【已有高赞评论（可选择其中一条的 ID 进行接力回复/盖楼，ID 如 c0、c1）】
${recentComments || '（暂无，你是首轮发言者，replyTo 请填 null）'}

请以你的网民身份，发表 1 条高度逼真的评论，输出严格符合以下 JSON（不要输出多余文字）：
{
  "text": string,
  "replyTo": string | null,
  "sentiment": number,
  "likes": number,
  "infectCount": number,
  "triggers": string[]
}
约束：
- replyTo 必须是上方已有评论的精确 ID（如 "c0"）或 null，禁止编造不存在的 ID。
- sentiment 为 -1(强烈负面) ~ 1(正面) 之间的小数。
- likes 为 50-5000 的整数，infectCount 为 0-5000 的整数。
- triggers 只能从 ${JSON.stringify(Object.keys(TRIGGERS))} 中选择 1-2 个。`;
}

/** 研判官（主持人）每轮遥测 Prompt */
export function buildTelemetryPrompt(
  draftBody: string,
  roundLabel: string,
  commentsText: string,
  prevBlastRate: number | null,
  injectedEventsText = '',
  channelsText = '',
): string {
  return `你是「舆论研判官」。基于本轮推演的所有网民评论，量化评估企业声明的舆论失控风险。

【企业声明】${draftBody}
${channelsText ? `【发布渠道】${channelsText}\n` : ''}【当前阶段】${roundLabel}
${prevBlastRate !== null ? `【上一轮爆雷率】${prevBlastRate}%（请结合本轮舆论是升级还是缓和给出合理演化）` : ''}
${injectedEventsText ? `【本轮突发黑天鹅变量】\n${injectedEventsText}` : ''}
【本轮评论汇总】
${commentsText}

请输出严格符合以下 JSON（不要输出多余文字）：
{
  "blastRate": number,
  "hotTopics": string[],
  "stanceDist": { "red": number, "blue": number, "neutral": number },
  "sentimentCurve": [{"t": number, "value": number}],
  "focusShift": string
}
约束：
- blastRate 为 0-100 的整数；若出现突发黑天鹅事件或群体嘲讽升级，应显著上升。
- hotTopics 提供 2-4 个微博风热搜词条（带 # 号）。
- stanceDist 三项均为 0~1 小数且三项之和为 1.0。
- sentimentCurve 恰好 5 个时序点，t 为分钟数（递增），value 为 -1~1 小数。
- focusShift 为一句话概括舆论焦点转移路径。`;
}

// ---------- Step3 回应方·定调重写 ----------

/** 首席公关官重写 Prompt：真诚共情→坦诚事实→明确担责→长效整改 */
export function buildRewritePrompt(
  draftBody: string,
  factText: string,
  blastRate: number,
  blueLandmines: string,
  corpusText: string,
  auditIssuesText = '',
): string {
  return `你是「首席公关官」，任务是把一份被舆论围攻的声明，重写成一版能逆转口碑、经得起二次压测的高情商定调稿。

【原声明 V1】
${draftBody}

【已核实事实清单（只能引用可公开事实，严禁编造未经核实的数字或承诺）】
${factText || '（无额外事实清单）'}

【当前爆雷率】${blastRate}%

【一审左脑审校标红硬伤】
${auditIssuesText || '（无）'}

【二审质询网民抓到的主要雷点】
${blueLandmines || '（无）'}

【主流价值语料（供自然化引用，对齐主流叙事）】
${corpusText}

重写范式（严格按四段推进）：
1. 真诚共情：先对受影响方表达真诚歉意与关切，不辩解、不甩锅、不使用「深表遗憾」「深感遗憾」。
2. 坦诚事实：基于已核实事实坦诚陈述，不回避核心责任，不夸大也不隐瞒，严禁「绝对安全」等过度承诺。
3. 明确担责：明确责任主体与负责人，给出具体可执行的补救/处理承诺（含时间节点或推进方式）。
4. 长效整改：给出制度性、长效化的整改措施并诚恳接受公众监督，体现「不只是这一次」。

输出严格符合以下 JSON（不要输出任何多余文字）：
{
  "title": string,
  "body": string,
  "resolvedIssues": string[]
}
约束：body 500 字以内，语气真诚有温度、无空话套话；resolvedIssues 列出 3-5 条本次化解的具体雷点。`;
}

/** 定调重构稿 V2 爆雷率快速复测 Prompt */
export function buildReevalPrompt(
  v1Body: string,
  v2Body: string,
  factText: string,
  v1BlastRate: number,
  remainingTabooCount: number,
): string {
  return `你是「舆论压力测试复核官」。请对比企业原声明 V1 与定调重写后的定调稿 V2，客观评估 V2 稿发布后的残余爆雷率（0-100）。

【原声明 V1（实测爆雷率 ${v1BlastRate}%）】
${v1Body}

【重写定调稿 V2（规则扫描残留高危词数：${remainingTabooCount}）】
${v2Body}

【已核实客观事实】
${factText || '（无）'}

请严格评估 V2 是否真正解决了甩锅、缺乏共情、回避事实、缺少整改等痛点，输出严格 JSON（不要输出多余文字）：
{
  "blastRateAfter": number,
  "evaluation": string
}
约束：blastRateAfter 为 0-100 的整数；evaluation 为 1 句话（50 字内）客观说明爆雷率变化原因。`;
}
