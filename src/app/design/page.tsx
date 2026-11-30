'use client';

// E2 在线交互式组件图录（/design）—— 对应 design/01_设计落款.md 与 design/02_组件图录.md
// 展示全部基础令牌（A1-A5）、原子（B）、分子（C）以及真实快照驱动的业务组件（D）

import { useState } from 'react';
import Link from 'next/link';
import {
  BRAND_MARK,
  Bracket,
  BrandWordmark,
  Button,
  Callout,
  Divider,
  EcoBadge,
  FieldLabel,
  Glyph,
  GLYPH_NAMES,
  IconButton,
  MonoLabel,
  Panel,
  PERSONA_PALETTE,
  PersonaSprite,
  PIXEL_STAIRS,
  PixelMark,
  RISK_LEVELS,
  SectionHeader,
  Segmented,
  SegmentMeter,
  SimulatedMark,
  StatBlock,
  StatusDot,
  Tag,
  TextArea,
  TextInput,
  ToggleChip,
  type SpriteState,
} from '@/components/ui';
import AuditTarget from '@/components/cockpit/AuditTarget';
import RiskGauge from '@/components/cockpit/RiskGauge';
import ContagionMap from '@/components/cockpit/ContagionMap';
import TelemetryBoard from '@/components/cockpit/TelemetryBoard';
import BrawlFeed from '@/components/cockpit/BrawlFeed';
import PersonaRoster from '@/components/cockpit/PersonaRoster';
import RewriteCompare from '@/components/cockpit/RewriteCompare';
import AttestationCertificate from '@/components/cockpit/AttestationCertificate';
import { SiteFooter, TrustFoundations } from '@/components/cockpit/TrustFoundations';
import { DEFAULT_PERSONA_MIX, PERSONAS } from '@/lib/llm/personas';
import { REPLAY_SNAPSHOTS } from '@data/stage_replay_snapshot';

const SAMPLE = REPLAY_SNAPSHOTS.food_safety;

const COLOR_GROUPS = [
  {
    name: '中性色 · NEUTRALS（占 90% 面积）',
    items: [
      { token: 'canvas', hex: '#E6E6E3', cls: 'bg-canvas', use: '页面底色' },
      { token: 'shell', hex: '#FAFAF8', cls: 'bg-shell border border-line', use: '白色圆角外壳' },
      { token: 'stage', hex: '#EFEFEC', cls: 'bg-stage', use: '舞台面板' },
      { token: 'well', hex: '#E4E4E0', cls: 'bg-well', use: '胶囊/输入框底' },
      { token: 'line', hex: '#D6D6D1', cls: 'bg-line', use: '分割线' },
      { token: 'ink', hex: '#0D0D0D', cls: 'bg-ink', dark: true, use: '主文字/黑钮' },
      { token: 'ink-2', hex: '#4A4A48', cls: 'bg-ink-2', dark: true, use: '次级文字' },
      { token: 'ink-3', hex: '#8C8C88', cls: 'bg-ink-3', dark: true, use: '辅助/等宽标签' },
    ],
  },
  {
    name: '信号与语义 · SIGNALS',
    items: [
      { token: 'signal', hex: '#FF5A1F', cls: 'bg-signal', dark: true, use: '词元橙 / 回应方 / 主行动' },
      { token: 'signal-deep', hex: '#E0440D', cls: 'bg-signal-deep', dark: true, use: '悬停/浅底橙字' },
      { token: 'signal-soft', hex: '#FFE6D8', cls: 'bg-signal-soft', use: '橙色浅底' },
      { token: 'cobalt', hex: '#2747F5', cls: 'bg-cobalt', dark: true, use: '网民质疑' },
      { token: 'ok', hex: '#12A150', cls: 'bg-ok', dark: true, use: '通过/安全' },
      { token: 'warn', hex: '#B45309', cls: 'bg-warn', dark: true, use: '提醒/脱敏' },
      { token: 'danger', hex: '#E5281B', cls: 'bg-danger', dark: true, use: '失控/硬伤' },
    ],
  },
];

