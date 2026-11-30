import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '观澜沙盘 · 危机公关舆论攻防推演 | 人民词元工厂 × 人民链',
  description:
    '发声之前，先过沙盘。基于人民词元工厂平台、对齐人民链可信存证标准的危机公关事前推演智能体 —— 第二届全国人工智能应用创新大赛 · 人民数据 OPC 创业专项赛参赛作品',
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
