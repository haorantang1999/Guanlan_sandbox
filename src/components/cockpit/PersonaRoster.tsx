'use client';

// D19 六类本土化模拟公众角色卡与推演实况舞台（PersonaRoster）
// 视觉：Claude 像素风人物精灵 + 阶梯式像素思考动画 + 发言气泡弹入动效 + 三轮推演时间轴
// 文案：全量克制专业，契合公共传播与社会治理评审标准

import { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bracket,
  Button,
  MonoLabel,
  Panel,
  PERSONA_PALETTE,
  PersonaSprite,
  SectionHeader,
  StatusDot,
  Tag,
  type SpriteState,
} from '@/components/ui';
import { DEFAULT_PERSONA_MIX, PERSONAS } from '@/lib/llm/personas';
import { ROUND_META, ROUND_ORDER, type BrawlComment, type PersonaId, type RoundId, type RoundTelemetry } from '@/types/sandbox';

export interface PersonaRosterProps {
  comments: BrawlComment[];
  telemetry: RoundTelemetry[];
  simulating: boolean;
  streamingText?: string;
  selectedPersona: PersonaId | null;
  onSelectPersona?: (pid: PersonaId | null) => void;
  /** 空态快捷动作（仅在尚未开始且由父级传入时展示） */
  actions?: {
    onAudit?: () => void;
    onSimulate?: () => void;
    onReplay?: () => void;
    onEditDraft?: () => void;
    mode: 'live' | 'replay';
    busy: boolean;
  };
}

const ROUND_SHORT: Record<RoundId, string> = {
  r1_1h: '1h 发酵期',
  r2_6h: '6h 破圈期',
  r3_24h: '24h 定调期',
};

