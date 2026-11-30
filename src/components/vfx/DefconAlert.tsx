'use client';

// 视效组件④：DEFCON 五级舆论失控警报仪
// 把爆雷率映射为五级警报，含高危脉冲呼吸灯效与当前阶段焦点研判

import { motion } from 'framer-motion';

interface Props {
  blastRate: number;
  roundLabel?: string;
  focusShift?: string;
}

const LEVELS = [
  { min: 0, label: 'DEFCON 5', desc: '风平浪静 · 风险可控', color: '#22c55e', bg: 'rgba(34,197,94,0.12)' },
  { min: 20, label: 'DEFCON 4', desc: '轻度关注 · 存在微词', color: '#84cc16', bg: 'rgba(132,204,22,0.12)' },
  { min: 40, label: 'DEFCON 3', desc: '舆情升温 · 质疑扩散', color: '#eab308', bg: 'rgba(234,179,8,0.12)' },
  { min: 60, label: 'DEFCON 2', desc: '高危预警 · 破圈发酵', color: '#f97316', bg: 'rgba(249,115,22,0.14)' },
  { min: 80, label: 'DEFCON 1', desc: '全面失控 · 次生危机爆发', color: '#ef4444', bg: 'rgba(239,68,68,0.16)' },
];

function currentLevel(rate: number) {
  let lv = LEVELS[0];
  for (const l of LEVELS) {
    if (rate >= l.min) lv = l;
  }
  return lv;
}

export default function DefconAlert({ blastRate, roundLabel, focusShift }: Props) {
  const pct = Math.min(Math.max(Math.round(blastRate), 0), 100);
  const lv = currentLevel(pct);
  const isCritical = pct >= 60;

  return (
    <div
      className="rounded-xl border bg-slate-950/80 p-5 flex flex-col justify-between transition-colors"
      style={{
        borderColor: isCritical ? `${lv.color}66` : 'rgba(51,65,85,0.7)',
        boxShadow: isCritical ? `0 0 28px -8px ${lv.color}40` : undefined,
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full ${isCritical ? 'animate-ping' : ''}`}
              style={{ backgroundColor: lv.color }}
            />
            <span className="text-sm font-semibold text-slate-200">舆论失控警报</span>
            {roundLabel && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {roundLabel}
              </span>
            )}
          </div>
          <motion.span
            key={lv.label}
            initial={{ scale: 1.25, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-xl font-extrabold tracking-wider tabular-nums px-2.5 py-0.5 rounded-md"
            style={{ color: lv.color, backgroundColor: lv.bg }}
          >
            {lv.label}
          </motion.span>
        </div>

        {/* 核心数值 */}
        <div className="flex items-baseline justify-between mb-3">
          <div>
            <div className="text-xs text-slate-400">当前爆雷率指数</div>
            <div className="text-xs font-medium mt-0.5" style={{ color: lv.color }}>
              {lv.desc}
            </div>
          </div>
          <motion.div
            key={pct}
            initial={{ scale: 1.15 }}
            animate={{ scale: 1 }}
            className="text-5xl font-black tabular-nums leading-none"
            style={{ color: lv.color }}
          >
            {pct}
            <span className="text-xl font-bold ml-0.5 opacity-80">%</span>
          </motion.div>
        </div>

        {/* 五级战术刻度 */}
        <div className="grid grid-cols-5 gap-1.5 mb-2.5">
          {LEVELS.map((l) => {
            const active = pct >= l.min;
            return (
              <div key={l.label} className="space-y-1">
                <div
                  className="h-2 rounded-sm transition-all duration-300"
                  style={{
                    background: active ? l.color : '#1e293b',
                    opacity: active ? 1 : 0.6,
                  }}
                />
                <div className="text-[10px] text-slate-500 text-center tabular-nums">{l.min}+</div>
              </div>
            );
          })}
        </div>

        {/* 动态进度条 */}
        <div className="relative h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{
              background: `linear-gradient(90deg, #eab308 0%, ${lv.color} 100%)`,
            }}
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 75, damping: 18 }}
          />
        </div>
      </div>

      {focusShift && (
        <div className="mt-4 pt-3 border-t border-slate-800/80 text-xs text-slate-300 leading-relaxed">
          <span className="text-slate-500 font-medium">焦点研判：</span>
          {focusShift}
        </div>
      )}
    </div>
  );
}
