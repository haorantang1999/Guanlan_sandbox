import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '观澜沙盘 · 危机公关舆论攻防推演 | 词元工坊 × 可信存证链',
  description:
    '发声之前，先过沙盘。集词元精炼计量、权威语料定调与 Merkle 可信存证于一体的危机公关事前压力测试工作台。',
};

export const viewport: Viewport = {
  themeColor: '#E6E6E3',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
