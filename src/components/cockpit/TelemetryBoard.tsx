'use client';

// D11 研判遥测板（TelemetryBoard）—— 情绪极性折线 + 正反中立阵营条 + 热搜词条 + 1h→6h→24h 焦点时间轴

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Bracket, MonoLabel, Panel, SectionHeader, Tag } from '@/components/ui';
import type { RoundTelemetry } from '@/types/sandbox';

export interface TelemetryBoardProps {
  telemetry: RoundTelemetry[];
}

export default function TelemetryBoard({ telemetry }: TelemetryBoardProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const latest = telemetry[telemetry.length - 1];

  const curvePoints = useMemo(() => {
    const pts: { t: number; value: number; roundLabel: string }[] = [];
    for (const r of telemetry) {
      for (const p of r.sentimentCurve ?? []) {
        pts.push({ t: p.t, value: p.value, roundLabel: r.label });
      }
    }
    return pts;
  }, [telemetry]);

  const hotTopics = useMemo(() => {
    const list: { topic: string; roundLabel: string; tag: '爆' | '热' | '新' }[] = [];
    const seen = new Set<string>();
    const reversed = [...telemetry].reverse();
    reversed.forEach((r, rIdx) => {
      (r.hotTopics ?? []).forEach((t, tIdx) => {
        if (seen.has(t)) return;
        seen.add(t);
        const tag = rIdx === 0 && tIdx === 0 ? '爆' : rIdx === 0 ? '热' : '新';
        list.push({ topic: t, roundLabel: r.label, tag });
      });
    });
    return list.slice(0, 8);
  }, [telemetry]);

  if (!latest) return null;

  const W = 540;
  const H = 180;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const zeroY = padT + innerH / 2;

  const coords = curvePoints.map((pt, i) => {
    const x = curvePoints.length <= 1 ? padL + innerW / 2 : padL + (i / (curvePoints.length - 1)) * innerW;
    const norm = (1 - Math.max(-1, Math.min(1, pt.value))) / 2;
    const y = padT + norm * innerH;
    return { ...pt, x, y };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`
      : '';

  const redPct = Math.round((latest.stanceDist?.red ?? 0) * 100);
  const bluePct = Math.round((latest.stanceDist?.blue ?? 0) * 100);
  const neutralPct = Math.max(0, 100 - redPct - bluePct);
  const hovered = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <Panel tone="stage" className="space-y-6">
      <SectionHeader
        level={2}
        index="02-B"
        en="TELEMETRY BOARD"
        title="舆论研判官 · 全链路遥测"
        desc="追踪 1h 发酵 → 6h 破圈 → 24h 定调的情绪极性、阵营倒戈、模拟热搜词条与焦点转移"
        aside={
          <Tag tone="ink">
            已完成 {telemetry.length} / 3 轮
          </Tag>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 左：情绪曲线 + 阵营分布（7 栏） */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-card bg-shell border border-line p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-body font-bold text-ink">公众情绪极性演化（-1.0 ~ +1.0）</span>
              {hovered ? (
                <span className="font-mono text-caption font-bold text-signal tabular-nums">
                  {hovered.roundLabel} · t={hovered.t}m · {hovered.value.toFixed(2)}
                </span>
              ) : (
                <span className="text-caption text-ink-3">悬停节点读数</span>
              )}
            </div>

            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
              <defs>
                <linearGradient id="tokenNegativeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF5A1F" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#FF5A1F" stopOpacity="0.04" />
                </linearGradient>
              </defs>

              {[
                { val: 1, y: padT, label: '+1.0' },
                { val: 0, y: zeroY, label: '0.0' },
                { val: -1, y: padT + innerH, label: '-1.0' },
              ].map((g) => (
                <g key={g.val}>
                  <line
                    x1={padL}
                    y1={g.y}
                    x2={W - padR}
                    y2={g.y}
                    stroke={g.val === 0 ? '#0D0D0D' : '#D6D6D1'}
                    strokeOpacity={g.val === 0 ? 0.35 : 0.9}
                    strokeDasharray={g.val === 0 ? '4 3' : undefined}
                  />
                  <text x={padL - 8} y={g.y + 4} textAnchor="end" fill="#8C8C88" fontSize="11" className="font-mono">
                    {g.label}
                  </text>
                </g>
              ))}

              {areaPath && <path d={areaPath} fill="url(#tokenNegativeFill)" />}
              {linePath && (
                <motion.path
                  d={linePath}
                  fill="none"
                  stroke="#0D0D0D"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6 }}
                />
              )}

              {coords.map((pt, i) => (
                <g
                  key={`${pt.t}-${i}`}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={pt.x - (hoveredIdx === i ? 5 : 3.5)}
                    y={pt.y - (hoveredIdx === i ? 5 : 3.5)}
                    width={hoveredIdx === i ? 10 : 7}
                    height={hoveredIdx === i ? 10 : 7}
                    rx={1.5}
                    fill={pt.value <= -0.6 ? '#FF5A1F' : '#0D0D0D'}
                    stroke="#FAFAF8"
                    strokeWidth="1.5"
                  />
                  {(i === 0 || i === coords.length - 1 || i % 3 === 0) && (
                    <text x={pt.x} y={H - 6} textAnchor="middle" fill="#8C8C88" fontSize="11" className="font-mono">
                      {pt.t}m
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>

          {/* 阵营比例条 */}
          <div className="rounded-card bg-shell border border-line p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-body font-bold text-ink">阵营分布（{latest.label}）</span>
              <div className="flex flex-wrap items-center gap-3 text-caption font-bold tabular-nums">
                <span className="text-signal">正向认可 {redPct}%</span>
                <span className="text-cobalt">审慎质询 {bluePct}%</span>
                <span className="text-ink-3">理性观望 {neutralPct}%</span>
              </div>
            </div>
            <div className="h-4 rounded-full overflow-hidden flex bg-well">
              <div className="bg-signal transition-all duration-300" style={{ width: `${redPct}%` }} />
              <div className="bg-cobalt transition-all duration-300" style={{ width: `${bluePct}%` }} />
              <div className="bg-ink-3 transition-all duration-300" style={{ width: `${neutralPct}%` }} />
            </div>
          </div>
        </div>

        {/* 右：模拟热搜词条 + 焦点时间轴（5 栏） */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-card bg-shell border border-line p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-body font-bold text-ink">模拟热搜词条</span>
              <MonoLabel>HOT TOPICS</MonoLabel>
            </div>
            <ul className="space-y-2">
              {hotTopics.map((item, idx) => (
                <li
                  key={item.topic}
                  className="flex items-center justify-between gap-2 py-1.5 border-b border-line last:border-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-pixel text-caption font-bold text-ink-3 w-5 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-body font-medium text-ink truncate">{item.topic}</span>
                  </div>
                  <Tag tone={item.tag === '爆' ? 'danger' : item.tag === '热' ? 'signal' : 'neutral'}>{item.tag}</Tag>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-card bg-shell border border-line p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-body font-bold text-ink">焦点转移路径</span>
              <MonoLabel>TIMELINE</MonoLabel>
            </div>
            <ol className="space-y-3">
              {telemetry.map((r, i) => (
                <li key={r.round} className="space-y-1 pb-3 border-b border-line last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bracket current={i + 1} total={3} />
                      <span className="text-caption font-bold text-ink">{r.label}</span>
                    </div>
                    <span className="font-mono text-caption font-bold text-signal tabular-nums">{r.blastRate}%</span>
                  </div>
                  <p className="text-body text-ink-2">{r.focusShift}</p>
                  {r.injectedEvents && r.injectedEvents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {r.injectedEvents.map((ev) => (
                        <Tag key={ev} tone="warn">
                          突发变量：{ev}
                        </Tag>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </Panel>
  );
}
