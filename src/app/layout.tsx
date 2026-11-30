import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '观澜沙盘 · 危机公关红蓝对抗推演系统',
  description: '事前推演舆情、防止次生危机 — 人民数据 OPC 创业专项赛参赛作品',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="tactical-grid">{children}</body>
    </html>
  );
}
