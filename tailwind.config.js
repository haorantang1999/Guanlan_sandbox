/** @type {import('tailwindcss').Config} */
// 观澜沙盘 · 「词元工业」设计令牌（与 design/01_设计落款.md 一一对应，改动须同步文档）
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#E6E6E3', // 页面底色（外框之外）
        shell: '#FAFAF8', // 白色圆角外壳
        stage: '#EFEFEC', // 内容舞台 / 面板
        well: '#E4E4E0', // 未激活胶囊 / 输入框底
        line: { DEFAULT: '#D6D6D1', strong: '#0D0D0D' },
        ink: { DEFAULT: '#0D0D0D', 2: '#4A4A48', 3: '#8C8C88', inv: '#FAFAF8' },
        signal: { DEFAULT: '#FF5A1F', 2: '#FF8A3D', soft: '#FFE6D8', deep: '#E0440D' }, // 词元橙 = 回应方 / 主行动
        cobalt: { DEFAULT: '#2747F5', soft: '#DFE4FF' }, // 质询网民
        risk: { 1: '#12A150', 2: '#8DB600', 3: '#F2B200', 4: '#FF7A1A', 5: '#E5281B' },
        ok: { DEFAULT: '#12A150', soft: '#DDF3E6' },
        warn: { DEFAULT: '#B45309', soft: '#FFF1D6' },
        danger: { DEFAULT: '#E5281B', soft: '#FDE2DF' },
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"HarmonyOS Sans SC"', '"Microsoft YaHei"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        pixel: ['Silkscreen', '"PingFang SC"', '"Microsoft YaHei"', 'monospace'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'Consolas', 'monospace'],
      },
      fontSize: {
        // [字号, { 行高, 字重, 字距 }] —— 字号越大字重越重（≥20px ≥700，≥28px ≥800）
        micro: ['11px', { lineHeight: '16px', letterSpacing: '0.12em', fontWeight: '500' }],
        caption: ['12px', { lineHeight: '18px', fontWeight: '500' }],
        body: ['14px', { lineHeight: '24px', fontWeight: '400' }],
        'body-lg': ['16px', { lineHeight: '28px', fontWeight: '500' }],
        h3: ['20px', { lineHeight: '28px', fontWeight: '700' }],
        h2: ['28px', { lineHeight: '36px', letterSpacing: '-0.01em', fontWeight: '800' }],
        h1: ['40px', { lineHeight: '46px', letterSpacing: '-0.02em', fontWeight: '900' }],
        display: ['64px', { lineHeight: '68px', letterSpacing: '-0.03em', fontWeight: '900' }],
        'display-xl': ['96px', { lineHeight: '88px', letterSpacing: '0', fontWeight: '700' }],
      },
      borderRadius: {
        chip: '8px',
        card: '16px',
        panel: '24px',
        shell: '32px',
      },
      boxShadow: {
        shell: '0 40px 90px -50px rgba(13,13,13,0.45)',
        lift: '0 12px 30px -18px rgba(13,13,13,0.35)',
        press: 'inset 0 -2px 0 rgba(0,0,0,0.18)',
      },
      backgroundImage: {
        beam: 'linear-gradient(118deg, transparent 38%, rgba(255,90,31,0.95) 52%, rgba(255,154,82,0.55) 63%, transparent 78%)',
        'signal-grad': 'linear-gradient(135deg, #FF5A1F 0%, #FF8A3D 100%)',
        'ink-grad': 'linear-gradient(135deg, #0D0D0D 55%, #FF5A1F 140%)',
      },
      keyframes: {
        blink: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.25' } },
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
      },
      animation: {
        blink: 'blink 1.2s steps(2, end) infinite',
        marquee: 'marquee 40s linear infinite',
      },
    },
  },
  plugins: [],
};
