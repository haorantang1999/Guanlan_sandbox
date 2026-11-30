'use client';

// D10 舆情感染图（ContagionMap）—— 浅色点阵底 SVG + 方形节点 + 虚线回复链 + 回合筛选 + 节点详情

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { MonoLabel, Panel, Segmented, Tag } from '@/components/ui';
import { PERSONAS } from '@/lib/llm/personas';
import type { BrawlComment, RoundId, Stance } from '@/types/sandbox';

export interface ContagionMapProps {
  comments: BrawlComment[];
}

const ROUND_LABELS: Record<RoundId | 'all', string> = {
  all: '全部回合',
  r1_1h: '1h 发酵',
  r2_6h: '6h 破圈',
  r3_24h: '24h 定调',
};

const SHORT_NAME: Record<string, string> = {
  peng_hua_farmer: '细节较真',
  wei_bo_warrior: '微博冲塔',
  zhihu_thinker: '知乎理中客',
  old_account_hunter: '翻旧账',
  video_slicer: '切片党',
  neutral_bystander: '吃瓜路人',
};

interface MapNode extends BrawlComment {
  x: number;
  y: number;
  size: number;
  color: string;
  label: string;
  stance: Stance;
}

const CENTER = { x: 260, y: 210 };

function layoutNodes(comments: BrawlComment[]): MapNode[] {
  const maxR = 158;
  return comments.map((c, i) => {
    const angle = (i / Math.max(comments.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const weight = Math.min(c.infectCount + c.likes, 7000) / 7000;
    const radius = 64 + weight * (maxR - 64);
    const personaDef = PERSONAS[c.persona];
    const stance: Stance = personaDef?.stance ?? 'neutral';
    // 强负面节点用词元橙高亮警示，质询网民用钴蓝，中立用暖灰
    const color = c.sentiment <= -0.85 ? '#FF5A1F' : stance === 'blue' ? '#2747F5' : '#8C8C88';
    return {
      ...c,
      x: CENTER.x + Math.cos(angle) * radius,
      y: CENTER.y + Math.sin(angle) * radius,
      size: 16 + weight * 16,
      color,
      label: SHORT_NAME[c.persona] ?? personaDef?.name ?? c.persona,
      stance,
    };
  });
}

export default function ContagionMap({ comments }: ContagionMapProps) {
  const [roundFilter, setRoundFilter] = useState<RoundId | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => (roundFilter === 'all' ? comments : comments.filter((c) => c.round === roundFilter)),
    [comments, roundFilter],
  );
  const nodes = useMemo(() => layoutNodes(filtered), [filtered]);
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const selectedNode =
    (selectedId ? nodeMap.get(selectedId) : null) ??
    nodes.reduce<MapNode | null>((best, cur) => (!best || cur.infectCount > best.infectCount ? cur : best), null);

  if (comments.length === 0) {
    return (
      <Panel tone="stage" className="flex flex-col items-center justify-center min-h-[340px] text-center space-y-2">
        <MonoLabel>CONTAGION MAP</MonoLabel>
        <p className="text-body text-ink-2">暂无推演数据，启动「舆论推演」后展示舆情感染图</p>
      </Panel>
    );
  }

  const totalInfect = filtered.reduce((s, c) => s + c.infectCount, 0);

  return (
    <Panel tone="stage" className="flex flex-col justify-between space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <MonoLabel>CONTAGION MAP</MonoLabel>
          <h3 className="text-h3 text-ink">舆情感染扩散图</h3>
          <p className="text-caption text-ink-2 tabular-nums">
            节点 {filtered.length} · 累计模拟扩散 {totalInfect.toLocaleString()} 次（点击方块查看发言）
          </p>
        </div>
        <Segmented
          size="sm"
          value={roundFilter}
          onChange={(v) => setRoundFilter(v)}
          ariaLabel="按回合筛选感染节点"
          options={(['all', 'r1_1h', 'r2_6h', 'r3_24h'] as const).map((r) => ({ value: r, label: ROUND_LABELS[r] }))}
        />
      </div>

      {/* 浅色点阵画布 */}
      <div className="rounded-card bg-shell border border-line dot-grid p-3 flex flex-col items-center">
        <svg viewBox="0 0 520 420" className="w-full max-w-[480px] h-auto select-none">
          {/* 同心参考圈 */}
          {[72, 120, 168].map((ring) => (
            <circle
              key={ring}
              cx={CENTER.x}
              cy={CENTER.y}
              r={ring}
              fill="none"
              stroke="#D6D6D1"
              strokeDasharray="3 4"
            />
          ))}

          {/* 中心到节点的辐射线 */}
          {nodes.map((n) => (
            <motion.line
              key={`edge-${n.id}`}
              x1={CENTER.x}
              y1={CENTER.y}
              x2={n.x}
              y2={n.y}
              stroke={n.color}
              strokeWidth={selectedNode?.id === n.id ? 2 : 1}
              strokeOpacity={selectedNode?.id === n.id ? 0.8 : 0.25}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35 }}
            />
          ))}

          {/* 回复盖楼虚线 */}
          {nodes.map((n) => {
            if (!n.replyTo) return null;
            const target = nodeMap.get(n.replyTo);
            if (!target) return null;
            return (
              <motion.line
                key={`reply-${n.id}-${target.id}`}
                x1={n.x}
                y1={n.y}
                x2={target.x}
                y2={target.y}
                stroke="#0D0D0D"
                strokeWidth={1.5}
                strokeDasharray="4 3"
                strokeOpacity={0.55}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.55 }}
              />
            );
          })}

          {/* 中心：企业声明 */}
          <rect
            x={CENTER.x - 24}
            y={CENTER.y - 24}
            width={48}
            height={48}
            rx={10}
            fill="#0D0D0D"
          />
          <text
            x={CENTER.x}
            y={CENTER.y + 4}
            textAnchor="middle"
            fill="#FAFAF8"
            fontSize="12"
            fontWeight="700"
          >
            声明
          </text>

          {/* 网民方形节点 */}
          {nodes.map((n, i) => {
            const isSelected = selectedNode?.id === n.id;
            const half = n.size / 2;
            return (
              <motion.g
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                className="cursor-pointer"
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.22, delay: Math.min(i * 0.03, 0.3) }}
              >
                {isSelected && (
                  <rect
                    x={n.x - half - 5}
                    y={n.y - half - 5}
                    width={n.size + 10}
                    height={n.size + 10}
                    rx={8}
                    fill="none"
                    stroke="#0D0D0D"
                    strokeWidth={2}
                    strokeDasharray="3 2"
                  />
                )}
                <rect
                  x={n.x - half}
                  y={n.y - half}
                  width={n.size}
                  height={n.size}
                  rx={5}
                  fill={n.color}
                  stroke="#FAFAF8"
                  strokeWidth={2}
                />
                <text
                  x={n.x}
                  y={n.y - half - 6}
                  textAnchor="middle"
                  fill={isSelected ? '#0D0D0D' : '#4A4A48'}
                  fontSize="12"
                  fontWeight={isSelected ? '700' : '500'}
                >
                  {n.label}
                </text>
              </motion.g>
            );
          })}
        </svg>

        {/* 图例 */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 border-t border-line w-full text-caption text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-[3px] bg-cobalt" /> 网民质疑
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-[3px] bg-signal" /> 强负面引爆（≤-0.85）
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-[3px] bg-ink-3" /> 中立路人
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-[1.5px] border-dashed border-ink" /> 盖楼接力
          </span>
        </div>
      </div>

      {/* 选中节点详情卡 */}
      {selectedNode && (
        <div className="rounded-card bg-shell border border-line p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-body font-bold text-ink">
                {PERSONAS[selectedNode.persona]?.name ?? selectedNode.label}
              </span>
              <Tag tone="neutral">{ROUND_LABELS[selectedNode.round]}</Tag>
              {selectedNode.replyTo && <Tag tone="cobalt">接力 {selectedNode.replyTo}</Tag>}
            </div>
            <span className="text-caption text-ink-2 tabular-nums">
              点赞 {selectedNode.likes.toLocaleString()} · 扩散 {selectedNode.infectCount.toLocaleString()}
            </span>
          </div>
          <p className="text-body text-ink">{selectedNode.text}</p>
        </div>
      )}
    </Panel>
  );
}