export default function PersonaRoster({
  comments,
  telemetry,
  simulating,
  streamingText,
  selectedPersona,
  onSelectPersona,
  actions,
}: PersonaRosterProps) {
  // 按角色聚合发言历史
  const byPersona = useMemo(() => {
    const map = new Map<PersonaId, BrawlComment[]>();
    for (const pid of DEFAULT_PERSONA_MIX) map.set(pid, []);
    for (const c of comments) {
      const arr = map.get(c.persona);
      if (arr) arr.push(c);
    }
    return map;
  }, [comments]);

  // 推断当前正在推演的回合（基于已完成的遥测数或最新评论回合）
  const activeRoundIndex = useMemo(() => {
    if (!simulating) return telemetry.length >= 3 ? 2 : telemetry.length - 1;
    if (telemetry.length === 0) return 0;
    if (telemetry.length === 1) return 1;
    return 2;
  }, [simulating, telemetry.length]);

  const currentRoundId: RoundId = ROUND_ORDER[Math.max(0, Math.min(2, activeRoundIndex))];
  const hasAnyComments = comments.length > 0;
  const lastCommentId = comments.length > 0 ? comments[comments.length - 1].id : null;

  return (
    <Panel tone="stage" className="space-y-5">
      <SectionHeader
        level={2}
        index="02-0"
        en="PUBLIC AGENT ARENA · 6 PERSONAS"
        title="六类本土化模拟公众角色矩阵"
        desc="以公共传播多元视角构建六类代表性公众智能体，在 1h / 6h / 24h 三个时间切片并发推演拟发布声明的舆论反馈"
        aside={
          <div className="flex flex-wrap items-center gap-2">
            {selectedPersona && onSelectPersona && (
              <Button size="sm" variant="outline" onClick={() => onSelectPersona(null)}>
                清除角色筛选
              </Button>
            )}
            <Tag tone={simulating ? 'signal' : hasAnyComments ? 'ok' : 'ink'} size="md">
              <StatusDot tone={simulating ? 'signal' : hasAnyComments ? 'ok' : 'idle'} live={simulating} />
              {simulating
                ? '推演实况进行中'
                : hasAnyComments
                  ? `已完成推演 · 共 ${comments.length} 条反馈`
                  : '6 类公众已就绪'}
            </Tag>
          </div>
        }
      />

      {/* 三轮推演时间轴 + 实时动画进度条 */}
      <div className="rounded-card bg-shell border border-line px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {ROUND_ORDER.map((r, idx) => {
            const done = telemetry.some((t) => t.round === r);
            const active = simulating && activeRoundIndex === idx && !done;
            const roundCount = comments.filter((c) => c.round === r).length;
            return (
              <div key={r} className="flex items-center gap-2">
                <div
                  className={`inline-flex items-center gap-2 h-8 px-3 rounded-full text-caption font-bold transition-colors ${
                    done
                      ? 'bg-ink text-ink-inv'
                      : active
                        ? 'bg-signal text-white'
                        : 'bg-well text-ink-2'
                  }`}
                >
                  {active && <span className="w-2 h-2 bg-white animate-blink" />}
                  <Bracket
                    current={idx + 1}
                    total={3}
                    className={done ? 'text-signal-2' : active ? 'text-white/85' : 'text-ink-3'}
                  />
                  <span>{ROUND_SHORT[r]}</span>
                  {roundCount > 0 && (
                    <span className="font-mono text-micro opacity-80 tabular-nums">{roundCount}</span>
                  )}
                </div>
                {idx < 2 && <span className="text-ink-3 font-mono text-caption hidden sm:inline">→</span>}
              </div>
            );
          })}
        </div>

        {/* 未开跑时的快捷启动按钮 / 运行中的实时提示 */}
        {simulating && streamingText ? (
          <span className="text-caption font-bold text-signal-deep truncate max-w-md">{streamingText}</span>
        ) : !hasAnyComments && actions ? (
          <div className="flex flex-wrap items-center gap-2">
            {actions.mode === 'replay' ? (
              <Button variant="signal" size="sm" icon="play" disabled={actions.busy} onClick={actions.onReplay}>
                一键路演回放
              </Button>
            ) : (
              <>
                <Button variant="signal" size="sm" icon="scan" disabled={actions.busy} onClick={actions.onAudit}>
                  启动 ① 左脑审校
                </Button>
                <Button variant="ink" size="sm" icon="users" disabled={actions.busy} onClick={actions.onSimulate}>
                  启动 ② 舆论推演
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" onClick={actions.onEditDraft}>
              编辑声明初稿
            </Button>
          </div>
        ) : (
          <span className="text-caption text-ink-3">点击任意角色卡可筛选该视角的全部反馈</span>
        )}
      </div>

      {/* 6 张 Claude 像素风模拟公众角色卡 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {DEFAULT_PERSONA_MIX.map((pid, index) => {
          const def = PERSONAS[pid];
          const pal = PERSONA_PALETTE[pid];
          const list = byPersona.get(pid) ?? [];
          const latest = list.length > 0 ? list[list.length - 1] : null;
          const spokeThisRound = list.some((c) => c.round === currentRoundId);
          const isLatestSpeaker = Boolean(latest && latest.id === lastCommentId);

          let spriteState: SpriteState = 'idle';
          if (simulating && !spokeThisRound) {
            spriteState = 'thinking';
          } else if (isLatestSpeaker || (simulating && spokeThisRound)) {
            spriteState = 'speaking';
          }

          const isSelected = selectedPersona === pid;

          return (
            <motion.article
              key={pid}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: index * 0.04 }}
              onClick={() => onSelectPersona?.(isSelected ? null : pid)}
              className={`group rounded-panel bg-shell border-[1.5px] p-4 flex flex-col justify-between gap-3.5 transition-all cursor-pointer ${
                isSelected
                  ? 'border-ink shadow-lift'
                  : spriteState === 'thinking'
                    ? 'border-signal'
                    : isLatestSpeaker && simulating
                      ? 'border-cobalt shadow-lift'
                      : 'border-line hover:border-ink-2'
              }`}
            >
              {/* 顶部：像素精灵舞台 + 名称与角色定位 */}
              <div className="flex items-start gap-3.5">
                <div
                  className="w-[76px] h-[76px] rounded-card border border-line dot-grid flex items-center justify-center shrink-0 relative"
                  style={{ backgroundColor: pal.softBg }}
                >
                  <PersonaSprite id={pid} state={spriteState} size={56} />
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono text-micro text-ink-3">AGENT 0{index + 1}</span>
                    {spriteState === 'thinking' ? (
                      <Tag tone="signal">思考推演中</Tag>
                    ) : list.length > 0 ? (
                      <Tag tone={def.stance === 'neutral' ? 'neutral' : 'cobalt'}>已发言 {list.length}</Tag>
                    ) : (
                      <Tag tone="neutral">待命中</Tag>
                    )}
                  </div>
                  <h3 className="text-body-lg font-extrabold text-ink leading-tight">{def.name}</h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-caption font-bold text-ink-2 px-2 py-0.5 rounded-chip bg-stage">
                      {def.roleBadge}
                    </span>
                    <span className="text-caption text-ink-3">
                      {def.stance === 'neutral' ? '理性观望' : '审慎质询'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 中下部：待命画像 / 思考动态 / 实况发言气泡 */}
              <AnimatePresence mode="wait">
                {spriteState === 'thinking' ? (
                  <motion.div
                    key="thinking"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="rounded-card bg-stage border border-dashed border-signal/60 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-caption font-bold text-signal-deep">
                      <span>正在进入 {ROUND_META[currentRoundId].short} 回合研读声明…</span>
                      <span className="inline-flex gap-1">
                        <span className="w-1.5 h-1.5 bg-signal animate-pixel-dot-1" />
                        <span className="w-1.5 h-1.5 bg-signal animate-pixel-dot-2" />
                        <span className="w-1.5 h-1.5 bg-signal animate-pixel-dot-3" />
                      </span>
                    </div>
                    <p className="text-caption text-ink-3 line-clamp-2">{def.playbook}</p>
                  </motion.div>
                ) : latest ? (
                  <motion.div
                    key={latest.id}
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                    className="rounded-card bg-stage border border-line p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-caption">
                      <span className="font-bold text-ink">{ROUND_SHORT[latest.round]}</span>
                      <span className="font-mono text-ink-2 tabular-nums">
                        情绪 {latest.sentiment > 0 ? `+${latest.sentiment.toFixed(2)}` : latest.sentiment.toFixed(2)} · 赞{' '}
                        {latest.likes.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-body text-ink line-clamp-3">{latest.text}</p>
                  </motion.div>
                ) : (
                  <motion.div
                    key="idle"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="rounded-card bg-stage p-3 space-y-1.5"
                  >
                    <p className="text-caption font-bold text-ink">{def.tagline}</p>
                    <p className="text-caption text-ink-2 line-clamp-2">{def.profile}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.article>
          );
        })}
      </div>
    </Panel>
  );
}
