'use client';

// 视效组件⑥（新增）：舆论研判遥测仪表盘（Telemetry Dashboard）
// 全面可视化此前未渲染的 4 大核心遥测指标：情绪时序曲线、三阵营动态占比、模拟热搜词条榜、焦点转移时间轴

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { RoundTelemetry } from '@/types/sandbox';

interface Props {
  telemetry: RoundTelemetry[];
}

export default function TelemetryDashboard({ telemetry }: Props) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const latest = telemetry[telemetry.length - 1];

  // 合并所有回合的情绪时序点（按 t 去重排序）
  const curvePoints = useMemo(() => {
    const pts: { t: number; value: number; roundLabel: string }[] = [];
    for (const r of telemetry) {
      for (const p of r.sentimentCurve ?? []) {
        pts.push({ t: p.t, value: p.value, roundLabel: r.label });
      }
    }
    return pts;
  }, [telemetry]);

  // 合并热搜词条（最新回合优先）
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

  // SVG 坐标映射
  const W = 520;
  const H = 170;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const coords = curvePoints.map((pt, i) => {
    const x =
      curvePoints.length <= 1
        ? padL + innerW / 2
        : padL + (i / (curvePoints.length - 1)) * innerW;
    // value: [-1, 1] → y: [padT + innerH, padT]
    const norm = (1 - Math.max(-1, Math.min(1, pt.value))) / 2;
    const y = padT + norm * innerH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';
  const zeroY = padT + innerH / 2;

  const redPct = Math.round((latest.stanceDist?.red ?? 0) * 100);
  const bluePct = Math.round((latest.stanceDist?.blue ?? 0) * 100);
  const neutralPct = Math.max(0, 100 - redPct - bluePct);

  const hovered = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">舆论研判官 · 全链路遥测大屏</h2>
          <p className="text-xs text-slate-400">
            实时追踪 1h 发酵 → 6h 破圈 → 24h 定调的情绪极性、阵营倒戈、热搜词条与焦点转移
          </p>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 tabular-nums">
          已完成 {telemetry.length} / 3 轮遥测
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 左：情绪极性演化曲线 + 三阵营占比（7 列） */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl bg-slate-900/75 border border-slate-800/90 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">公众情绪极性演化曲线（-1 极度负面 ~ +1 正面）</span>
              {hovered ? (
                <span className="text-xs font-mono text-rose-300 tabular-nums">
                  {hovered.roundLabel} · t={hovered.t}m · 情绪 {hovered.value.toFixed(2)}
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">悬停节点查看数值</span>
              )}
            </div>

            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
              <defs>
                <linearGradient id="sentimentFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* 水平网格线 + 零轴 */}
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
                    stroke={g.val === 0 ? 'rgba(148,163,184,0.35)' : 'rgba(148,163,184,0.12)'}
                    strokeDasharray={g.val === 0 ? '4 3' : undefined}
                  />
                  <text x={padL - 6} y={g.y + 3} textAnchor="end" fill="#64748b" fontSize="9">
                    {g.label}
                  </text>
                </g>
              ))}

              {/* 面积与折线 */}
              {areaPath && <path d={areaPath} fill="url(#sentimentFill)" />}
              {linePath && (
                <motion.path
                  d={linePath}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.7 }}
                />
              )}

              {/* 数据点 */}
              {coords.map((pt, i) => (
                <g
                  key={i}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIdx === i ? 5 : 3}
                    fill={pt.value < -0.6 ? '#ef4444' : '#f59e0b'}
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                  {(i === 0 || i === coords.length - 1 || i % 3 === 0) && (
                    <text x={pt.x} y={H - 6} textAnchor="middle" fill="#64748b" fontSize="9">
                      {pt.t >= 60 ? `${Math.round(pt.t / 60)}h` : `${pt.t}m`}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>

          {/* 三阵营占比条 */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800/90 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">当前舆论阵营占比（{latest.label}）</span>
              <div className="flex items-center gap-3 text-[11px] tabular-nums">
                <span className="text-emerald-400">支持红军 {redPct}%</span>
                <span className="text-rose-400">质疑蓝军 {bluePct}%</span>
                <span className="text-slate-400">观望中立 {neutralPct}%</span>
              </div>
            </div>
            <div className="h-3 rounded-full overflow-hidden flex bg-slate-800">
              <motion.div
                className="bg-emerald-500"
                initial={{ width: 0 }}
                animate={{ width: `${redPct}%` }}
                transition={{ duration: 0.5 }}
              />
              <motion.div
                className="bg-rose-500"
                initial={{ width: 0 }}
                animate={{ width: `${bluePct}%` }}
                transition={{ duration: 0.5 }}
              />
              <motion.div
                className="bg-slate-500"
                initial={{ width: 0 }}
                animate={{ width: `${neutralPct}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </div>
        </div>

        {/* 右：模拟热搜词条榜 + 焦点转移时间轴（5 列） */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-slate-900/75 border border-slate-800/90 p-3.5 space-y-2.5">
            <div className="text-xs font-medium text-slate-300">拟真热搜词条预警</div>
            <div className="flex flex-wrap gap-2">
              {hotTopics.map((item) => (
                <span
                  key={item.topic}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-200"
                >
                  <span
                    className={`text-[10px] font-bold px-1 rounded ${
                      item.tag === '爆'
                        ? 'bg-rose-600 text-white'
                        : item.tag === '热'
                          ? 'bg-orange-500 text-white'
                          : 'bg-sky-600 text-white'
                    }`}
                  >
                    {item.tag}
                  </span>
                  {item.topic}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/75 border border-slate-800/90 p-3.5 space-y-2.5">
            <div className="text-xs font-medium text-slate-300">舆论焦点转移路径</div>
            <div className="space-y-2">
              {telemetry.map((t) => (
                <div
                  key={t.round}
                  className="relative pl-4 border-l-2 border-slate-700 text-xs space-y-0.5"
                >
                  <span className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-rose-500" />
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">{t.label}</span>
                    <span className="font-mono text-rose-400 tabular-nums">爆雷率 {t.blastRate}%</span>
                  </div>
                  <p className="text-slate-400 leading-relaxed">{t.focusShift}</p>
                  {t.injectedEvents && t.injectedEvents.length > 0 && (
                    <div className="text-[11px] text-amber-300">
                      ⚡ 注入变量：{t.injectedEvents.join('；')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
