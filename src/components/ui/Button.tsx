// 按钮 · 胶囊造型（参考图顶栏）：橙=主行动，黑=确认/切换，灰=次级，虚线=模拟/预留/发现
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Glyph, type GlyphName } from './Glyph';

export type ButtonVariant = 'signal' | 'ink' | 'ghost' | 'outline' | 'dashed';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT: Record<ButtonVariant, string> = {
  signal: 'bg-signal text-white hover:bg-signal-deep shadow-press',
  ink: 'bg-ink text-ink-inv hover:bg-[#262626] shadow-press',
  ghost: 'bg-well text-ink hover:bg-[#d9d9d4]',
  outline: 'bg-transparent text-ink border-[1.5px] border-ink hover:bg-ink hover:text-ink-inv',
  dashed: 'bg-transparent text-ink border-[1.5px] border-dashed border-ink hover:bg-well',
};

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-caption gap-1.5',
  md: 'h-10 px-5 text-body font-bold gap-2',
  lg: 'h-14 px-7 text-body-lg font-extrabold gap-2.5',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: GlyphName;
  iconRight?: GlyphName;
  children?: ReactNode;
}

export function Button({ variant = 'ghost', size = 'md', icon, iconRight, className = '', children, type = 'button', ...rest }: ButtonProps) {
  const iconSize = size === 'lg' ? 20 : size === 'md' ? 16 : 14;
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-full whitespace-nowrap transition-colors duration-150 disabled:opacity-35 disabled:cursor-not-allowed disabled:shadow-none ${VARIANT[variant]} ${SIZE[size]} ${className}`}
      {...rest}
    >
      {icon && <Glyph name={icon} size={iconSize} />}
      {children}
      {iconRight && <Glyph name={iconRight} size={iconSize} />}
    </button>
  );
}

/** 圆形图标按钮（参考图右上「#」与侧栏社交按钮） */
export function IconButton({
  icon,
  label,
  variant = 'ghost',
  size = 40,
  className = '',
  ...rest
}: { icon: GlyphName; label: string; variant?: ButtonVariant; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-full transition-colors duration-150 disabled:opacity-35 ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      <Glyph name={icon} size={Math.round(size * 0.42)} />
    </button>
  );
}
