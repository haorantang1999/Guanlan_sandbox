// 表单控件：标签 / 单行输入 / 多行输入 / 选择 / 分段切换 / 可选胶囊
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const FIELD =
  'w-full bg-well text-ink placeholder:text-ink-3 rounded-card border border-transparent px-4 transition-colors focus:outline-none focus:border-ink focus:bg-shell disabled:opacity-50';

export function FieldLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2 mb-2">
      <span className="text-caption font-bold text-ink">{children}</span>
      {hint && <span className="text-caption text-ink-3 tabular-nums">{hint}</span>}
    </div>
  );
}

export function TextInput({
  className = '',
  inputSize = 'md',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { inputSize?: 'md' | 'lg' }) {
  return <input className={`${FIELD} ${inputSize === 'lg' ? 'h-14 text-h3' : 'h-11 text-body'} ${className}`} {...rest} />;
}

export function TextArea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${FIELD} py-3 text-body-lg font-normal leading-[28px] resize-y scrollbar-thin ${className}`} {...rest} />;
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${FIELD} h-10 w-auto pr-8 text-caption font-bold rounded-full ${className}`} {...rest}>
      {children}
    </select>
  );
}

/** 分段切换：黑底胶囊组，选中项白字（参考图 NEWS 黑胶囊）或橙色 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  accent = 'ink',
  size = 'md',
  disabled,
  ariaLabel,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  accent?: 'ink' | 'signal';
  size?: 'sm' | 'md';
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="inline-flex items-center gap-1 rounded-full bg-well p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`rounded-full whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed ${
              size === 'sm' ? 'h-7 px-3 text-caption' : 'h-9 px-4 text-caption font-bold'
            } ${
              active
                ? accent === 'signal'
                  ? 'bg-signal text-white'
                  : 'bg-ink text-ink-inv'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** 可选胶囊（多选：渠道 / 突发变量） */
export function ToggleChip({
  selected,
  onClick,
  children,
  disabled,
  title,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`h-8 px-3.5 rounded-full text-caption font-medium transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed ${
        selected ? 'bg-ink text-ink-inv' : 'bg-transparent border border-line text-ink-2 hover:border-ink hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}
