// 危机公关红蓝对抗推演沙盘 — 左脑确定性雷区词典扫描引擎
// 接入 data/taboo_words.json，实现 100% 确定性毫秒级雷区定位与替换建议
// 既用于前端编辑区实时标红预警，也用于 /api/audit 与 LLM 结果融合及无 Key 降级

import tabooData from '../../../data/taboo_words.json';
import type { AuditIssue, AuditResult, FactItem } from '@/types/sandbox';

export interface TabooHit {
  word: string;
  group: string;
  category: AuditIssue['category'];
  severity: AuditIssue['severity'];
  suggestion: string;
  /** 词典中的可直接替换短语（有则可「一键采纳」） */
  replacement?: string;
  index: number;
}

type TabooJson = {
  高危词: Record<string, string[]>;
  替换建议: Record<string, string>;
};

const TABOO = tabooData as unknown as TabooJson;

const GROUP_META: Record<
  string,
  { category: AuditIssue['category']; severity: AuditIssue['severity']; defaultSuggestion: string; problemTpl: string }
> = {
  甩锅类: {
    category: 'fact_conflict',
    severity: 'critical',
    defaultSuggestion: '直接承担企业管理责任，避免把问题推给个体员工或外部因素',
    problemTpl: '属于典型「甩锅式」表述，极易激怒公众并引发「推卸责任」二次舆情',
  },
  免责甩锅类: {
    category: 'fact_conflict',
    severity: 'critical',
    defaultSuggestion: '以客观调查事实为基础明确企业主体责任，避免自我免责或扮演受害者',
    problemTpl: '属于「免责/甩锅」高危雷区，与公众问责预期直接冲突',
  },
  过度承诺类: {
    category: 'overpromise',
    severity: 'high',
    defaultSuggestion: '改为基于复检标准或具体排查范围的客观表述，留出法定与事实边界',
    problemTpl: '属于「绝对化/过度承诺」表述，一旦出现个案即会被「反转打脸」',
  },
  装死类: {
    category: 'liability_gap',
    severity: 'high',
    defaultSuggestion: '改为「主动同步最新调查进展并设立公众沟通通道」',
    problemTpl: '属于「装死/回避式」官话，易被解读为冷漠拖延、将回应责任推给监管部门',
  },
  缺乏共情类: {
    category: 'wording_risk',
    severity: 'high',
    defaultSuggestion: '改为真诚直接的致歉与可验证的具体整改行动（含负责人与时间节点）',
    problemTpl: '属于典型「缺乏共情/空洞官话」，易引发网民「毫无悔意」的群嘲与玩梗',
  },
};

/**
 * 扫描文本中命中的所有高危雷区词（按出现位置排序）。
 * 重叠去重：长词优先（如「个别员工个人行为」命中后不再重复报「个别员工」「个人行为」）。
 */
export function scanTabooWords(text: string): TabooHit[] {
  if (!text?.trim()) return [];
  const candidates: TabooHit[] = [];

  for (const [group, words] of Object.entries(TABOO['高危词'] ?? {})) {
    const meta = GROUP_META[group] ?? {
      category: 'wording_risk' as const,
      severity: 'medium' as const,
      defaultSuggestion: '建议改为真诚、具体、可验证的客观表述',
      problemTpl: '存在引发次生舆情的措辞风险',
    };

    for (const word of words) {
      const idx = text.indexOf(word);
      if (idx !== -1) {
        const replacement = TABOO['替换建议']?.[word];
        candidates.push({
          word,
          group,
          category: meta.category,
          severity: meta.severity,
          suggestion: replacement ?? meta.defaultSuggestion,
          ...(replacement ? { replacement } : {}),
          index: idx,
        });
      }
    }
  }

  const accepted: TabooHit[] = [];
  for (const hit of candidates.sort((a, b) => b.word.length - a.word.length)) {
    const end = hit.index + hit.word.length;
    const overlaps = accepted.some((a) => hit.index < a.index + a.word.length && a.index < end);
    if (!overlaps && !accepted.some((a) => a.word === hit.word)) accepted.push(hit);
  }
  return accepted.sort((a, b) => a.index - b.index);
}

/** 将雷区词命中转为标准 AuditIssue 列表 */
export function tabooHitsToAuditIssues(hits: TabooHit[]): AuditIssue[] {
  return hits.map((hit, i) => {
    const meta = GROUP_META[hit.group];
    return {
      id: `rule_${i + 1}`,
      severity: hit.severity,
      category: hit.category,
      quote: hit.word,
      problem: `「${hit.word}」${meta?.problemTpl ?? '存在措辞风险'}`,
      refIds: [],
      suggestion: hit.replacement ? `建议替换为：${hit.replacement}` : hit.suggestion,
      source: 'rule',
    };
  });
}

/**
 * 从审校建议中提取可直接替换原文的短语（供「一键采纳」）。
 * 规则：词典命中直接用替换词；LLM 建议仅当形如「改为『…』」时提取引号内文本；否则返回 null（不做破坏性替换）。
 */