const TYPE_SCALE = [
  { token: 'display-xl', spec: '96/88 · 700 像素（纯数字）', cls: 'font-pixel text-display-xl', sample: '86' },
  { token: 'display', spec: '64/68 · 900', cls: 'text-display', sample: '发声之前，先过沙盘。' },
  { token: 'h1', spec: '40/46 · 900', cls: 'text-h1', sample: '事实底座与声明初稿工作台' },
  { token: 'h2', spec: '28/36 · 800', cls: 'text-h2', sample: '人民链 · 三审三校可信存证回执' },
  { token: 'h3', spec: '20/28 · 700', cls: 'text-h3', sample: '舆论失控风险仪与感染扩散图' },
  { token: 'body-lg', spec: '16/28 · 500', cls: 'text-body-lg', sample: '声明正文与模拟网民发言采用 16px 大正文，保证长句可读性。' },
  { token: 'body', spec: '14/24 · 400', cls: 'text-body', sample: '一般说明文案、审校建议与卡片正文采用 14px，行高 24px。' },
  { token: 'caption', spec: '12/18 · 500（中文最小）', cls: 'text-caption', sample: '标签、时间戳、辅助说明文字，全站中文不小于 12px。' },
  { token: 'micro', spec: '11/16 · 500 等宽大写（仅英文/数字）', cls: 'font-mono text-micro uppercase text-ink-3', sample: 'PEOPLE TOKEN FACTORY · STEP 01' },
];

