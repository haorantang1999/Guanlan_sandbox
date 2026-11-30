'use client';

// D8 一审 · 左脑合规审校与句级狙击标靶（AuditTarget）—— 对应人民词元工厂「查证验证」基座

import { motion } from 'framer-motion';
import { Button, EcoSeal, MonoLabel, Panel, SectionHeader, Tag } from '@/components/ui';
import { extractReplacement } from '@/lib/audit/tabooScanner';
import type { AuditIssue, AuditResult } from '@/types/sandbox';

export interface AuditTargetProps {
  audit: AuditResult;
  onApplySuggestion?: (quote: string, suggestion: string) => void;
}

const SEV_COLOR: Record<AuditIssue['severity'], string> = {
  critical: '#E5281B',
  high: '#FF7A1A',
  medium: '#F2B200',
  low: '#12A150',
};

const SEV_LABEL: Record<AuditIssue['severity'], string> = {
  critical: '致命硬伤',
  high: '高危雷区',
  medium: '中危提示',
  low: '低危优化',
};

const SEV_TONE: Record<AuditIssue['severity'], 'danger' | 'signal' | 'warn' | 'ok'> = {
  critical: 'danger',
  high: 'signal',
  medium: 'warn',
  low: 'ok',
};

const CAT_LABEL: Record<AuditIssue['category'], string> = {
  fact_conflict: '事实冲突',
  overpromise: '过度承诺',
  liability_gap: '免责/行动缺失',
  wording_risk: '措辞雷区',
};

function PixelTargetIcon({ color }: { color: string }) {
  return (
    <svg width={36} height={36} viewBox="0 0 36 36" className="pixelated shrink-0 mt-0.5" aria-hidden>
      <rect x="2" y="2" width="32" height="32" fill="none" stroke={color} strokeOpacity="0.3" strokeWidth="2" />
      <rect x="9" y="9" width="18" height="18" fill="none" stroke={color} strokeOpacity="0.6" strokeWidth="2" />
      <rect x="15" y="15" width="6" height="6" fill={color} />
    </svg>
  );
}

export default function AuditTarget({ audit, onApplySuggestion }: AuditTargetProps) {
  const { issues, score, passed, mode } = audit;
  const scoreColor = score >= 80 ? '#12A150' : score >= 50 ? '#B45309' : '#E5281B';
  const counts = issues.reduce(
    (acc, cur) => {
      acc[cur.severity] += 1;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0 },
  );

  return (
    <Panel tone="stage" className="space-y-6">
      <SectionHeader
        level={2}
        index="02-A"
        en="LEFT-BRAIN AUDIT"
        title="一审 · 左脑合规审校与句级狙击标靶"
        desc="比对已核实事实清单与雷区措辞词典，阻断事实冲突、过度承诺与甩锅官话"
        aside={
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-shell px-3 h-8 text-caption text-ink-2">
            <EcoSeal size={14} />
            <span>对应可信基座 ·</span>
            <strong className="text-ink">查证验证</strong>
          </span>
        }
      />

      {/* 总览卡 */}
      <div className="rounded-card bg-shell border border-line p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <div className="space-y-0.5">
            <MonoLabel>COMPLIANCE SCORE</MonoLabel>
            <div className="flex items-baseline tabular-nums leading-none" style={{ color: scoreColor }}>
              <span className="font-pixel text-[48px] leading-[48px] font-bold">{score}</span>
              <span className="font-pixel text-h3 font-bold text-ink-3 ml-1">/100</span>
            </div>
          </div>

          <div className="h-12 w-px bg-line hidden sm:block" />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone={passed ? 'ok' : 'danger'} size="md">
                {passed ? '一审通过' : '一审拦截 · 存在高危硬伤'}
              </Tag>
              {mode === 'local_fallback' && <Tag tone="dashed">本地规则模式</Tag>}
            </div>
            <div className="flex flex-wrap gap-3 text-caption font-bold tabular-nums">
              <span className="text-danger">致命 {counts.critical}</span>
              <span className="text-signal-deep">高危 {counts.high}</span>
              <span className="text-warn">中危 {counts.medium}</span>
              <span className="text-ok">低危 {counts.low}</span>
            </div>
          </div>
        </div>

        {audit.corpusRefs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-caption">
            <span className="text-ink-3">命中语料：</span>
            {audit.corpusRefs.map((ref) => (
              <span key={ref} className="font-mono text-caption px-2 py-0.5 rounded-chip bg-stage text-ink font-medium">
                {ref}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 逐条靶点 */}
      {issues.length === 0 ? (
        <div className="rounded-card bg-ok-soft text-ok p-6 text-center text-body font-bold">
          未发现事实冲突或高危雷区措辞，可直接进入「舆论推演」压测。
        </div>
      ) : (
        <div className="space-y-3">
          {issues.map((iss, i) => {
            const color = SEV_COLOR[iss.severity];
            const canApply = Boolean(onApplySuggestion && iss.quote && extractReplacement(iss.quote, iss.suggestion));
            return (
              <motion.article
                key={iss.id ?? i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(i * 0.04, 0.24) }}
                className="rounded-card bg-shell border border-line p-4 flex items-start gap-4"
              >
                <PixelTargetIcon color={color} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tag tone={SEV_TONE[iss.severity]}>{SEV_LABEL[iss.severity]}</Tag>
                      <Tag tone="neutral">{CAT_LABEL[iss.category] ?? iss.category}</Tag>
                      {iss.source && (
                        <Tag tone="outline">{iss.source === 'rule' ? '雷区词典' : 'LLM 语义核查'}</Tag>
                      )}
                      {iss.refIds?.map((rid) => (
                        <span
                          key={rid}
                          className="font-mono text-caption px-2 py-0.5 rounded-chip bg-stage text-ink-2"
                        >
                          溯源 {rid}
                        </span>
                      ))}
                    </div>

                    {canApply && (
                      <Button
                        size="sm"
                        variant="ink"
                        icon="check"
                        onClick={() => onApplySuggestion?.(iss.quote, iss.suggestion)}
                      >
                        采纳建议
                      </Button>
                    )}
                  </div>

                  <p className="text-body text-ink">
                    {iss.quote && (
                      <span className="inline-block bg-signal-soft text-signal-deep font-bold px-2 py-0.5 rounded-chip mr-2">
                        「{iss.quote}」
                      </span>
                    )}
                    {iss.problem}
                  </p>
                  <p className="text-body text-ok font-medium">修改建议：{iss.suggestion}</p>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
