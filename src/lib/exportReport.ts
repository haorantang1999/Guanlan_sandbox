// 危机公关舆论攻防推演沙盘 — 复盘报告导出工具（纯前端无依赖）

import type {
  AttestationReceipt,
  AuditResult,
  BrawlComment,
  DraftInput,
  DraftVersion,
  FactItem,
  InjectEvent,
  RewriteResult,
  RoundTelemetry,
  TokenBill,
} from '@/types/sandbox';
import { PERSONAS } from './llm/personas';

export interface ExportReportInput {
  presetName?: string;
  facts: FactItem[];
  draft: DraftInput | null;
  audit: AuditResult | null;
  comments: BrawlComment[];
  telemetry: RoundTelemetry[];
  injectEvents: InjectEvent[];
  rewrite: RewriteResult | null;
  receipt: AttestationReceipt | null;
  bill: TokenBill | null;
  /** 被 V2 取代的历史版本（二次入沙盘复测） */
  draftHistory?: DraftVersion[];
}

export function buildMarkdownReport(data: ExportReportInput): string {
  const lines: string[] = [];
  const now = new Date().toLocaleString('zh-CN', { hour12: false });

  lines.push('# 观澜沙盘 · 危机公关舆论攻防推演复盘报告');
  lines.push('');
  lines.push(`- **生成时间**：${now}`);
  if (data.presetName) lines.push(`- **演练剧本**：${data.presetName}`);
  if (data.draft?.channels?.length) lines.push(`- **拟发布渠道**：${data.draft.channels.join(' / ')}`);
  lines.push('');

  lines.push('## 一、已核实客观事实清单');
  if (data.facts.length === 0) {
    lines.push('（未录入事实清单）');
  } else {
    for (const f of data.facts) {
      lines.push(`- **[${f.id}｜${f.source}｜${f.citable ? '可公开' : '不可公开'}]** ${f.statement}`);
    }
  }
  lines.push('');

  lines.push('## 二、拟发布声明（当前版本）');
  lines.push(`**标题**：${data.draft?.title || '（未命名）'}`);
  lines.push('');
  lines.push(`> ${(data.draft?.body || '（空）').replace(/\n/g, '\n> ')}`);
  lines.push('');

  if (data.draftHistory?.length) {
    lines.push('### 版本演进（二次入沙盘复测）');
    for (const v of data.draftHistory) {
      lines.push(
        `- **V${v.version}**「${v.draft.title || '未命名'}」终局爆雷率：${v.finalBlastRate === null ? '未推演' : `${v.finalBlastRate}%`}`,
      );
    }
    const last = data.telemetry[data.telemetry.length - 1];
    if (last?.round === 'r3_24h') {
      lines.push(`- **V${data.draftHistory.length + 1}（当前）** 终局爆雷率：${last.blastRate}%`);
    }
    lines.push('');
  }

  if (data.audit) {
    lines.push('## 三、一审·左脑合规审校结果');
    lines.push(`- **合规评分**：${data.audit.score} / 100（${data.audit.passed ? '通过' : '未通过，存在高危硬伤'}）`);
    lines.push(`- **命中语料 ID**：${data.audit.corpusRefs.join(', ') || '无'}`);
    lines.push('');
    for (const iss of data.audit.issues) {
      lines.push(`1. **[${iss.severity.toUpperCase()}｜${iss.category}]** 原文「${iss.quote}」`);
      lines.push(`   - 问题：${iss.problem}`);
      lines.push(`   - 建议：${iss.suggestion}`);
    }
    lines.push('');
  }

  if (data.telemetry.length > 0) {
    lines.push('## 四、二审·右脑舆论攻防舆情遥测');
    if (data.injectEvents.length > 0) {
      lines.push('**上帝视角注入突发变量**：');
      for (const inj of data.injectEvents) {
        lines.push(`- [${inj.atRound}] ${inj.description}`);
      }
      lines.push('');
    }
    lines.push('| 阶段 | 爆雷率 | 正向/质疑/中立占比 | 热搜词条 | 舆论焦点转移 |');
    lines.push('| :--- | :---: | :---: | :--- | :--- |');
    for (const t of data.telemetry) {
      const dist = `${Math.round(t.stanceDist.red * 100)}% / ${Math.round(t.stanceDist.blue * 100)}% / ${Math.round(t.stanceDist.neutral * 100)}%`;
      lines.push(`| ${t.label} | **${t.blastRate}%** | ${dist} | ${t.hotTopics.join(' ')} | ${t.focusShift} |`);
    }
    lines.push('');
  }

  if (data.comments.length > 0) {
    lines.push('### 代表性质询评论摘录');
    for (const c of data.comments.slice(0, 12)) {
      const name = PERSONAS[c.persona]?.name ?? c.persona;
      lines.push(`- **[${c.round}｜${name}｜👍${c.likes}｜扩散${c.infectCount}]** ${c.text}`);
    }
    lines.push('');
  }

  if (data.rewrite) {
    lines.push('## 五、三审·公关定调重写（V2）');
    if (data.rewrite.blastRateBefore !== undefined && data.rewrite.blastRateAfter !== undefined) {
      lines.push(
        `- **爆雷率逆转**：${data.rewrite.blastRateBefore}% → **${data.rewrite.blastRateAfter}%**（下降 ${data.rewrite.blastRateBefore - data.rewrite.blastRateAfter} 个百分点）`,
      );
    }
    if (data.rewrite.blastRateEvaluation) {
      lines.push(`- **复测研判**：${data.rewrite.blastRateEvaluation}`);
    }
    lines.push(`- **已化解雷点**：${data.rewrite.resolvedIssues.join('；')}`);
    lines.push(`- **引用主流价值语料**：${data.rewrite.corpusRefs.join(', ') || '无'}`);
    lines.push('');
    lines.push(`### ${data.rewrite.title}`);
    lines.push('');
    lines.push(data.rewrite.body);
    lines.push('');
  }

  if (data.receipt) {
    lines.push('## 六、人民链三审三校存证回执与词元账单');
    lines.push(`- **一审合规 Hash**：\`${data.receipt.auditHash}\``);
    lines.push(`- **二审压测 Hash**：\`${data.receipt.simulationHash}\``);
    if (data.receipt.rewriteHash) {
      lines.push(`- **三审定稿 Hash**：\`${data.receipt.rewriteHash}\``);
    }
    lines.push(`- **Merkle Root**：\`${data.receipt.merkleRoot}\``);
    lines.push(`- **模拟 TxHash**：\`${data.receipt.txHash}\``);
    lines.push(`- **签发人**：${data.receipt.signer}（${data.receipt.timestamp}）`);
    if (data.receipt.keyId) lines.push(`- **平台签发密钥指纹**：\`${data.receipt.keyId}\``);
    lines.push('- **说明**：单机 crypto 架构级模拟存证，非真实上链，不具备司法存证效力');
    if (data.bill) {
      lines.push(
        `- **词元电表总额**：¥${data.bill.total.toFixed(4)}（共 ${data.bill.tokens} 词元，算力 ¥${data.bill.computeCost.toFixed(4)} + 语料分润 ¥${data.bill.corpusRoyalty.toFixed(4)}）`,
      );
      if (data.bill.meterSource) lines.push(`- **计量来源**：${data.bill.meterSource}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function buildTokenDatasetJsonl(data: ExportReportInput): string {
  // 依据人民词元工厂「将原始素材精炼为高质量脱敏大模型词元资产」定义：
  // 仅保留可公开事实，剔除标记为「内部脱敏」的敏感条目，输出标准指令微调/评测 JSONL
  const citableFacts = data.facts
    .filter((f) => f.citable)
    .map((f) => `[${f.source}] ${f.statement}`);
  const lastTele = data.telemetry[data.telemetry.length - 1];
  const rows: Record<string, unknown>[] = [];

  if (data.draft?.body && data.audit) {
    rows.push({
      task: 'crisis_pr_compliance_audit',
      desensitized: true,
      citable_facts: citableFacts,
      input_draft: { title: data.draft.title, body: data.draft.body, channels: data.draft.channels },
      audit_score: data.audit.score,
      issues: data.audit.issues.map((i) => ({
        severity: i.severity,
        category: i.category,
        quote: i.quote,
        problem: i.problem,
        suggestion: i.suggestion,
      })),
      corpus_refs: data.audit.corpusRefs,
    });
  }

  if (data.draft?.body && data.rewrite?.body) {
    rows.push({
      task: 'crisis_pr_tone_rewrite',
      desensitized: true,
      citable_facts: citableFacts,
      input_v1: data.draft.body,
      blast_rate_v1: data.rewrite.blastRateBefore ?? lastTele?.blastRate ?? null,
      output_v2: { title: data.rewrite.title, body: data.rewrite.body },
      blast_rate_v2_est: data.rewrite.blastRateAfter ?? null,
      resolved_issues: data.rewrite.resolvedIssues,
      corpus_refs: data.rewrite.corpusRefs,
      attestation_tx: data.receipt?.txHash ?? null,
      merkle_root: data.receipt?.merkleRoot ?? null,
    });
  }

  return rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
