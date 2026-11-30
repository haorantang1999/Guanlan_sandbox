'use client';

// 视效组件①：交互式舆情感染星图（Contagion Star Map）
// 修复双圆重叠与英文截断标签 BUG；新增 replyTo 二次扩散连线、回合筛选与点击详情浮层

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { BrawlComment, RoundId, Stance } from '@/types/sandbox';

const STANCE_COLOR: Record<Stance, string> = {
  red: '#f43f5e',
  blue: '#38bdf8',
  neutral: '#94a3b8',
};

const PERSONA_META: Record<string, { label: string; stance: Stance }> = {
  peng_hua_farmer: { label: '细节较真', stance: 'blue' },
  wei_bo_warrior: { label: '微博冲塔', stance: 'blue' },
  zhihu_thinker: { label: '知乎理中客', stance: 'blue' },
  old_account_hunter: { label: '翻旧账猎手', stance: 'blue' },
  video_slicer: { label: '切片党', stance: 'blue' },
  neutral_bystander: { label: '吃瓜路人', stance: 'neutral' },
};

const ROUND_LABELS: Record<RoundId | 'all', string> = {
  all: '全部回合',
  r1_1h: '1h 发酵',
  r2_6h: '6h 破圈',
  r3_24h: '24h 定调',
};

interface Props {
  comments: BrawlComment[];
}

interface StarNode extends BrawlComment {
  x: number;
  y: number;
  r: number;
  color: string;
  label: string;
}

function layoutNodes(comments: BrawlComment[]): StarNode[] {
  const center = { x: 240, y: 215 };
  const maxR = 162;
  return comments.map((c, i) => {
    const angle = (i / Math.max(comments.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const weight = Math.min(c.infectCount + c.likes, 7000) / 7000;
    const radius = 58 + weight * (maxR - 58);
    const meta = PERSONA_META[c.persona] ?? { label: c.persona, stance: 'neutral' as Stance };
    // 强负面节点用炽红色高亮警示，普通蓝军用青蓝色，中立用银灰
    const color =
      c.sentiment <= -0.85
        ? '#f43f5e'
        : STANCE_COLOR[meta.stance];
    return {
      ...c,
      x: center.x + Math.cos(angle) * radius,
      y: center.y + Math.sin(angle) * radius,
      r: 8 + weight * 13,
      color,
      label: meta.label,
    };
  });
}

export default function ContagionStarMap({ comments }: Props) {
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
    nodes.reduce<StarNode | null>((best, cur) => (!best || cur.infectCount > best.infectCount ? cur : best), null);

  if (comments.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-6 text-slate-500 text-sm text-center">
        暂无推演数据，运行「② 红蓝推演」后展示舆情感染星图
      </div>
    );
  }

  const center = { x: 240, y: 215 };
  const totalInfect = filtered.reduce((s, c) => s + c.infectCount, 0);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-200">舆情感染星图</h3>
          <p className="text-[11px] text-slate-400 tabular-nums">
            节点 {filtered.length} · 累计模拟扩散 {totalInfect.toLocaleString()} 次（点击节点查看详情）
          </p>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
          {(['all', 'r1_1h', 'r2_6h', 'r3_24h'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoundFilter(r)}
              className={`px-2 py-0.5 text-[11px] rounded-md transition ${
                roundFilter === r
                  ? 'bg-blue-600 text-white font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {ROUND_LABELS[r]}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full flex justify-center">
        <svg viewBox="0 0 480 430" className="w-full max-w-[440px] h-auto select-none">
          {/* 雷达同心参考圈 */}
          {[70, 120, 170].map((ring) => (
            <circle
              key={ring}
              cx={center.x}
              cy={center.y}
              r={ring}
              fill="none"
              stroke="rgba(148,163,184,0.12)"
              strokeDasharray="3 4"
            />
          ))}

          {/* 中心到节点的辐射连线 */}
          {nodes.map((n) => (
            <motion.line
              key={`edge-${n.id}`}
              x1={center.x}
              y1={center.y}
              x2={n.x}
              y2={n.y}
              stroke={n.color}
              strokeWidth={selectedNode?.id === n.id ? 2 : 1}
              strokeOpacity={selectedNode?.id === n.id ? 0.75 : 0.28}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
            />
          ))}

          {/* replyTo 二次扩散盖楼连线（虚线弧） */}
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
                stroke="#f59e0b"
                strokeWidth={1.4}
                strokeDasharray="4 3"
                strokeOpacity={0.65}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.65 }}
              />
            );
          })}

          {/* 中心：企业声明 */}
          <circle cx={center.x} cy={center.y} r={24} fill="rgba(234,179,8,0.18)" />
          <circle cx={center.x} cy={center.y} r={17} fill="#eab308" />
          <text
            x={center.x}
            y={center.y + 4}
            textAnchor="middle"
            fill="#0f172a"
            fontSize="10"
            fontWeight="bold"
          >
            声明V1
          </text>

          {/* 网民节点（修复：外圈光晕 r*1.45 + 内核 r） */}
          {nodes.map((n, i) => {
            const isSelected = selectedNode?.id === n.id;
            return (
              <motion.g
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                className="cursor-pointer"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 16, delay: i * 0.04 }}
              >
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={isSelected ? n.r * 1.65 : n.r * 1.4}
                  fill={n.color}
                  fillOpacity={isSelected ? 0.32 : 0.16}
                />
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={n.r}
                  fill={n.color}
                  fillOpacity={0.92}
                  stroke={isSelected ? '#ffffff' : 'rgba(15,23,42,0.8)'}
                  strokeWidth={isSelected ? 2 : 1}
                />
                <text
                  x={n.x}
                  y={n.y - n.r - 6}
                  textAnchor="middle"
                  fill={isSelected ? '#f8fafc' : n.color}
                  fontSize="10"
                  fontWeight={isSelected ? 'bold' : 'normal'}
                >
                  {n.label}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      {/* 选中节点详情卡片 */}
      {selectedNode && (
        <div className="mt-2 rounded-lg bg-slate-900/90 border border-slate-800 p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-100">{selectedNode.label}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px]">
                {ROUND_LABELS[selectedNode.round]}
              </span>
              {selectedNode.replyTo && (
                <span className="text-[10px] text-amber-400">↳ 接力盖楼 {selectedNode.replyTo}</span>
              )}
            </div>
            <span className="text-slate-400 tabular-nums">
              👍 {selectedNode.likes.toLocaleString()} · 扩散 {selectedNode.infectCount.toLocaleString()}
            </span>
          </div>
          <p className="text-slate-200 leading-relaxed">{selectedNode.text}</p>
        </div>
      )}
    </div>
  );
}
