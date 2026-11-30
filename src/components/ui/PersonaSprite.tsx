'use client';

// Claude 像素风人物精灵（PersonaSprite）
// 14×14 硬边 SVG 像素矩阵，参照 Claude Code 经典方头短腿像素吉祥物造型，
// 为六类本土化模拟公众设计专属配色与特征配饰，支持 idle（眨眼待机）/ thinking（像素跳动+思考点）/ speaking（亮起发言）三态动画。

import type { PersonaId } from '@/types/sandbox';

export type SpriteState = 'idle' | 'thinking' | 'speaking';

interface SpritePalette {
  /** 主体色 */
  body: string;
  /** 顶部高光色 */
  hi: string;
  /** 阴影/脚部深色 */
  shade: string;
  /** 特征配饰主色 */
  acc: string;
  /** 特征配饰辅色 */
  acc2: string;
  /** 眼睛色 */
  eye: string;
  /** 徽章浅底色 */
  softBg: string;
}

export const PERSONA_PALETTE: Record<PersonaId, SpritePalette> = {
  peng_hua_farmer: {
    body: '#2747F5', // 事实核验：钴蓝 + 白方框眼镜
    hi: '#627BFF',
    shade: '#1B32B0',
    acc: '#FAFAF8',
    acc2: '#0D0D0D',
    eye: '#0D0D0D',
    softBg: '#DFE4FF',
  },
  wei_bo_warrior: {
    body: '#FF5A1F', // 情绪关切：经典词元橙 + 信号天线
    hi: '#FF8A3D',
    shade: '#C83B0B',
    acc: '#0D0D0D',
    acc2: '#FAFAF8',
    eye: '#0D0D0D',
    softBg: '#FFE6D8',
  },
  zhihu_thinker: {
    body: '#222220', // 深度建言：深炭黑 + 橙色领结
    hi: '#4A4A48',
    shade: '#0D0D0D',
    acc: '#FF5A1F',
    acc2: '#FAFAF8',
    eye: '#FAFAF8',
    softBg: '#E4E4E0',
  },
  old_account_hunter: {
    body: '#D97706', // 历史溯源：琥珀金 + 卷宗帽檐
    hi: '#F59E0B',
    shade: '#92400E',
    acc: '#0D0D0D',
    acc2: '#FFF1D6',
    eye: '#0D0D0D',
    softBg: '#FFF1D6',
  },
  video_slicer: {
    body: '#0E7490', // 焦点提炼：青靛 + 橙色取景帧角标
    hi: '#22B8CF',
    shade: '#0B4F63',
    acc: '#FF5A1F',
    acc2: '#FAFAF8',
    eye: '#0D0D0D',
    softBg: '#D8F3F8',
  },
  neutral_bystander: {
    body: '#7A7A74', // 理性观望：暖陶灰 + 轻盈耳机
    hi: '#A8A8A0',
    shade: '#4A4A48',
    acc: '#0D0D0D',
    acc2: '#FAFAF8',
    eye: '#0D0D0D',
    softBg: '#E6E6E3',
  },
};

/**
 * 每类角色的专属像素配饰（坐标基于 14×14 网格；身体位于 x=2..11, y=3..9，双耳/侧翼在 x=0..1 & x=12..13, y=5..7）
 */
