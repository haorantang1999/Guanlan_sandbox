'use client';

// D13 公关定调重写与风险逆转（RewriteCompare）—— 对应人民词元工厂「人民信源底座」

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Button, EcoSeal, Glyph, MonoLabel, Panel, Tag } from '@/components/ui';
import { getCorpusByIds } from '@/lib/rag/matcher';
import type { RewriteResult } from '@/types/sandbox';

export interface RewriteCompareProps {
  rewrite: RewriteResult;
  originalDraftBody?: string;
  onAdoptAndRetest?: () => void;
  retestDisabledReason?: string;
}

export default function RewriteCompare({
  rewrite,
  originalDraftBody,
  onAdoptAndRetest,
  retestDisabledReason,
}: RewriteCompareProps) {
  const [copied, setCopied] = useState(false);

  const hasMetrics =
    typeof rewrite.blastRateBefore === 'number' && typeof rewrite.blastRateAfter === 'number';
  const before = rewrite.blastRateBefore ?? 0;
  const after = rewrite.blastRateAfter ?? 0;
  const delta = before - after;
  const reversed = hasMetrics && delta > 0;
  const citedCorpus = getCorpusByIds(rewrite.corpusRefs ?? []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${rewrite.title}\n\n${rewrite.body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // 忽略剪贴板权限异常
    }
  };

  return (
    <Panel tone="stage" className="space-y-6">
      {/* 顶部逆转带：bg-beam 光束 */}
      <div className="relative overflow-hidden rounded-panel bg-shell border border-line p-6">
        <div className="pointer-events-none absolute inset-0 bg-beam opacity-45" aria-hidden />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-pixel text-caption font-bold text-signal">02-D</span>
              <MonoLabel>RESPONSE REWRITE · V2</MonoLabel>
              {rewrite.mode === 'local_fallback' && <Tag tone="dashed">本地模板</Tag>}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-shell px-2.5 h-6 text-caption text-ink-2">
                <EcoSeal size={12} />
                <span>人民信源底座</span>
              </span>
            </div>
            <h3 className="text-h2 text-ink">{rewrite.title}</h3>
            <p className="text-caption font-bold text-ink-2">
              定调范式：真诚共情 → 坦诚事实 → 明确担责 → 长效整改
            </p>
            {rewrite.blastRateEvaluation && (
              <p className="text-body text-ink-2 pt-1">复核研判：{rewrite.blastRateEvaluation}</p>
            )}
          </div>

          {hasMetrics ? (
            <div className="flex items-center gap-4 shrink-0 rounded-card bg-shell/95 border-[1.5px] border-ink px-6 py-4">
              <div className="text-center">
                <span className="text-caption text-ink-3 block">V1 实测爆雷率</span>
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="font-pixel text-[40px] leading-[44px] font-bold text-danger tabular-nums"
                >
                  <span className="font-pixel text-[40px] leading-[44px] font-bold">{before}</span>
                  <span className="font-sans text-h3 font-black ml-0.5">%</span>
                </motion.div>
              </div>

              <div className="flex flex-col items-center">
                <Glyph
                  name="arrow-right"
                  size={24}
                  className={reversed ? 'text-ok' : 'text-warn'}
                  strokeWidth={2.2}
                />
                {reversed && (
                  <span className="font-pixel text-caption font-bold text-ok tabular-nums">-{delta}pt</span>
                )}
              </div>

              <div className="text-center">
                <span className="text-caption text-ink-3 block">V2 复核官预估</span>
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className={`font-pixel text-[40px] leading-[44px] font-bold tabular-nums ${
                    reversed ? 'text-ok' : 'text-warn'
                  }`}
                >
                  <span className="font-pixel text-[40px] leading-[44px] font-bold">{after}</span>
                  <span className="font-sans text-h3 font-black ml-0.5">%</span>
                </motion.div>
              </div>
            </div>
          ) : (
            <Tag tone="neutral" size="md">
              未获取到复测爆雷率对比
            </Tag>
          )}
        </div>
      </div>

      {/* V1 与 V2 并排对照 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {originalDraftBody && (
          <div className="rounded-card bg-well/65 border border-line p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-body font-bold text-ink-2">V1 原稿（压测前）</span>
              <span className="text-caption text-ink-3 tabular-nums">{originalDraftBody.length} 字</span>
            </div>
            <p className="text-body text-ink-3 whitespace-pre-wrap line-through decoration-danger/45">
              {originalDraftBody}
            </p>
          </div>
        )}

        <div
          className={`rounded-card bg-shell border-[1.5px] border-ink p-5 space-y-4 ${
            originalDraftBody ? '' : 'lg:col-span-2'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag tone="signal">V2 定调重构稿</Tag>
              <span className="text-caption text-ink-3 tabular-nums">{rewrite.body.length} 字</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="ghost" icon={copied ? 'check' : 'copy'} onClick={handleCopy}>
                {copied ? '已复制' : '复制 V2 稿'}
              </Button>
              {onAdoptAndRetest && (
                <Button
                  size="sm"
                  variant="signal"
                  icon="refresh"
                  onClick={onAdoptAndRetest}
                  disabled={Boolean(retestDisabledReason)}
                  title={retestDisabledReason ?? '以 V2 替换当前初稿，重新执行一审与二审验证爆雷率逆转'}
                >
                  采纳 V2 并二次入沙盘复测
                </Button>
              )}
            </div>
          </div>
          <p className="text-body-lg text-ink font-normal whitespace-pre-wrap">{rewrite.body}</p>
        </div>
      </div>

      {/* 已化解雷点 + 人民信源底座语料引用 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {rewrite.resolvedIssues.length > 0 && (
          <div className="rounded-card bg-shell border border-line p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-body font-bold text-ink">已吸收并化解的舆论雷点</h4>
              <MonoLabel>RESOLVED</MonoLabel>
            </div>
            <ul className="space-y-2 text-body text-ink-2">
              {rewrite.resolvedIssues.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Glyph name="check" size={16} className="text-ok shrink-0 mt-1" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {citedCorpus.length > 0 && (
          <div className="rounded-card bg-shell border border-line p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-body font-bold text-ink">
                人民信源底座 · 主流价值语料引用（{citedCorpus.length} 条）
              </h4>
              <MonoLabel>GROUNDING RAG</MonoLabel>
            </div>
            <div className="space-y-2.5">
              {citedCorpus.map((c) => (
                <div key={c.id} className="rounded-chip bg-stage p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-caption font-bold text-ink">{c.id}</span>
                    <span className="text-caption text-ink-3">{c.source}</span>
                  </div>
                  <p className="text-body text-ink">{c.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