export function extractReplacement(quote: string, suggestion: string): string | null {
  if (!quote || !suggestion) return null;
  const dict = TABOO['替换建议']?.[quote];
  if (dict) return dict;
  const prefixed = /^建议替换为[:：]\s*(.+)$/.exec(suggestion.trim());
  if (prefixed) return prefixed[1].trim() || null;
  const quoted = /改为[「“"『]([^」”"』]{1,120})[」”"』]/.exec(suggestion);
  return quoted ? quoted[1].trim() : null;
}

/** 融合规则引擎与 LLM 审校结果（按引用句去重，并补全 id/refIds/passed/score） */
export function mergeAuditIssues(
  ruleIssues: AuditIssue[],
  llmIssues: Partial<AuditIssue>[],
): AuditIssue[] {
  const normalizedLLM: AuditIssue[] = (llmIssues ?? [])
    .filter((i) => i && (i.quote || i.problem))
    .map((iss, idx) => ({
      id: iss.id || `llm_${idx + 1}`,
      severity: (['critical', 'high', 'medium', 'low'].includes(iss.severity ?? '')
        ? iss.severity
        : 'medium') as AuditIssue['severity'],
      category: (['fact_conflict', 'overpromise', 'liability_gap', 'wording_risk'].includes(
        iss.category ?? '',
      )
        ? iss.category
        : 'wording_risk') as AuditIssue['category'],
      quote: iss.quote ?? '',
      problem: iss.problem ?? '存在潜在合规或舆情风险',
      refIds: Array.isArray(iss.refIds) ? iss.refIds : [],
      suggestion: iss.suggestion ?? '建议进一步核实并优化措辞',
      source: 'llm',
    }));

  const merged: AuditIssue[] = [...normalizedLLM];

  for (const rIss of ruleIssues) {
    const duplicated = merged.some(
      (m) =>
        (m.quote && rIss.quote && (m.quote.includes(rIss.quote) || rIss.quote.includes(m.quote))) ||
        (m.problem && rIss.quote && m.problem.includes(rIss.quote)),
    );
    if (!duplicated) {
      merged.push(rIss);
    }
  }

  const order: Record<AuditIssue['severity'], number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  return merged
    .sort((a, b) => order[a.severity] - order[b.severity])
    .map((iss, idx) => ({ ...iss, id: `iss_${idx + 1}` }));
}

/** 根据问题列表计算兜底合规分 */
export function computeAuditScore(issues: AuditIssue[]): number {
  const penaltyMap: Record<AuditIssue['severity'], number> = {
    critical: 26,
    high: 16,
    medium: 9,
    low: 4,
  };
  const penalty = issues.reduce((sum, i) => sum + (penaltyMap[i.severity] ?? 8), 0);
  return Math.max(8, Math.min(100, 100 - penalty));
}

/** 无 LLM_API_KEY 时的本地确定性降级审校（保证本地开箱即用） */
export function buildLocalFallbackAudit(
  facts: FactItem[],
  draftBody: string,
  corpusRefs: string[],
): AuditResult {
  const ruleIssues = tabooHitsToAuditIssues(scanTabooWords(draftBody));

  // 简易事实核查启发式：检测不可引用事实泄露或缺少具体整改措施
  const extraIssues: AuditIssue[] = [];
  for (const f of facts) {
    if (!f.citable && f.statement.length >= 6 && draftBody.includes(f.statement.slice(0, 6))) {
      extraIssues.push({
        id: `fact_priv_${f.id}`,
        severity: 'critical',
        category: 'liability_gap',
        quote: f.statement.slice(0, 16),
        problem: `引用了标记为「不可公开引用」的内部事实（${f.source}），存在脱敏与合规泄密风险`,
        refIds: [f.id],
        suggestion: '移除未获授权公开的内部信息，仅引用已授权可公开事实',
        source: 'rule',
      });
    }
  }

  if (!/(整改|排查|补偿|召回|问责|停职|公开进展|透明)/.test(draftBody)) {
    extraIssues.push({
      id: 'rule_action_gap',
      severity: 'medium',
      category: 'liability_gap',
      quote: draftBody.slice(0, 24),
      problem: '声明通篇缺少具体可落地的整改措施、责任人或时间节点，容易被网民定性为「光说不做」',
      refIds: corpusRefs.slice(0, 1),
      suggestion: '补充明确责任人、具体整改/补偿方案及后续公开通报时间表',
      source: 'rule',
    });
  }

  const issues = mergeAuditIssues([...ruleIssues, ...extraIssues], []);
  const score = computeAuditScore(issues);
  const passed = issues.every((i) => i.severity !== 'critical' && i.severity !== 'high');

  return {
    score,
    issues,
    passed,
    corpusRefs,
    usageTokens: 0,
    mode: 'local_fallback',
  };
}