function Accessory({ id, p }: { id: PersonaId; p: SpritePalette }) {
  switch (id) {
    case 'peng_hua_farmer':
      // 方形学者眼镜框 + 顶部校验角标
      return (
        <g>
          <rect x="3" y="4" width="3" height="3" fill={p.acc} />
          <rect x="8" y="4" width="3" height="3" fill={p.acc} />
          <rect x="6" y="5" width="2" height="1" fill={p.acc2} />
          <rect x="6" y="1" width="2" height="2" fill={p.acc2} />
        </g>
      );
    case 'wei_bo_warrior':
      // 头顶信号天线 + 暖白高光点
      return (
        <g>
          <rect x="6" y="0" width="2" height="1" fill="#FF5A1F" />
          <rect x="6" y="1" width="2" height="2" fill={p.acc} />
          <rect x="5" y="7" width="4" height="1" fill={p.acc2} />
        </g>
      );
    case 'zhihu_thinker':
      // 词元橙领结 + 顶部方冠
      return (
        <g>
          <rect x="4" y="2" width="6" height="1" fill={p.acc} />
          <rect x="5" y="8" width="1" height="1" fill={p.acc} />
          <rect x="8" y="8" width="1" height="1" fill={p.acc} />
          <rect x="6" y="8" width="2" height="1" fill={p.acc2} />
        </g>
      );
    case 'old_account_hunter':
      // 复古扁帽檐 + 金色徽点
      return (
        <g>
          <rect x="3" y="1" width="8" height="1" fill={p.acc} />
          <rect x="2" y="2" width="10" height="1" fill={p.acc} />
          <rect x="6" y="1" width="2" height="1" fill={p.acc2} />
        </g>
      );
    case 'video_slicer':
      // 头顶取景录制灯 + 左右取景角
      return (
        <g>
          <rect x="5" y="1" width="4" height="2" fill="#0D0D0D" />
          <rect x="6" y="1" width="2" height="1" fill={p.acc} />
          <rect x="3" y="8" width="2" height="1" fill={p.acc2} />
          <rect x="9" y="8" width="2" height="1" fill={p.acc2} />
        </g>
      );
    case 'neutral_bystander':
      // 头戴式观察耳机（左右黑色耳罩 + 头梁）
      return (
        <g>
          <rect x="3" y="1" width="8" height="1" fill={p.acc} />
          <rect x="2" y="2" width="1" height="2" fill={p.acc} />
          <rect x="11" y="2" width="1" height="2" fill={p.acc} />
          <rect x="0" y="4" width="2" height="4" fill={p.acc} />
          <rect x="12" y="4" width="2" height="4" fill={p.acc} />
        </g>
      );
  }
}

export interface PersonaSpriteProps {
  id: PersonaId;
  state?: SpriteState;
  size?: number;
  className?: string;
}

export function PersonaSprite({ id, state = 'idle', size = 56, className = '' }: PersonaSpriteProps) {
  const p = PERSONA_PALETTE[id];
  const isThinking = state === 'thinking';
  const isSpeaking = state === 'speaking';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {/* 思考中：头顶三颗交替闪烁的像素点 */}
      {isThinking && (
        <div
          aria-hidden
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-ink"
        >
          <span className="w-1.5 h-1.5 bg-signal animate-pixel-dot-1" />
          <span className="w-1.5 h-1.5 bg-signal animate-pixel-dot-2" />
          <span className="w-1.5 h-1.5 bg-signal animate-pixel-dot-3" />
        </div>
      )}

      {/* 发言中：右上像素波点提示 */}
      {isSpeaking && (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-signal border border-shell animate-blink"
        />
      )}

      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        className={`pixelated ${isThinking ? 'animate-pixel-hop' : ''}`}
        aria-hidden
      >
        {/* 地面微影 */}
        <rect x="2" y="13" width="10" height="1" fill="#0D0D0D" fillOpacity="0.12" />

        {/* Claude 风格经典宽体像素躯干 + 侧翼小手 */}
        <rect x="2" y="3" width="10" height="7" fill={p.body} />
        <rect x="2" y="3" width="10" height="1" fill={p.hi} />
        <rect x="0" y="5" width="2" height="3" fill={p.body} />
        <rect x="12" y="5" width="2" height="3" fill={p.body} />
        <rect x="2" y="9" width="10" height="1" fill={p.shade} />

        {/* Claude 风格 4 条短像素小腿 */}
        <rect x="2" y="10" width="2" height="3" fill={p.shade} />
        <rect x="5" y="10" width="1" height="3" fill={p.shade} />
        <rect x="8" y="10" width="1" height="3" fill={p.shade} />
        <rect x="10" y="10" width="2" height="3" fill={p.shade} />

        {/* 专属配饰 */}
        <Accessory id={id} p={p} />

        {/* 像素双目（待机偶发眨眼；思考时炯炯有神） */}
        <g className={state === 'idle' ? 'animate-pixel-blink' : ''}>
          <rect x="4" y="5" width="1" height="2" fill={p.eye} />
          <rect x="9" y="5" width="1" height="2" fill={p.eye} />
        </g>

        {/* 发言态：张开小像素口型 */}
        {isSpeaking && <rect x="6" y="7" width="2" height="1" fill={p.eye} />}
      </svg>
    </div>
  );
}
