// 面板 / 区块标题 / 分割线 / 数据指标 / 提示条
import type { ReactNode } from 'react';
import { Glyph } from './Glyph';
import { MonoLabel } from './Tag';

export type PanelTone = 'stage' | 'shell' | 'ink' | 'signal';

const PANEL: Record<PanelTone, string> = {
  stage: 'bg-stage text-ink',
  shell: 'bg-shell text-ink border border-line',
  ink: 'bg-ink text-ink-inv',
  signal: 'bg-signal text-white',
};

export function Panel({
  tone = 'stage',
  className = '',
  children,
  as: As = 'div',
  id,
}: {
  tone?: PanelTone;
  className?: string;
  children: ReactNode;
  as?: 'div' | 'section' | 'article' | 'aside';
  id?: string;
}) {
  return (
    <As id={id} className={`rounded-panel p-6 ${PANEL[tone]} ${className}`}>
      {children}
    </As>
  );
}

/**
 * 区块标题：编号（像素字）+ 中文大标题（h1/h2 加粗）+ 英文等宽副标 + 描述 + 右侧操作。
 * level=1 用于页面级区块（40px/900），level=2 用于卡片（28px/800），level=3 用于小卡（20px/700）。
 */
export function SectionHeader({
  index,
  title,
  en,
  desc,
  aside,
  level = 2,
  className = '',
}: {
  index?: string;
  title: ReactNode;
  en?: string;
  desc?: ReactNode;
  aside?: ReactNode;
  level?: 1 | 2 | 3;
  className?: string;
}) {
  const T = level === 1 ? 'h2' : 'h3';
  const size = level === 1 ? 'text-h1' : level === 2 ? 'text-h2' : 'text-h3';
  return (
    <header className={`flex flex-wrap items-end justify-between gap-4 ${className}`}>
      <div className="min-w-0 space-y-2">
        {(index || en) && (
          <div className="flex items-center gap-3">
            {index && <span className="font-pixel text-caption font-bold text-signal">{index}</span>}
            {en && <MonoLabel>{en}</MonoLabel>}
          </div>
        )}
        <T className={`${size} text-ink`}>{title}</T>
        {desc && <p className="text-body text-ink-2 max-w-3xl">{desc}</p>}
      </div>
      {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
    </header>
  );
}

export function Divider({ dashed = false, className = '' }: { dashed?: boolean; className?: string }) {
  return <hr className={`border-0 border-t ${dashed ? 'border-dashed border-ink-3' : 'border-line'} ${className}`} />;
}

/**
 * 数据指标（参考图 "↑ 132% GROWTH"）：箭头 + 超大像素数字 + 单位 + 等宽标签 + 一行说明
 */
export function StatBlock({
  value,
  unit,
  label,
  desc,
  trend,
  tone = 'ink',
  size = 'lg',
  className = '',
}: {
  value: ReactNode;
  unit?: string;
  label: string;
  desc?: ReactNode;
  trend?: 'up' | 'down';
  tone?: 'ink' | 'signal' | 'ok' | 'danger' | 'cobalt';
  size?: 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const color = { ink: 'text-ink', signal: 'text-signal', ok: 'text-ok', danger: 'text-danger', cobalt: 'text-cobalt' }[tone];
  const num = { md: 'text-h2', lg: 'text-[48px] leading-[48px]', xl: 'text-display-xl' }[size];
  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className={`flex items-end gap-2 ${color}`}>
        {trend && <Glyph name={trend === 'up' ? 'arrow-up' : 'arrow-down'} size={size === 'xl' ? 38 : 26} strokeWidth={2.5} />}
        <span className={`font-pixel font-bold tabular-nums ${num}`}>{value}</span>
        {unit && <span className="font-sans text-h3 font-black pb-0.5">{unit}</span>}
      </div>
      <MonoLabel className="block">{label}</MonoLabel>
      {desc && <p className="text-caption text-ink-2 max-w-[22rem]">{desc}</p>}
    </div>
  );
}

export type CalloutTone = 'info' | 'warn' | 'danger' | 'ok' | 'live';

const CALLOUT: Record<CalloutTone, { cls: string; icon: Parameters<typeof Glyph>[0]['name'] }> = {
  info: { cls: 'bg-well text-ink', icon: 'eye' },
  warn: { cls: 'bg-warn-soft text-warn', icon: 'bolt' },
  danger: { cls: 'bg-danger-soft text-danger', icon: 'x' },
  ok: { cls: 'bg-ok-soft text-ok', icon: 'check' },
  live: { cls: 'bg-ink text-ink-inv', icon: 'refresh' },
};

/** 提示条：一行结论 + 可选操作；role 由语义决定 */
export function Callout({
  tone = 'info',
  children,
  action,
  className = '',
}: {
  tone?: CalloutTone;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const c = CALLOUT[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex items-center justify-between gap-3 rounded-card px-4 py-3 text-body font-medium ${c.cls} ${className}`}
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <Glyph name={c.icon} size={16} className={tone === 'live' ? 'animate-spin [animation-duration:2s] shrink-0' : 'shrink-0'} />
        <span className="min-w-0">{children}</span>
      </span>
      {action}
    </div>
  );
}
