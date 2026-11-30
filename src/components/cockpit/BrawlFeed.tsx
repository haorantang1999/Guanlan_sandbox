'use client';

// D12 多视角公众反馈推演实录（BrawlFeed）—— Claude 像素头像 + 情绪值 + 回复引用摘要 + 突发变量徽章 + 传播风险标签

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Button, Panel, PERSONA_PALETTE, PersonaSprite, SectionHeader, Segmented, Tag } from '@/components/ui';
import { PERSONAS } from '@/lib/llm/personas';
import type { BrawlComment, PersonaId, RoundId } from '@/types/sandbox';

export interface BrawlFeedProps {
  comments: BrawlComment[];
  personaFilter?: PersonaId | null;
  onClearPersonaFilter?: () => void;
}

const ROUND_LABEL: Record<RoundId, string> = {
  r1_1h: '1h 发酵期',
  r2_6h: '6h 破圈期',
  r3_24h: '24h 定调期',
};

export default function BrawlFeed({ comments, personaFilter, onClearPersonaFilter }: BrawlFeedProps) {
  const [roundFilter, setRoundFilter] = useState<RoundId | 'all'>('all');

  const commentMap = useMemo(() => new Map(comments.map((c) => [c.id, c])), [comments]);
  const filtered = useMemo(() => {
    let list = roundFilter === 'all' ? comments : comments.filter((c) => c.round === roundFilter);
    if (personaFilter) list = list.filter((c) => c.persona === personaFilter);
    return list;
  }, [comments, roundFilter, personaFilter]);

  if (comments.length === 0) {
    return (
      <Panel tone="stage" className="text-center py-10 text-body text-ink-2">
        暂无推演反馈，启动「二审舆论推演」或「一键路演回放」后实时呈现六类模拟公众发言
      </Panel>
    );
  }

  return (
    <Panel tone="stage" className="space-y-5">
      <SectionHeader
        level={2}
        index="02-C"
        en="PUBLIC FEEDBACK STREAM"
        title="二审 · 多视角公众反馈推演实录"
        desc={`共生成 ${filtered.length} 条模拟公众反馈${personaFilter ? `（已筛选：${PERSONAS[personaFilter]?.name}）` : ''}，检验关键表述在传播过程中的风险触点`}
        aside={
          <div className="flex flex-wrap items-center gap-2">
            {personaFilter && onClearPersonaFilter && (
              <Button size="sm" variant="outline" onClick={onClearPersonaFilter}>
                显示全部角色
              </Button>
            )}
            <Segmented
              size="sm"
              value={roundFilter}
              onChange={(v) => setRoundFilter(v)}
              ariaLabel="按回合筛选反馈"
              options={[
                { value: 'all', label: '全部' },
                { value: 'r1_1h', label: ROUND_LABEL.r1_1h },
                { value: 'r2_6h', label: ROUND_LABEL.r2_6h },
                { value: 'r3_24h', label: ROUND_LABEL.r3_24h },
              ]}
            />
          </div>
        }
      />

      <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1 scrollbar-thin">
        {filtered.map((c, i) => {
          const personaDef = PERSONAS[c.persona];
          const personaName = personaDef?.name ?? c.persona;
          const pal = PERSONA_PALETTE[c.persona];
          const parent = c.replyTo ? commentMap.get(c.replyTo) : undefined;
          const sentimentColor =
            c.sentiment <= -0.7 ? 'text-danger' : c.sentiment < -0.2 ? 'text-warn' : 'text-ink-2';

          return (
            <motion.article
              key={c.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: Math.min(i * 0.025, 0.25) }}
              className={`rounded-card bg-shell border border-line p-4 space-y-2.5 ${
                c.replyTo ? 'ml-6 border-l-[3px] border-l-cobalt' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="w-9 h-9 rounded-chip border border-line flex items-center justify-center shrink-0"
                    style={{ backgroundColor: pal?.softBg ?? '#E6E6E3' }}
                  >
                    <PersonaSprite id={c.persona} state="idle" size={30} />
                  </span>
                  <span className="text-body font-bold text-ink">{personaName}</span>
                  <Tag tone={personaDef?.stance === 'neutral' ? 'neutral' : 'cobalt'}>{ROUND_LABEL[c.round]}</Tag>
                  <span className={`font-mono text-caption font-bold tabular-nums ${sentimentColor}`}>
                    情绪 {c.sentiment > 0 ? `+${c.sentiment.toFixed(2)}` : c.sentiment.toFixed(2)}
                  </span>
                </div>
                <span className="text-caption text-ink-2 tabular-nums">
                  认同 {c.likes.toLocaleString()} · 扩散 {c.infectCount.toLocaleString()}
                </span>
              </div>

              {parent && (
                <div className="rounded-chip bg-stage px-3 py-2 text-caption text-ink-2 truncate">
                  回应 <span className="font-bold text-ink">{PERSONAS[parent.persona]?.name ?? parent.persona}</span>
                  ：「{parent.text}」
                </div>
              )}

              {c.injectedTrigger && (
                <div>
                  <Tag tone="warn">突发情境触发：{c.injectedTrigger}</Tag>
                </div>
              )}

              <p className="text-body-lg text-ink font-normal">{c.text}</p>

              {c.triggers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {c.triggers.map((t) => (
                    <Tag key={t} tone="neutral">
                      #{t}
                    </Tag>
                  ))}
                </div>
              )}
            </motion.article>
          );
        })}
      </div>
    </Panel>
  );
}
