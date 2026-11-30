'use client';

// 视效组件③：狙击标靶（Sniper Target）
// 升级：新增严重级别统计、中文类别标签、规则/LLM 来源标注、溯源 refIds 及「一键采纳替换」

import { motion } from 'framer-motion';
import { extractReplacement } from '@/lib/audit/tabooScanner';
import type { AuditIssue, AuditResult } from '@/types/sandbox';

interface Props {
  audit: AuditResult;
  onApplySuggestion?: (quote: string, suggestion: string) => void;
}

const SEVERITY_COLOR: Record<AuditIssue['severity'], string> = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#eab308',
  low: '#22c55e',
};

const SEVERITY_LABEL: Record<AuditIssue['severity'], string> = {
  critical: '致命硬伤',
  high: '高危雷区',
  medium: '中危提示',
  low: '低危优化',
};

const CATEGORY_LABEL: Record<AuditIssue['category'], string> = {
  fact_conflict: '事实冲突',
  overpromise: '过度承诺',
  liability_gap: '免责/行动缺失',
  wording_risk: '措辞雷区',
};

export default function SniperTarget({ audit, onApplySuggestion }: Props) {
  const { issues, score, passed, mode } = audit;
  const scoreColor = score >= 80 ? '#22c55e' : score >= 50 ? '#eab308' : '#ef4444';

  const counts = issues.reduce(
    (acc, cur) => {
      acc[cur.severity] += 1;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0 },
  );

  return (
    <div className="space-y-4">
      {/* 合规总览栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900/90 border border-slate-800 p-4">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <div className="text-[11px] text-slate-400">左脑合规分</div>
            <div className="text-3xl font-black tabular-nums leading-tight" style={{ color: scoreColor }}>
              {score}
              <span className="text-xs font-normal text-slate-500">/100</span>
            </div>
          </div>
          <div className="h-9 w-px bg-slate-800" />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${
                  passed
                    ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                    : 'bg-rose-950/70 text-rose-300 border-rose-500/40'
                }`}
              >
                {passed ? '✓ 一审通过' : '✕ 一审拦截 · 存在高危硬伤'}
              </span>
              {mode === 'local_fallback' && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-950/60 text-amber-300 border border-amber-500/30">
                  本地确定性规则模式
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-slate-400 tabular-nums">
              <span className="text-rose-400">致命 {counts.critical}</span>
              <span className="text-orange-400">高危 {counts.high}</span>
              <span className="text-amber-400">中危 {counts.medium}</span>
              <span className="text-emerald-400">低危 {counts.low}</span>
            </div>
          </div>
        </div>
        {audit.corpusRefs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-500">命中合规语料：</span>
            {audit.corpusRefs.map((ref) => (
              <span key={ref} className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                {ref}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 逐条狙击靶点 */}
      {issues.length === 0 ? (
        <div className="rounded-xl border border-emerald-900/60 bg-emerald-950/20 p-6 text-center text-sm text-emerald-300">
          未发现事实冲突或高危雷区措辞，可直接进入右脑推演压测。
        </div>
      ) : (
        <div className="space-y-2.5">
          {issues.map((iss, i) => {
            const color = SEVERITY_COLOR[iss.severity];
            return (
              <motion.div
                key={iss.id ?? i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 hover:border-slate-700 transition"
              >
                {/* 靶环图标 */}
                <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0 mt-0.5">
                  <circle cx="20" cy="20" r="16" fill="none" stroke={color} strokeOpacity="0.28" strokeWidth="1.5" />
                  <circle cx="20" cy="20" r="10" fill="none" stroke={color} strokeOpacity="0.55" strokeWidth="1.5" />
                  <circle cx="20" cy="20" r="4" fill={color} />
                </svg>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="text-xs px-2 py-0.5 rounded-md font-semibold"
                        style={{ background: `${color}22`, color }}
                      >
                        {SEVERITY_LABEL[iss.severity]}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                        {CATEGORY_LABEL[iss.category] ?? iss.category}
                      </span>
                      {iss.source && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-400">
                          {iss.source === 'rule' ? '雷区词典秒扫' : 'LLM语义核查'}
                        </span>
                      )}
                      {iss.refIds?.map((rid) => (
                        <span
                          key={rid}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950/60 text-sky-300 border border-sky-500/20 font-mono"
                        >
                          溯源:{rid}
                        </span>
                      ))}
                    </div>

                    {onApplySuggestion && iss.quote && extractReplacement(iss.quote, iss.suggestion) && (
                      <button
                        type="button"
                        onClick={() => onApplySuggestion(iss.quote, iss.suggestion)}
                        className="text-[11px] px-2.5 py-1 rounded-md bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/30 transition"
                      >
                        采纳建议
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-slate-100 leading-relaxed">
                    {iss.quote && (
                      <span className="inline-block bg-rose-950/70 text-rose-300 px-1.5 py-0.5 rounded mr-1.5 font-medium">
                        “{iss.quote}”
                      </span>
                    )}
                    {iss.problem}
                  </p>
                  <p className="text-xs text-emerald-300/90 leading-relaxed">
                    💡 {iss.suggestion}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
