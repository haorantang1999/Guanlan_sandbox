'use client';

// 品牌压印立体字效（BrandWordmark）+ 像素图形（PixelMark）
// 说明：中文笔画复杂，低分辨率像素栅格会导致识别困难；改用「超粗黑体 + 词元橙硬边立体投影 + 硬件铭牌角标」
//       实现 100% 清晰可读且具工业硬件压印质感的主标。

export interface BrandWordmarkProps {
  text: string;
  /** 硬件型号铭牌，如 "GL-01" */
  code?: string;
  size?: 'md' | 'lg';
  className?: string;
}

export function BrandWordmark({ text, code = 'GL-01', size = 'lg', className = '' }: BrandWordmarkProps) {
  const isLg = size === 'lg';
  return (
    <div className={`inline-flex items-start gap-3 select-none ${className}`}>
      <div className="relative inline-block">
        {/* 底层硬边橙色立体偏移投影 */}
        <span
          aria-hidden
          className={`pointer-events-none absolute font-black tracking-tight text-signal ${
            isLg ? 'text-[56px] sm:text-[68px] leading-[1.02] translate-x-[4px] translate-y-[4px]' : 'text-[40px] leading-[1.05] translate-x-[3px] translate-y-[3px]'
          }`}
        >
          {text}
        </span>
        {/* 顶层纯黑超粗字面，带细白描边分离层次 */}
        <span
          className={`relative font-black tracking-tight text-ink ${
            isLg ? 'text-[56px] sm:text-[68px] leading-[1.02]' : 'text-[40px] leading-[1.05]'
          }`}
          style={{ WebkitTextStroke: '1px #FAFAF8', paintOrder: 'stroke fill' }}
        >
          {text}
        </span>
      </div>

      {/* 工业铭牌角标 + 像素阶梯 */}
      <div className="flex flex-col items-start gap-1.5 pt-1">
        <span className="inline-flex items-center gap-1 rounded-chip bg-ink text-ink-inv px-2 py-0.5 font-pixel text-micro font-bold tracking-wider">
          <span className="w-1.5 h-1.5 bg-signal inline-block" />
          {code}
        </span>
        <PixelMark matrix={PIXEL_STAIRS} cell={4} />
      </div>
    </div>
  );
}

/** 像素图形：由字符矩阵绘制（'#' = 实心，'o' = 橙色），用于品牌标与装饰 */
export function PixelMark({
  matrix,
  cell = 6,
  ink = '#0D0D0D',
  accent = '#FF5A1F',
  className = '',
  label,
}: {
  matrix: string[];
  cell?: number;
  ink?: string;
  accent?: string;
  className?: string;
  label?: string;
}) {
  const h = matrix.length;
  const w = Math.max(...matrix.map((r) => r.length));
  return (
    <svg
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`pixelated ${className}`}
      width={w * cell}
      height={h * cell}
      viewBox={`0 0 ${w} ${h}`}
    >
      {matrix.flatMap((row, y) =>
        row.split('').map((ch, x) =>
          ch === '#' || ch === 'o' ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={ch === 'o' ? accent : ink} />
          ) : null,
        ),
      )}
    </svg>
  );
}

/** 品牌像素标：「澜」字水波 + 橙色信号块 */
export const BRAND_MARK = [
  '..####..',
  '.#....#.',
  '#.oo...#',
  '#..oo..#',
  '#...oo.#',
  '.#....#.',
  '..####..',
];

/** 像素阶梯（参考图橙色像素台阶），用于主标与角落装饰 */
export const PIXEL_STAIRS = ['oooooo', '....oo', '...oo.', '..oo..', '.oo...', 'oo....'];
