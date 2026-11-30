// 危机公关舆论攻防推演沙盘 — 领域工具（前后端同构，无 Node 依赖）

import type { DraftInput, FactItem } from '@/types/sandbox';

/** 事实清单格式化为 Prompt 片段（标明是否可公开引用） */
export function factsToText(facts: FactItem[]): string {
  if (!facts?.length) return '';
  return facts
    .map((f) => `- [${f.id}｜${f.source}｜${f.citable ? '可公开' : '不可公开'}] ${f.statement}`)
    .join('\n');
}

/**
 * 仅保留「可公开引用」的事实。
 * 用于质询方（模拟公众）上下文：未脱敏/未授权的内部事实不应被模拟网民「知晓」，
 * 否则推演会基于公众本不掌握的信息发难，失真且有泄密风险（PRD §1.5 合规）。
 */
export function publicFacts(facts: FactItem[]): FactItem[] {
  return (facts ?? []).filter((f) => f.citable);
}

/** 生成下一个不冲突的事实 ID（修复删除后按长度+1 生成导致的 ID 重复） */
export function nextFactId(facts: FactItem[]): string {
  const max = facts.reduce((m, f) => {
    const n = Number(/^f(\d+)$/.exec(f.id)?.[1] ?? 0);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `f${max + 1}`;
}

/**
 * 输入指纹：用于判定审校/推演结果是否仍对应当前的「事实清单 + 初稿」。
 * 初稿或事实被修改后，旧结果自动标记为过期，禁止直接存证（防止「审 A 稿、发 B 稿」）。
 */
export function inputFingerprint(draft: DraftInput, facts: FactItem[]): string {
  const factsKey = facts.map((f) => `${f.id}|${f.citable ? 1 : 0}|${f.statement}`).join('\n');
  return `${draft.title}\u0001${draft.body}\u0001${factsKey}`;
}