export default function DesignCatalogPage() {
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a');
  const [chipOn, setChipOn] = useState(true);
  const [meterVal, setMeterVal] = useState(74);
  const [spriteDemoState, setSpriteDemoState] = useState<SpriteState>('thinking');

  return (
    <div className="min-h-screen px-3 sm:px-6 py-4 sm:py-8">
      <main className="max-w-[1320px] mx-auto bg-shell rounded-shell shadow-shell p-5 sm:p-8 space-y-14">
        {/* 顶栏 */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 h-11 pl-1.5 pr-4 rounded-full bg-ink text-ink-inv hover:bg-[#262626] transition-colors"
            >
              <span className="w-8 h-8 rounded-full bg-shell flex items-center justify-center">
                <PixelMark matrix={BRAND_MARK} cell={2.6} />
              </span>
              <span className="text-body font-black">返回观澜沙盘</span>
            </Link>
            <Tag tone="signal" size="md">
              DESIGN SPEC & CATALOG v1.0
            </Tag>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5" aria-label="图录目录">
            {[
              ['#color', '色板'],
              ['#type', '字号阶梯'],
              ['#pixel', '像素与图标'],
              ['#atoms', '原子与分子'],
              ['#organisms', '业务组件'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="h-9 px-3.5 rounded-full bg-well text-caption font-bold text-ink inline-flex items-center hover:bg-ink hover:text-ink-inv transition-colors"
              >
                {label}
              </a>
            ))}
          </nav>
        </header>

        {/* 封面 */}
        <Panel tone="stage" className="relative overflow-hidden p-8 space-y-5">
          <div className="pointer-events-none absolute inset-0 bg-beam opacity-60" aria-hidden />
          <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Bracket current={1} total={1} />
                <MonoLabel>TOKEN INDUSTRIAL DESIGN SYSTEM</MonoLabel>
              </div>
              <BrandWordmark text="词元工业" code="SPEC V1.1" />
              <h1 className="text-h1 sm:text-display text-ink">设计落款与组件图录</h1>
              <p className="text-body-lg text-ink-2 max-w-2xl">
                观澜沙盘前端视觉规范与可交互组件总览。文档见 <code className="font-mono text-body">design/01_设计落款.md</code> 与{' '}
                <code className="font-mono text-body">design/02_组件图录.md</code>。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <EcoBadge kind="factory" />
              <EcoBadge kind="chain" />
            </div>
          </div>
        </Panel>

        {/* A1 色板 */}
        <section id="color" className="space-y-6 scroll-mt-6">
          <SectionHeader
            level={1}
            index="A1"
            en="COLOR TOKENS"
            title="色彩令牌与风险五级色阶"
            desc="浅灰陶瓷外壳承担 90% 面积；词元橙代表回应方与主行动，钴蓝代表质询网民，虚线代表模拟/预留"
          />
          {COLOR_GROUPS.map((g) => (
            <div key={g.name} className="space-y-3">
              <h3 className="text-h3 text-ink">{g.name}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {g.items.map((c) => (
                  <div key={c.token} className="rounded-card bg-stage p-2.5 space-y-2">
                    <div className={`h-16 rounded-chip ${c.cls}`} />
                    <div className="space-y-0.5">
                      <div className="font-mono text-caption font-bold text-ink">{c.token}</div>
                      <div className="font-mono text-micro text-ink-3">{c.hex}</div>
                      <div className="text-caption text-ink-2">{c.use}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div className="space-y-3">
            <h3 className="text-h3 text-ink">爆雷率风险五级色阶 · RISK 1–5</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {RISK_LEVELS.map((r) => (
                <div key={r.level} className="rounded-card bg-stage p-3.5 space-y-2">
                  <div className="h-10 rounded-chip" style={{ background: r.color }} />
                  <div className="flex items-center justify-between">
                    <span className="text-body font-bold text-ink">
                      {r.level} 级 · {r.name}
                    </span>
                    <span className="font-mono text-caption text-ink-3">{r.min}+</span>
                  </div>
                  <p className="text-caption text-ink-2">{r.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* A2 字号阶梯 */}
        <section id="type" className="space-y-6 scroll-mt-6">
          <SectionHeader
            level={1}
            index="A2"
            en="TYPOGRAPHY SCALE"
            title="字号有序、大字加重"
            desc="中文最小 12px（caption）；≥20px 字重 ≥700，≥28px 字重 ≥800；数字一律等宽或像素字"
          />
          <Panel tone="stage" className="divide-y divide-line">
            {TYPE_SCALE.map((row) => (
              <div key={row.token} className="py-5 first:pt-0 last:pb-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-baseline">
                <div className="lg:col-span-3 space-y-0.5">
                  <div className="font-mono text-caption font-bold text-signal-deep">{row.token}</div>
                  <div className="text-caption text-ink-3">{row.spec}</div>
                </div>
                <div className={`lg:col-span-9 text-ink ${row.cls}`}>{row.sample}</div>
              </div>
            ))}
          </Panel>
        </section>

        {/* A4 + A5 像素与图标 */}
        <section id="pixel" className="space-y-6 scroll-mt-6">
          <SectionHeader
            level={1}
            index="A4–A5"
            en="PIXEL SYSTEM & GLYPHS"
            title="像素字、图形与 22 枚线性图标"
            desc="像素字运行时栅格化，无需外网字体；图标统一 1.75 描边与 24 栅格"
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Panel tone="stage" className="lg:col-span-5 space-y-5">
              <MonoLabel>WORDMARK & PIXEL MARKS</MonoLabel>
              <div className="flex flex-wrap items-end gap-5">
                <BrandWordmark text="观澜" code="GL-01" size="md" />
                <PixelMark matrix={BRAND_MARK} cell={7} />
                <PixelMark matrix={PIXEL_STAIRS} cell={6} />
              </div>
              <Divider />
              <div className="flex flex-wrap items-center gap-2">
                <EcoBadge kind="factory" />
                <EcoBadge kind="chain" />
                <SimulatedMark />
              </div>
            </Panel>

            <Panel tone="stage" className="lg:col-span-7 space-y-4">
              <MonoLabel>{GLYPH_NAMES.length} GLYPHS · 1.75px STROKE</MonoLabel>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                {GLYPH_NAMES.map((name) => (
                  <div
                    key={name}
                    className="rounded-card bg-shell border border-line p-3 flex flex-col items-center gap-1.5 text-ink"
                  >
                    <Glyph name={name} size={20} />
                    <span className="font-mono text-micro text-ink-3 truncate max-w-full">{name}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </section>

        {/* B + C 原子与分子 */}
        <section id="atoms" className="space-y-6 scroll-mt-6">
          <SectionHeader
            level={1}
            index="B–C"
            en="ATOMS & MOLECULES"
            title="按钮、标签、表单、计量条与指标块"
            desc="下方所有控件均可直接点击交互"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Panel tone="stage" className="space-y-4">
              <h3 className="text-h3 text-ink">B1–B2 胶囊按钮</h3>
              <div className="flex flex-wrap items-center gap-2.5">
                <Button variant="signal" icon="play">
                  主行动（橙）
                </Button>
                <Button variant="ink" icon="shield">
                  确认（黑）
                </Button>
                <Button variant="ghost">次级（灰）</Button>
                <Button variant="outline">描边</Button>
                <Button variant="dashed">虚线（模拟/发现）</Button>
                <Button variant="signal" disabled>
                  禁用态
                </Button>
                <IconButton icon="hash" label="示例圆钮" />
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Button variant="ink" size="sm">
                  小号 32px
                </Button>
                <Button variant="ink" size="md">
                  中号 40px
                </Button>
                <Button variant="signal" size="lg" iconRight="arrow-right">
                  大号 56px
                </Button>
              </div>
            </Panel>

            <Panel tone="stage" className="space-y-4">
              <h3 className="text-h3 text-ink">B3–B6 标签与状态</h3>
              <div className="flex flex-wrap items-center gap-2">
                <Tag tone="neutral">中性标签</Tag>
                <Tag tone="ink">深黑</Tag>
                <Tag tone="signal">词元橙</Tag>
                <Tag tone="cobalt">质询网民</Tag>
                <Tag tone="ok">通过</Tag>
                <Tag tone="warn">脱敏提醒</Tag>
                <Tag tone="danger">致命硬伤</Tag>
                <Tag tone="outline">描边</Tag>
                <Tag tone="dashed">模拟/降级</Tag>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Bracket current={2} total={4} />
                <MonoLabel>MONO LABEL</MonoLabel>
                <span className="inline-flex items-center gap-1.5 text-caption">
                  <StatusDot tone="ok" live /> 运行中
                </span>
                <span className="inline-flex items-center gap-1.5 text-caption">
                  <StatusDot tone="signal" live /> 推演中
                </span>
              </div>
            </Panel>

            <Panel tone="stage" className="space-y-4">
              <h3 className="text-h3 text-ink">B7–B9 表单与切换</h3>
              <div className="flex flex-wrap items-center gap-3">
                <Segmented
                  value={seg}
                  onChange={setSeg}
                  options={[
                    { value: 'a', label: '1h 发酵' },
                    { value: 'b', label: '6h 破圈' },
                    { value: 'c', label: '24h 定调' },
                  ]}
                />
                <ToggleChip selected={chipOn} onClick={() => setChipOn((v) => !v)}>
                  {chipOn ? '✓ 官方微博' : '官方微博'}
                </ToggleChip>
              </div>
              <div>
                <FieldLabel hint="聚焦变白 + 黑描边">单行与多行输入</FieldLabel>
                <TextInput placeholder="输入声明标题…" className="mb-2" />
                <TextArea rows={2} placeholder="输入声明正文…" />
              </div>
            </Panel>

            <Panel tone="stage" className="space-y-4">
              <h3 className="text-h3 text-ink">B10 / C3–C4 计量条、指标与提示</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-caption">
                  <span className="font-bold text-ink">拖动调节像素分段计量条</span>
                  <span className="font-pixel font-bold text-signal tabular-nums">{meterVal}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={meterVal}
                  onChange={(e) => setMeterVal(Number(e.target.value))}
                  className="w-full accent-signal"
                />
                <SegmentMeter value={meterVal} />
              </div>
              <StatBlock trend="up" value="132" unit="%" label="REFERENCE METRIC" desc="参考图指标块样式" size="md" />
              <div className="space-y-2">
                <Callout tone="ok">校验通过：Merkle 与 ECDSA 签名一致</Callout>
                <Callout tone="warn">初稿已修改，请重新审校后再存证</Callout>
              </div>
            </Panel>
          </div>
        </section>

        {/* D 业务组织样例 */}
        <section id="organisms" className="space-y-8 scroll-mt-6">
          <SectionHeader
            level={1}
            index="D8–D19"
            en="BUSINESS ORGANISMS · LIVE SAMPLE"
            title="六类像素公众精灵与业务组件实景图录"
            desc="Claude 像素风人物精灵支持待命眨眼 / 思考跳动 / 发言三态动画；下方业务组件由真实预录制快照渲染"
            aside={
              <Segmented<SpriteState>
                size="sm"
                value={spriteDemoState}
                onChange={setSpriteDemoState}
                ariaLabel="像素精灵动画状态预览"
                options={[
                  { value: 'idle', label: '待命眨眼' },
                  { value: 'thinking', label: '推演思考动画' },
                  { value: 'speaking', label: '已发言高亮' },
                ]}
              />
            }
          />

          <Panel tone="stage" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {DEFAULT_PERSONA_MIX.map((pid) => {
              const def = PERSONAS[pid];
              const pal = PERSONA_PALETTE[pid];
              return (
                <div
                  key={pid}
                  className="rounded-card bg-shell border border-line p-4 flex flex-col items-center text-center gap-2.5"
                >
                  <div
                    className="w-20 h-20 rounded-card border border-line dot-grid flex items-center justify-center"
                    style={{ backgroundColor: pal.softBg }}
                  >
                    <PersonaSprite id={pid} state={spriteDemoState} size={60} />
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-body font-bold text-ink">{def.name}</div>
                    <div className="text-caption text-ink-3">{def.roleBadge}</div>
                  </div>
                </div>
              );
            })}
          </Panel>

          <PersonaRoster
            comments={SAMPLE.comments}
            telemetry={SAMPLE.telemetry}
            simulating={spriteDemoState === 'thinking'}
            streamingText="Step 2/4 正在调度六类本土化模拟公众进入 6h 破圈期推演…"
            selectedPersona={null}
          />

          <AuditTarget audit={SAMPLE.audit} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5">
              <RiskGauge
                blastRate={SAMPLE.telemetry[2].blastRate}
                roundLabel={SAMPLE.telemetry[2].label}
                focusShift={SAMPLE.telemetry[2].focusShift}
              />
            </div>
            <div className="lg:col-span-7">
              <ContagionMap comments={SAMPLE.comments} />
            </div>
          </div>

          <TelemetryBoard telemetry={SAMPLE.telemetry} />
          <BrawlFeed comments={SAMPLE.comments} />
          <RewriteCompare rewrite={SAMPLE.rewrite} originalDraftBody={SAMPLE.draft.body} />
          <AttestationCertificate
            receipt={SAMPLE.receipt}
            bill={{ ...SAMPLE.bill, meterSource: 'replay_snapshot' }}
            onVerify={async () => ({
              valid: true,
              merkleValid: true,
              txValid: true,
              signatureValid: true,
              trustedSigner: false,
              contentValid: null,
              detail: '组件图录演示验签：Merkle 哈希链与 TxHash 完整性校验通过（预录制快照）',
            })}
            onExportMarkdown={() => undefined}
            onExportJson={() => undefined}
          />
          <TrustFoundations />
        </section>

        <SiteFooter />
      </main>
    </div>
  );
}
