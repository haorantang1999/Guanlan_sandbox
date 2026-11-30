'use client';

// 视效组件⑤：红绿逆转 + V1/V2 并排对照 + 主流价值语料溯源
// 修复：彻底移除硬编码 86→12 假数据，真实渲染复测前/后爆雷率与语料引用

import { useState } from 'react';
import { motion } from 'framer-motion';
import { getCorpusByIds } from '@/lib/rag/matcher';
import type { RewriteResult } from '@/types/sandbox';

interface Props {
  rewrite: RewriteResult;
  originalDraftBody?: string;
  /** 采纳 V2 并二次入沙盘复测 */
  onAdoptAndRetest?: () => void;
  /** 复测不可用时的原因（存在则禁用按钮） */
  retestDisabledReason?: string;
}

export default function RedGreenReversal({ rewrite, originalDraftBody, onAdoptAndRetest, retestDisabledReason }: Props) {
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
    <div className="rounded-xl border border-emerald-500/30 bg-slate-950/85 p-5 space-y-5 shadow-[0_0_32px_-12px_rgba(16,185,129,0.25)]">
      {/* 顶栏：爆雷率逆转大屏 */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40">
              红军定调重写 · V2
            </span>
            <span className="text-xs text-slate-400">真诚共情 → 坦诚事实 → 明确担责 → 长效整改</span>
          </div>
          <h3 className="text-lg font-bold text-slate-100 mt-1.5">{rewrite.title}</h3>
          {rewrite.blastRateEvaluation && (
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              复测研判：{rewrite.blastRateEvaluation}
            </p>
          )}
        </div>

        {hasMetrics ? (
          <div className="flex items-center gap-4 shrink-0 bg-slate-900/90 border border-slate-800 rounded-xl px-5 py-3">
            <div className="text-center">
              <div className="text-[11px] text-slate-500">V1 爆雷率</div>
              <motion.div
                className="text-3xl font-black tabular-nums text-rose-500"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {before}%
              </motion.div>
            </div>
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="flex flex-col items-center"
            >
              <span className={`text-xl font-bold ${reversed ? 'text-emerald-400' : 'text-amber-400'}`}>
                {reversed ? '↘' : '→'}
              </span>
              {reversed && (
                <span className="text-[10px] font-bold text-emerald-400 tabular-nums">-{delta}pt</span>
              )}
            </motion.div>
            <div className="text-center">
              <div className="text-[11px] text-slate-500">V2 预估（复核官）</div>
              <motion.div
                className="text-3xl font-black tabular-nums"
                style={{ color: reversed ? '#22c55e' : '#f59e0b' }}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                {after}%
              </motion.div>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-500 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2">
            未获取到复测爆雷率对比
          </div>
        )}
      </div>

      {/* V1 原稿 vs V2 定调稿并排对照 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {originalDraftBody && (
          <div className="rounded-xl border border-rose-900/40 bg-rose-950/10 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-400">V1 原稿（压测前）</span>
              <span className="text-[11px] text-slate-500 tabular-nums">{originalDraftBody.length} 字</span>
            </div>
            <p className="text-sm text-slate-400 whitespace-pre-wrap leading-relaxed line-through decoration-rose-500/40">
              {originalDraftBody}
            </p>
          </div>
        )}

        <div
          className={`rounded-xl border border-emerald-800/50 bg-emerald-950/15 p-4 space-y-2 ${
            originalDraftBody ? '' : 'lg:col-span-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-emerald-400">V2 红军定调稿（推荐发布）</span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 tabular-nums">{rewrite.body.length} 字</span>
              {onAdoptAndRetest && (
                <button
                  type="button"
                  onClick={onAdoptAndRetest}
                  disabled={Boolean(retestDisabledReason)}
                  title={retestDisabledReason ?? '以 V2 替换当前初稿，重新执行一审 + 二审，用真实推演验证爆雷率逆转'}
                  className="text-[11px] px-2.5 py-1 rounded-md bg-blue-600/25 hover:bg-blue-600/40 disabled:opacity-40 disabled:cursor-not-allowed text-blue-200 border border-blue-500/40 transition"
                >
                  ↻ 采纳 V2 并二次入沙盘复测
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                className="text-[11px] px-2.5 py-1 rounded-md bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/30 transition"
              >
                {copied ? '✓ 已复制' : '复制 V2 稿'}
              </button>
            </div>
          </div>
          <p className="text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">{rewrite.body}</p>
        </div>
      </div>

      {/* 已化解雷点 + 主流价值语料引用 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
        {rewrite.resolvedIssues.length > 0 && (
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-slate-300">已吸收并化解的蓝军雷点</div>
            <ul className="space-y-1 text-xs text-slate-300">
              {rewrite.resolvedIssues.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-emerald-400 mt-0.5">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {citedCorpus.length > 0 && (
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-slate-300">
              RAG 引用的主流价值与表述规范语料（{citedCorpus.length} 条）
            </div>
            <div className="space-y-1.5">
              {citedCorpus.map((c) => (
                <div key={c.id} className="text-xs text-slate-400 leading-relaxed">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 mr-1.5">
                    {c.id}
                  </span>
                  <span className="text-slate-200">{c.text}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
