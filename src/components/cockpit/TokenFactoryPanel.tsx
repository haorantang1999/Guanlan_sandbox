'use client';

// 人民词元工厂工作区：
//   1. TokenMeterStudio（词元电表与信源分润）：实时分阶段成本拆解 + HMAC 票据核验态 + OPC 规模化成本测算滑块 + 人民信源主流价值语料库命中追踪
//   2. TokenAssetWorkshop（脱敏词元资产车间）：自动剔除「内部脱敏」事实的清洗流水线 + 实时 .jsonl 预览 + 一键复制/导出

import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  EcoBadge,
  Glyph,
  MonoLabel,
  Panel,
  SectionHeader,
  Segmented,
  Tag,
} from '@/components/ui';
import { calcTokenBill, computeCost, corpusRoyalty, estimateLiveCost, PRICING } from '@/lib/billing/tokenMeter';
import { buildTokenDatasetJsonl } from '@/lib/exportReport';
import { selectCorpusRefs, useSandboxStore } from '@/store/useSandboxStore';
import { getPreset } from '@data/demo_presets';
import rawCorpus from '@data/mainstream_corpus.json';

interface CorpusEntry {
  id: string;
  type: 'mainstream_value' | 'expression_norm' | 'legal_clause';
  text: string;
  source: string;
  keywords: string[];
  tags: string[];
}

const CORPUS_LIST = rawCorpus as CorpusEntry[];

const CORPUS_TYPE_META: Record<CorpusEntry['type'], { label: string; tone: 'signal' | 'cobalt' | 'ink' }> = {
  mainstream_value: { label: '主流价值导向', tone: 'signal' },
  expression_norm: { label: '公关表述规范', tone: 'cobalt' },
  legal_clause: { label: '合规免责条款', tone: 'ink' },
};

type CorpusFilter = 'all' | CorpusEntry['type'];

