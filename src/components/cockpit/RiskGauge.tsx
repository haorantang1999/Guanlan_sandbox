'use client';

// D9 舆论风险仪（RiskGauge）—— 爆雷率像素超大数 + 风险五级色阶 + 20 段像素计量条 + 焦点研判

import { motion } from 'framer-motion';
import { MonoLabel, Panel, RISK_LEVELS, riskOf, SegmentMeter, Tag } from '@/components/ui';

export interface RiskGaugeProps {
  blastRate: number;
  roundLabel?: string;
  focusShift?: string;
}

export default function RiskGauge({ blastRate, roundLabel, focusShift }: RiskGaugeProps) {
  const pct = Math.min(Math.max(Math.round(blastRate), 0), 100);
  const lv = riskOf(pct);

  return (
    <Panel tone="stage" className="flex flex-col justify-between h-full space-y-6">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <MonoLabel>BLAST RATE · RISK GAUGE</MonoLabel>
            <h3 className="text-h3 text-ink">舆论失控风险仪</h3>
          </div>
          <div className="flex items-center gap-2">
            {roundLabel && <Tag tone="ink">{roundLabel}</Tag>}
            <Tag tone={lv.level >= 4 ? 'danger' : lv.level === 3 ? 'warn' : 'ok'}>
              {lv.level} 级 · {lv.name}
            </Tag>
          </div>
        </div>

        {/* 核心像素大数 */}
        <div className="flex items-end justify-between gap-4 bg-shell rounded-card p-5 border border-line">
          <div className="space-y-1.5">
            <span className="text-caption text-ink-3 block">当前爆雷率指数</span>
            <p className="text-h3" style={{ color: lv.color }}>
              {lv.name}
            </p>
            <p className="text-caption text-ink-2">{lv.desc}</p>
          </div>
          <motion.div
            key={pct}
            initial={{ scale: 1.08, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            className="flex items-baseline tabular-nums leading-none shrink-0"
            style={{ color: lv.color }}
          >
            <span className="font-pixel text-[72px] sm:text-display-xl font-bold">{pct}</span>
            <span className="font-sans text-h2 font-black ml-1">%</span>
          </motion.div>
        </div>

        {/* 20 段像素分段计量条 + 五级刻度 */}
        <div className="space-y-2.5">
          <SegmentMeter value={pct} segments={20} colorMode="risk" height={16} label={`当前爆雷率 ${pct}%`} />
          <div className="grid grid-cols-5 gap-1">
            {RISK_LEVELS.map((r) => {
              const active = lv.level === r.level;
              return (
                <div key={r.level} className="text-center">
                  <span
                    className={`text-caption tabular-nums block ${active ? 'font-bold text-ink' : 'text-ink-3'}`}
                  >
                    {r.name}
                  </span>
                  <span className="font-mono text-micro text-ink-3 tabular-nums">{r.min}+</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {focusShift && (
        <div className="pt-4 border-t border-line space-y-1">
          <MonoLabel>FOCUS SHIFT</MonoLabel>
          <p className="text-body text-ink-2">{focusShift}</p>
        </div>
      )}
    </Panel>
  );
}
