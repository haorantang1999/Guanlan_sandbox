// 标签 / 数据标签 / 括号计数器 / 状态点
import type { ReactNode } from 'react';

export type Tone = 'neutral' | 'ink' | 'signal' | 'cobalt' | 'ok' | 'warn' | 'danger' | 'outline' | 'dashed';

const TONE: Record<Tone, string> = {
  neutral: 'bg-well text-ink-2',
  ink: 'bg-ink text-ink-inv',
  signal: 'bg-signal-soft text-signal-deep',
  cobalt: 'bg-cobalt-soft text-cobalt',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  outline: 'border border-ink text-ink',
  dashed: 'border border-dashed border-ink-2 text-ink-2',
};

/** 标签：中文最小 12px（caption），md 为 14px */
export function Tag({
  tone = 'neutral',
  size = 'sm',
  children,
  className = '',
  title,
}: {
  tone?: Tone;
  size?: 'sm' | 'md';
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full whitespace-nowrap font-medium ${
        size === 'sm' ? 'h-6 px-2.5 text-caption' : 'h-8 px-3.5 text-body font-bold'
      } ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** 等宽大写数据标签（参考图 "NOW AVAILABLE" 风格）；仅用于英文/数字，中文请用 caption */
export function MonoLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`font-mono text-micro uppercase text-ink-3 ${className}`}>{children}</span>;
}

/** 括号计数器（参考图 "[1/3]"） */
export function Bracket({ current, total, className = '' }: { current: number; total: number; className?: string }) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <span className={`font-mono text-caption font-bold tabular-nums text-ink-2 ${className}`}>
      [{pad(current)}/{pad(total)}]
    </span>
  );
}

/** 状态点：live 时方波闪烁（像素感，不用柔和呼吸） */
export function StatusDot({ tone = 'ok', live = false }: { tone?: 'ok' | 'signal' | 'danger' | 'idle'; live?: boolean }) {
  const color = { ok: 'bg-ok', signal: 'bg-signal', danger: 'bg-danger', idle: 'bg-ink-3' }[tone];
  return <span className={`inline-block w-2 h-2 ${color} ${live ? 'animate-blink' : ''}`} aria-hidden />;
}