/** 子视图 3：词元电表、OPC 成本测算器与人民信源语料库 */
export function TokenMeterStudio() {
  const { bill, tokenUsage, usageTickets, audit, rewrite } = useSandboxStore(
    useShallow((s) => ({
      bill: s.bill,
      tokenUsage: s.tokenUsage,
      usageTickets: s.usageTickets,
      audit: s.audit,
      rewrite: s.rewrite,
    })),
  );
  const corpusRefs = useMemo(() => selectCorpusRefs({ audit, rewrite }), [audit, rewrite]);

  const [corpusFilter, setCorpusFilter] = useState<CorpusFilter>('all');
  // OPC 规模化测算滑块参数
  const [monthlyDrills, setMonthlyDrills] = useState(50);
  const [avgTokensPerDrill, setAvgTokensPerDrill] = useState(18420);
  const [avgCorpusHits, setAvgCorpusHits] = useState(4);

  const liveTokens = bill?.tokens ?? tokenUsage.audit + tokenUsage.simulate + tokenUsage.rewrite;
  const liveCompute = bill?.computeCost ?? computeCost(liveTokens);
  const liveRoyalty = bill?.corpusRoyalty ?? corpusRoyalty(corpusRefs.length);
  const liveTotal = bill?.total ?? estimateLiveCost(tokenUsage, corpusRefs.length);

  const stageRows = [
    {
      key: 'audit',
      label: '一审 · 左脑合规审校',
      tokens: tokenUsage.audit,
      cost: computeCost(tokenUsage.audit),
      hasTicket: Boolean(usageTickets.audit),
    },
    {
      key: 'simulate',
      label: '二审 · 6 类模拟公众三轮推演',
      tokens: tokenUsage.simulate,
      cost: computeCost(tokenUsage.simulate),
      hasTicket: Boolean(usageTickets.simulate),
    },
    {
      key: 'rewrite',
      label: '三审 · 定调重构与复测',
      tokens: tokenUsage.rewrite,
      cost: computeCost(tokenUsage.rewrite),
      hasTicket: Boolean(usageTickets.rewrite),
    },
    {
      key: 'corpus',
      label: `人民信源主流语料分润（${corpusRefs.length} 条）`,
      tokens: corpusRefs.length,
      cost: liveRoyalty,
      hasTicket: corpusRefs.length > 0,
      isCorpus: true,
    },
  ];

  // 规模化测算
  const unitBill = useMemo(
    () =>
      calcTokenBill({
        stageUsage: {
          audit: Math.round(avgTokensPerDrill * 0.14),
          simulate: Math.round(avgTokensPerDrill * 0.68),
          rewrite: Math.round(avgTokensPerDrill * 0.18),
        },
        corpusHits: avgCorpusHits,
      }),
    [avgTokensPerDrill, avgCorpusHits],
  );
  const monthlyCompute = Number((unitBill.computeCost * monthlyDrills).toFixed(2));
  const monthlyRoyalty = Number((unitBill.corpusRoyalty * monthlyDrills).toFixed(2));
  const monthlyTotal = Number((unitBill.total * monthlyDrills).toFixed(2));

  const hitSet = useMemo(() => new Set(corpusRefs), [corpusRefs]);
  const filteredCorpus = useMemo(
    () => (corpusFilter === 'all' ? CORPUS_LIST : CORPUS_LIST.filter((c) => c.type === corpusFilter)),
    [corpusFilter],
  );

  return (
    <div className="space-y-6">
      {/* 1. 实时词元电表与分阶段构成 */}
      <Panel tone="shell" className="border border-line space-y-5">
        <SectionHeader
          level={2}
          index="METER 01"
          en="PEOPLE TOKEN FACTORY · REALTIME METERING"
          title="实时词元电表与分润账本"
          desc="每一阶段的词元加工算力与主流价值语料引用分润透明可追溯，服务端签发 HMAC 计量票据防止虚报用量"
          aside={<EcoBadge kind="factory" compact />}
        />

        {/* 核心 4 指标 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-card bg-ink text-ink-inv p-4 space-y-1.5">
            <span className="text-caption text-ink-3 block">本次推演综合费用</span>
            <div className="flex items-baseline gap-1 text-signal-2 tabular-nums">
              <span className="font-sans text-body font-black">¥</span>
              <span className="font-pixel text-[28px] leading-[34px] font-bold">{liveTotal.toFixed(4)}</span>
            </div>
            <span className="font-mono text-caption text-ink-3 block">
              {bill ? '已正式出账结算' : '实时动态计量中'}
            </span>
          </div>

          <div className="rounded-card bg-stage p-4 space-y-1.5">
            <span className="text-caption text-ink-2 block">累计加工词元数</span>
            <div className="font-pixel text-[26px] leading-[32px] font-bold text-ink tabular-nums">
              {liveTokens.toLocaleString()}
            </div>
            <span className="text-caption text-ink-3 block">
              算力单价 ¥{PRICING.computePer1k.toFixed(2)} / 千词元（小计 ¥{liveCompute.toFixed(4)}）
            </span>
          </div>

          <div className="rounded-card bg-stage p-4 space-y-1.5">
            <span className="text-caption text-ink-2 block">主流价值语料命中</span>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="font-pixel text-[26px] leading-[32px] font-bold text-signal-deep">
                {corpusRefs.length}
              </span>
              <span className="text-caption font-bold text-ink-2">条</span>
            </div>
            <span className="text-caption text-ink-3 block">
              语料分润 ¥{PRICING.corpusRoyaltyPerHit.toFixed(2)} / 条（小计 ¥{liveRoyalty.toFixed(4)}）
            </span>
          </div>

          <div className="rounded-card bg-stage p-4 space-y-1.5">
            <span className="text-caption text-ink-2 block">服务端签名计量票据</span>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {(['audit', 'simulate', 'rewrite'] as const).map((st) => {
                const ok = Boolean(usageTickets[st]);
                const name = st === 'audit' ? '一审' : st === 'simulate' ? '二审' : '三审';
                return (
                  <Tag key={st} tone={ok ? 'ok' : 'neutral'}>
                    {name} {ok ? '✓' : '—'}
                  </Tag>
                );
              })}
            </div>
            <span className="text-caption text-ink-3 block">HMAC-SHA256 服务端复核防篡改</span>
          </div>
        </div>

        {/* 分阶段成本条形拆解 */}
        <div className="rounded-panel bg-stage p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-bold text-ink">分阶段词元与分润拆解</span>
            <MonoLabel>COST BREAKDOWN</MonoLabel>
          </div>
          <div className="space-y-3">
            {stageRows.map((row) => {
              const pct = liveTotal > 0 ? Math.min(100, Math.round((row.cost / liveTotal) * 100)) : 0;
              return (
                <div key={row.key} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ink">{row.label}</span>
                      {!row.isCorpus && row.hasTicket && <Tag tone="ok">票据已签</Tag>}
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-ink-3">
                        {row.isCorpus ? `${row.tokens} 条语料` : `${row.tokens.toLocaleString()} tok`}
                      </span>
                      <span className="font-mono font-bold text-ink">¥{row.cost.toFixed(4)}</span>
                      <span className="font-mono text-ink-3 w-10 text-right">{pct}%</span>
                    </div>
                  </div>
                  <div className="h-2.5 rounded-full bg-well overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        row.isCorpus ? 'bg-signal' : 'bg-ink'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Panel>

      {/* 2. OPC 规模化成本测算器（交互滑块） */}
      <Panel tone="stage" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <MonoLabel>OPC UNIT ECONOMICS · 成本测算</MonoLabel>
            <h3 className="text-h3 text-ink mt-0.5">词元工厂规模化成本与语料分润测算器</h3>
            <p className="text-caption text-ink-2 mt-0.5">
              拖动参数即可测算政务/企业公关团队按月开展事前压力测试的算力支出与人民信源语料分润规模
            </p>
          </div>
          <Tag tone="ink">按真实计价规则实时计算</Tag>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-4 rounded-card bg-shell border border-line p-4">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-caption">
                <span className="font-bold text-ink">月均事前压力测试次数</span>
                <span className="font-mono font-bold text-signal-deep tabular-nums">{monthlyDrills} 次 / 月</span>
              </div>
              <input
                type="range"
                min={10}
                max={300}
                step={10}
                value={monthlyDrills}
                onChange={(e) => setMonthlyDrills(Number(e.target.value))}
                className="w-full accent-[#FF5A1F]"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-caption">
                <span className="font-bold text-ink">单次推演平均词元消耗</span>
                <span className="font-mono font-bold text-ink tabular-nums">
                  {avgTokensPerDrill.toLocaleString()} tok
                </span>
              </div>
              <input
                type="range"
                min={8000}
                max={40000}
                step={500}
                value={avgTokensPerDrill}
                onChange={(e) => setAvgTokensPerDrill(Number(e.target.value))}
                className="w-full accent-[#0D0D0D]"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-caption">
                <span className="font-bold text-ink">单次引用主流价值语料条数</span>
                <span className="font-mono font-bold text-ink tabular-nums">{avgCorpusHits} 条 / 次</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={avgCorpusHits}
                onChange={(e) => setAvgCorpusHits(Number(e.target.value))}
                className="w-full accent-[#FF5A1F]"
              />
            </label>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="rounded-card bg-ink text-ink-inv p-4 space-y-1">
              <span className="text-caption text-ink-3 block">单次压测综合成本</span>
              <div className="flex items-baseline text-signal-2 tabular-nums">
                <span className="font-sans text-body font-black mr-0.5">¥</span>
                <span className="font-pixel text-h2 font-bold">{unitBill.total.toFixed(2)}</span>
              </div>
              <span className="text-caption text-ink-3 block">不到一杯咖啡的 1/20</span>
            </div>

            <div className="rounded-card bg-shell border border-line p-4 space-y-1">
              <span className="text-caption text-ink-2 block">月度综合预算</span>
              <div className="flex items-baseline text-ink tabular-nums">
                <span className="font-sans text-body font-black mr-0.5">¥</span>
                <span className="font-pixel text-h2 font-bold">{monthlyTotal.toFixed(2)}</span>
              </div>
              <span className="text-caption text-ink-3 block">
                月耗 {((avgTokensPerDrill * monthlyDrills) / 10000).toFixed(1)} 万词元
              </span>
            </div>

            <div className="rounded-card bg-shell border border-line p-4 space-y-1">
              <span className="text-caption text-ink-2 block">月度算力成本</span>
              <div className="font-mono text-h3 font-bold text-ink tabular-nums">¥{monthlyCompute.toFixed(2)}</div>
              <span className="text-caption text-ink-3 block">占比 {Math.round((monthlyCompute / monthlyTotal) * 100)}%</span>
            </div>

            <div className="rounded-card bg-signal-soft border border-signal/30 p-4 space-y-1">
              <span className="text-caption text-signal-deep font-bold block">月度人民信源语料分润</span>
              <div className="font-mono text-h3 font-bold text-signal-deep tabular-nums">
                ¥{monthlyRoyalty.toFixed(2)}
              </div>
              <span className="text-caption text-signal-deep/80 block">
                占比 {Math.round((monthlyRoyalty / monthlyTotal) * 100)}% · 语料确权回流
              </span>
            </div>
          </div>
        </div>
      </Panel>

      {/* 3. 人民信源主流价值语料库与本次命中追踪 */}
      <Panel tone="stage" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <MonoLabel>MAINSTREAM CORPUS · 语料溯源</MonoLabel>
            <h3 className="text-h3 text-ink mt-0.5">人民信源主流价值语料库（共 {CORPUS_LIST.length} 条）</h3>
            <p className="text-caption text-ink-2 mt-0.5">
              一审合规审校与三审定调重构自动检索本库；橙框高亮条目为本次推演已命中并计入分润（¥0.15/条）的语料
            </p>
          </div>
          <Segmented<CorpusFilter>
            size="sm"
            value={corpusFilter}
            onChange={setCorpusFilter}
            ariaLabel="语料类型筛选"
            options={[
              { value: 'all', label: `全部 (${CORPUS_LIST.length})` },
              { value: 'mainstream_value', label: '主流价值' },
              { value: 'expression_norm', label: '表述规范' },
              { value: 'legal_clause', label: '合规条款' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredCorpus.map((entry) => {
            const hit = hitSet.has(entry.id);
            const meta = CORPUS_TYPE_META[entry.type];
            return (
              <article
                key={entry.id}
                className={`rounded-card p-4 space-y-2 border transition-colors ${
                  hit ? 'bg-shell border-[1.5px] border-signal shadow-press' : 'bg-shell border-line'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-caption font-bold text-ink">{entry.id}</span>
                    <Tag tone={meta.tone}>{meta.label}</Tag>
                  </div>
                  {hit ? (
                    <Tag tone="ok">本次已命中 · ¥0.15</Tag>
                  ) : (
                    <span className="text-caption text-ink-3">待检索</span>
                  )}
                </div>
                <p className="text-body text-ink font-medium leading-relaxed">{entry.text}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-line text-caption text-ink-3">
                  <span>来源：{entry.source}</span>
                  <div className="flex flex-wrap gap-1">
                    {entry.tags.map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-chip bg-stage text-ink-2">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

/** 子视图 4：脱敏词元资产车间（原料 → 脱敏清洗 → .jsonl 精炼预览与导出） */
export function TokenAssetWorkshop({
  onExportMarkdown,
  onExportJson,
  onExportTokenJsonl,
  onQuickReplay,
}: {
  onExportMarkdown: () => void;
  onExportJson: () => void;
  onExportTokenJsonl: () => void;
  onQuickReplay: () => void;
}) {
  const { activePresetId, factItems, draft, draftHistory, audit, comments, telemetry, injectEvents, rewrite, receipt, bill, busy } =
    useSandboxStore(
      useShallow((s) => ({
        activePresetId: s.activePresetId,
        factItems: s.factItems,
        draft: s.draft,
        draftHistory: s.draftHistory,
        audit: s.audit,
        comments: s.comments,
        telemetry: s.telemetry,
        injectEvents: s.injectEvents,
        rewrite: s.rewrite,
        receipt: s.receipt,
        bill: s.bill,
        busy: s.busy,
      })),
    );

  const [copied, setCopied] = useState(false);

  const citableFacts = factItems.filter((f) => f.citable);
  const redactedFacts = factItems.filter((f) => !f.citable);

  const jsonlPreview = useMemo(
    () =>
      buildTokenDatasetJsonl({
        presetName: activePresetId ? getPreset(activePresetId)?.name : undefined,
        facts: factItems,
        draft,
        draftHistory,
        audit,
        comments,
        telemetry,
        injectEvents,
        rewrite,
        receipt,
        bill,
      }),
    [activePresetId, factItems, draft, draftHistory, audit, comments, telemetry, injectEvents, rewrite, receipt, bill],
  );

  const recordCount = jsonlPreview ? jsonlPreview.trim().split('\n').filter(Boolean).length : 0;

  const handleCopy = async () => {
    if (!jsonlPreview) return;
    try {
      await navigator.clipboard.writeText(jsonlPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // 忽略剪贴板权限受限
    }
  };

  return (
    <Panel tone="shell" className="border border-line space-y-5">
      <SectionHeader
        level={2}
        index="ASSET 01"
        en="DESENSITIZED TOKEN DATASET · JSONL"
        title="脱敏词元资产精炼车间"
        desc="将原始公关危机素材清洗脱敏，自动剔除「内部脱敏」事实，沉淀为可供大模型微调与合规评测复用的标准 JSONL 词元资产"
        aside={<EcoBadge kind="factory" compact />}
      />

      {/* 三段清洗流水线 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-card bg-stage p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-caption text-ink-3">01 · 原料录入</span>
            <Tag tone="neutral">{factItems.length} 条事实</Tag>
          </div>
          <p className="text-body font-bold text-ink">事实标尺 + 拟发声明 V1</p>
          <p className="text-caption text-ink-2">
            当前声明正文 {draft.body.length} 字，包含合规审校硬伤、6 类公众反馈与 V2 改写样本
          </p>
        </div>

        <div className="rounded-card bg-stage p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-caption text-ink-3">02 · 自动脱敏过滤</span>
            <Tag tone={redactedFacts.length > 0 ? 'warn' : 'ok'}>
              {redactedFacts.length > 0 ? `已剔除 ${redactedFacts.length} 条敏感` : '全部可公开'}
            </Tag>
          </div>
          <p className="text-body font-bold text-ink">保留 {citableFacts.length} 条可公开事实</p>
          <p className="text-caption text-ink-2">
            工作台中标为「内部脱敏」的条目不会写入词元资产文件，守住企业内部数据安全红线
          </p>
        </div>

        <div className="rounded-card bg-ink text-ink-inv p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-caption text-ink-3">03 · 资产沉淀</span>
            <Tag tone={recordCount > 0 ? 'signal' : 'neutral'}>{recordCount} 条 JSONL 记录</Tag>
          </div>
          <p className="text-body font-bold text-ink-inv">结构化词元资产包</p>
          <p className="text-caption text-ink-3">
            含合规审校标注（audit）与定调重构对照（rewrite），并绑定人民链 Merkle Root 溯源
          </p>
        </div>
      </div>

      {/* 实时 JSONL 预览窗 */}
      {jsonlPreview ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-caption font-bold text-ink">
              词元资产实时预览（共 {recordCount} 条记录 · desensitized: true）
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => void handleCopy()}>
                {copied ? '已复制 JSONL' : '复制 JSONL'}
              </Button>
              <Button size="sm" variant="signal" icon="download" onClick={onExportTokenJsonl}>
                下载脱敏词元资产 (.jsonl)
              </Button>
              <Button size="sm" variant="ghost" icon="download" onClick={onExportMarkdown}>
                复盘报告 (.md)
              </Button>
              <Button size="sm" variant="ghost" icon="download" onClick={onExportJson}>
                完整快照 (.json)
              </Button>
            </div>
          </div>
          <pre className="rounded-card bg-ink text-ink-inv p-4 text-caption font-mono overflow-x-auto max-h-[340px] leading-relaxed">
            {jsonlPreview
              .trim()
              .split('\n')
              .map((line, i) => {
                try {
                  return `// Record #${i + 1}\n${JSON.stringify(JSON.parse(line), null, 2)}`;
                } catch {
                  return line;
                }
              })
              .join('\n\n')}
          </pre>
        </div>
      ) : (
        <div className="rounded-panel bg-stage border border-dashed border-ink-3 p-8 text-center space-y-4">
          <MonoLabel>EMPTY DATASET</MonoLabel>
          <p className="text-h3 text-ink">尚未产出可沉淀的脱敏词元记录</p>
          <p className="text-body text-ink-2 max-w-lg mx-auto">
            完成「一审合规审校」或「三审定调重构」后，系统会自动将原始危机素材清洗脱敏并生成标准 JSONL 词元数据集。
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="signal" icon="play" disabled={busy} onClick={onQuickReplay}>
              一键路演演示并生成词元资产
            </Button>
            <Button variant="ghost" icon="download" onClick={onExportMarkdown}>
              导出当前素材报告 (.md)
            </Button>
          </div>
        </div>
      )}

      {/* 脱敏隔离校验清单 */}
      {redactedFacts.length > 0 && (
        <div className="rounded-card bg-warn-soft border border-warn/30 p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 text-caption font-bold text-warn">
            <Glyph name="shield" size={15} />
            <span>以下 {redactedFacts.length} 条「内部脱敏」事实已被自动拦截，不会出现在导出词元资产中：</span>
          </div>
          <ul className="list-disc pl-5 text-caption text-ink-2 space-y-0.5">
            {redactedFacts.map((f) => (
              <li key={f.id}>
                [{f.id} · {f.source}] {f.statement}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
