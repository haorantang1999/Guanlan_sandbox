'use client';

// 像素字：把任意文字（含中文）在小字号下栅格化，再按方块放大绘制 —— 复刻参考图 "PIXEL RISE" 的像素巨字
// 不依赖像素中文字体文件；SSR/首帧以同尺寸普通文字占位，挂载后替换为像素 SVG；读屏器读取 aria-label。

import { useEffect, useState } from 'react';

interface Run {
  x: number;
  y: number;
  w: number;
}

function rasterize(text: string, fontPx: number, weight: number, family: string, threshold: number) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const font = `${weight} ${fontPx}px ${family}`;
  ctx.font = font;
  const w = Math.max(1, Math.ceil(ctx.measureText(text).width));
  const h = Math.ceil(fontPx * 1.15);
  canvas.width = w;
  canvas.height = h;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(text, 0, h / 2 + 0.5);
  const data = ctx.getImageData(0, 0, w, h).data;
  const runs: Run[] = [];
  for (let y = 0; y < h; y++) {
    let start = -1;
    for (let x = 0; x <= w; x++) {
      const on = x < w && data[(y * w + x) * 4 + 3] > threshold;
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        runs.push({ x: start, y, w: x - start });
        start = -1;
      }
    }
  }
  return { w, h, runs };
}

export interface PixelTextProps {
  text: string;
  /** 每个像素方块的显示尺寸（px） */
  cell?: number;
  /** 栅格化字号：越小越「像素」，中文建议 12–16 */
  grid?: number;
  weight?: number;
  color?: string;
  className?: string;
  family?: string;
  /** 方块间留缝（0–0.4），增强点阵感 */
  gap?: number;
}

export function PixelText({
  text,
  cell = 6,
  grid = 14,
  weight = 900,
  color = 'currentColor',
  className = '',
  family = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif',
  gap = 0.12,
}: PixelTextProps) {
  const [shape, setShape] = useState<ReturnType<typeof rasterize>>(null);

  useEffect(() => {
    setShape(rasterize(text, grid, weight, family, 110));
  }, [text, grid, weight, family]);

  if (!shape) {
    return (
      <span className={`inline-block font-black ${className}`} style={{ fontSize: grid * cell, lineHeight: 1.15, color }}>
        {text}
      </span>
    );
  }

  const inset = gap / 2;
  return (
    <svg
      role="img"
      aria-label={text}
      className={`pixelated inline-block ${className}`}
      width={shape.w * cell}
      height={shape.h * cell}
      viewBox={`0 0 ${shape.w} ${shape.h}`}
      fill={color}
    >
      {shape.runs.map((r, i) => (
        <rect key={i} x={r.x + inset} y={r.y + inset} width={r.w - gap} height={1 - gap} />
      ))}
    </svg>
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

/** 像素阶梯（参考图 "7" 的橙色像素台阶），用于区块角落装饰 */
export const PIXEL_STAIRS = ['oooooo', '....oo', '...oo.', '..oo..', '.oo...', 'oo....'];
