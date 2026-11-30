'use client';

// 视效组件②：盖楼互撕（Brawl Feed Stream）
// 升级：支持回合筛选、展示被回复评论原文摘录、情绪极性指示条与突发事件高亮徽章

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { BrawlComment, RoundId } from '@/types/sandbox';

interface Props {
  comments: BrawlComment[];
}

const PERSONA_STYLE: Record<string, { label: string; badge: string; avatar: string }> = {
  peng_hua_farmer: { label: '细节较真型', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30', avatar: '细' },
  wei_bo_warrior: { label: '微博冲塔型', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30', avatar: '冲' },
  zhihu_thinker: { label: '知乎理中客', badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30', avatar: '理' },
  old_account_hunter: { label: '翻旧账猎手', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30', avatar: '旧' },
  video_slicer: { label: '切片断章党', badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30', avatar: '切' },
  neutral_bystander: { label: '中立吃瓜路人', badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30', avatar: '瓜' },
};

const ROUND_BADGE: Record<RoundId, string> = {
  r1_1h: '1h 发酵',
  r2_6h: '6h 破圈',
  r3_24h: '24h 定调',
};

export default function BrawlFeedStream({ comments }: Props) {
  const [roundFilter, setRoundFilter] = useState<RoundId | 'all'>('all');

  const commentMap = useMemo(() => new Map(comments.map((c) => [c.id, c])), [comments]);
  const filtered = useMemo(
    () => (roundFilter === 'all' ? comments : comments.filter((c) => c.round === roundFilter)),
    [comments, roundFilter],
  );

  if (comments.length === 0) {
    return (
      <div className="text-slate-500 text-sm text-center py-8">
        暂无评论流，运行推演后展示盖楼互撕
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* 筛选顶栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-400 tabular-nums">
          共捕获 <span className="text-slate-200 font-semibold">{filtered.length}</span> 条模拟网民攻防评论
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
          {(['all', 'r1_1h', 'r2_6h', 'r3_24h'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoundFilter(r)}
              className={`px-2.5 py-0.5 text-xs rounded-md transition ${
                roundFilter === r
                  ? 'bg-rose-600 text-white font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {r === 'all' ? '全部' : ROUND_BADGE[r]}
            </button>
          ))}
        </div>
      </div>

      {/* 评论流 */}
      <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
        {filtered.map((c, i) => {
          const style = PERSONA_STYLE[c.persona] ?? {
            label: c.persona,
            badge: 'bg-slate-800 text-slate-300 border-slate-700',
            avatar: '网',
          };
          const parent = c.replyTo ? commentMap.get(c.replyTo) : undefined;
          const sentimentColor =
            c.sentiment <= -0.7 ? 'text-rose-400' : c.sentiment < -0.2 ? 'text-amber-400' : 'text-slate-400';

          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.3) }}
              className={`rounded-xl p-3.5 border transition ${
                c.replyTo
                  ? 'ml-5 border-slate-800 bg-slate-900/60 border-l-2 border-l-amber-500/60'
                  : 'border-slate-800/90 bg-slate-900/90'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-[11px] font-bold text-slate-200">
                    {style.avatar}
                  </span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${style.badge}`}>
                    {style.label}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {ROUND_BADGE[c.round]}
                  </span>
                  <span className={`text-[11px] font-mono tabular-nums ${sentimentColor}`}>
                    情绪 {c.sentiment > 0 ? `+${c.sentiment.toFixed(2)}` : c.sentiment.toFixed(2)}
                  </span>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  👍 {c.likes.toLocaleString()} · 扩散 {c.infectCount.toLocaleString()}
                </span>
              </div>

              {parent && (
                <div className="mb-2 px-2.5 py-1.5 rounded bg-slate-950/70 border border-slate-800/80 text-[11px] text-slate-400 truncate">
                  ↳ 回复 <span className="text-slate-300">{PERSONA_STYLE[parent.persona]?.label ?? parent.persona}</span>：「{parent.text}」
                </div>
              )}

              {c.injectedTrigger && (
                <div className="mb-1.5 text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded px-2 py-0.5 inline-block">
                  ⚡ 突发事件刺激：{c.injectedTrigger}
                </div>
              )}

              <p className="text-sm text-slate-100 leading-relaxed">{c.text}</p>

              {c.triggers.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.triggers.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-rose-950/70 text-rose-300 border border-rose-500/30"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
