// 像素分段计量条 + 风险等级（爆雷率 0-100 → 5 级）
export interface RiskLevel {
  level: 1 | 2 | 3 | 4 | 5;
  min: number;
  name: string;
  desc: string;
  color: string;
}

/** 五级舆论风险（颜色与 tailwind risk.1-5 一致） */
export const RISK_LEVELS: RiskLevel[] = [
  { level: 1, min: 0, name: '平稳', desc: '风险可控 · 基本无次生舆情', color: '#12A150' },
  { level: 2, min: 20, name: '关注', desc: '存在微词 · 需持续观察', color: '#8DB600' },
  { level: 3, min: 40, name: '升温', desc: '质疑扩散 · 建议修改措辞', color: '#F2B200' },
  { level: 4, min: 60, name: '高危', desc: '破圈发酵 · 不建议发布', color: '#FF7A1A' },
  { level: 5, min: 80, name: '失控', desc: '次生危机爆发 · 禁止发布', color: '#E5281B' },
];

export function riskOf(rate: number): RiskLevel {
  const r = Math.max(0, Math.min(100, rate));
  return [...RISK_LEVELS].reverse().find((l) => r >= l.min) ?? RISK_LEVELS[0];
}

/**
 * 像素分段计量条：N 个方块，按值点亮；colorMode=risk 时每块按自身位置取风险色。
 */
export function SegmentMeter({
  value,
  segments = 20,
  colorMode = 'risk',
  height = 14,
  className = '',
  label,
}: {
  value: number;
  segments?: number;
  colorMode?: 'risk' | 'signal' | 'ink';
  height?: number;
  className?: string;
  label?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  const lit = Math.round((v / 100) * segments);
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
      className={`flex gap-[3px] ${className}`}
      style={{ height }}
    >
      {Array.from({ length: segments }, (_, i) => {
        const on = i < lit;
        const pos = ((i + 0.5) / segments) * 100;
        const color =
          colorMode === 'risk' ? riskOf(pos).color : colorMode === 'signal' ? '#FF5A1F' : '#0D0D0D';
        return (
          <span
            key={i}
            className="flex-1 transition-colors duration-200"
            style={{ background: on ? color : '#D6D6D1' }}
          />
        );
      })}
    </div>
  );
}
