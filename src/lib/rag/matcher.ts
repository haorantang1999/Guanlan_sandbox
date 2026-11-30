// 危机公关红蓝对抗推演沙盘 — 轻量级语料库 RAG
// 依据：《危机公关红蓝对抗推演沙盘.md》§四「轻量级语料库 RAG：本地 JSON + 内存检索，不折腾重型向量库」
// 设计：静态 JSON 导入 + 关键词/标签/场景语义确定性检索，前后端同构 100% 稳定秒出

import corpusData from '../../../data/mainstream_corpus.json';

export interface CorpusEntry {
  id: string;
  /** 语料类别：主流价值表述 / 法规条款 / 表述规范 */
  type: 'mainstream_value' | 'legal_clause' | 'expression_norm';
  /** 语料正文 */
  text: string;
  /** 来源标注（脱敏、可引用） */
  source: string;
  /** 检索关键词 */
  keywords: string[];
  /** 适用场景标签 */
  tags: string[];
}

const CORPUS: CorpusEntry[] = corpusData as CorpusEntry[];

/** 加载本地语料库 */
export function loadCorpus(): CorpusEntry[] {
  return CORPUS;
}

/** 根据 ID 列表反查语料详情（供前端展示引用来源与存证溯源） */
export function getCorpusByIds(ids: string[]): CorpusEntry[] {
  if (!ids?.length) return [];
  const idSet = new Set(ids);
  return CORPUS.filter((e) => idSet.has(e.id));
}

/** 关键词 + 标签 + 文本片段的确定性匹配检索（修复长文本反向 includes 失效问题） */
export function searchCorpus(query: string, topK = 5): CorpusEntry[] {
  const q = (query ?? '').toLowerCase().trim();
  if (!q) return CORPUS.slice(0, topK);

  const scored = CORPUS.map((entry) => {
    let score = 0;
    for (const kw of entry.keywords) {
      const k = kw.toLowerCase();
      if (q.includes(k)) score += 3;
    }
    for (const tag of entry.tags) {
      const t = tag.toLowerCase();
      if (q.includes(t)) score += 2;
    }
    // 短查询直接匹配正文
    if (q.length <= 24 && entry.text.toLowerCase().includes(q)) {
      score += 3;
    }
    // 语义兜底：危机公关通用场景自动加权致歉/整改/监督语料
    if (/(道歉|遗憾|致歉|声明|通报)/.test(q) && entry.tags.some((t) => ['致歉', '共情', '回应关切'].includes(t))) {
      score += 1;
    }
    if (/(安全|卫生|受伤|隐患|过热|事故)/.test(q) && entry.id === 'mv_001') {
      score += 2;
    }
    return { entry, score };
  });

  const matched = scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.entry);

  // 保底返回核心主流价值与表述规范，避免空召回
  if (matched.length === 0) {
    return CORPUS.slice(0, Math.min(3, topK));
  }
  return matched;
}

/** 将检索到的语料拼成 Prompt 片段 */
export function formatCorpusForPrompt(entries: CorpusEntry[]): string {
  if (!entries.length) return '（无命中语料）';
  return entries
    .map((e) => `- [${e.id}｜${e.source}] ${e.text}`)
    .join('\n');
}

/** 检索 + 拼装：同时返回 Prompt 片段与命中语料 ID（供存证溯源与分润计费） */
export function corpusContext(query: string, topK = 5): { text: string; refs: string[] } {
  const entries = searchCorpus(query, topK);
  return { text: formatCorpusForPrompt(entries), refs: entries.map((e) => e.id) };
}
