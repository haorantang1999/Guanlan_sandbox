'use client';

// 观澜沙盘 · 危机公关红蓝对抗推演指挥舱
// 覆盖完整四步闭环：事实与初稿工作台（实时雷区扫描 + 上帝视角变量）
// → ① 左脑审校（规则+LLM双引擎） → ② 右脑推演（SSE流式 + 遥测大屏 + 星图 + 互撕流）
// → ③ 红军定调重写（V1/V2对照 + 真实复测） → ④ 人民链三审存证（一键验签 + 词元电表 + 报告导出）

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSandboxStore } from '@/store/useSandboxStore';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';
import { getReplaySnapshot } from '@data/stage_replay_snapshot';
import { replaySnapshot } from '@/lib/replay';
import { scanTabooWords } from '@/lib/audit/tabooScanner';
import { buildMarkdownReport, downloadTextFile } from '@/lib/exportReport';
import ContagionStarMap from './vfx/ContagionStarMap';
import BrawlFeedStream from './vfx/BrawlFeedStream';
import SniperTarget from './vfx/SniperTarget';
import DefconAlert from './vfx/DefconAlert';
import RedGreenReversal from './vfx/RedGreenReversal';
import TelemetryDashboard from './vfx/TelemetryDashboard';
import AttestationCard from './vfx/AttestationCard';
import {
  ALL_CHANNELS,
  type BrawlComment,
  type Channel,
  type RoundId,
  type RoundTelemetry,
  type SandboxPhase,
} from '@/types/sandbox';

const STEPS: { id: SandboxPhase; num: string; label: string; sub: string }[] = [
  { id: 'audit', num: '01', label: '左脑审校', sub: '事实比对与雷区拦截' },
  { id: 'simulating', num: '02', label: '红蓝推演', sub: '6类网民三轮围攻' },
  { id: 'rewriting', num: '03', label: '红军重写', sub: '四段定调与复测逆转' },
  { id: 'attested', num: '04', label: '存证计费', sub: '三审哈希链与词元电表' },
];

const PHASE_INDEX: Record<SandboxPhase, number> = {
  idle: -1,
  audit: 0,
  simulating: 1,
  rewriting: 2,
  attested: 3,
};

export default function Sandbox() {
  const store = useSandboxStore();
  const [mode, setMode] = useState<'live' | 'replay'>('live');
  const [replaySpeed, setReplaySpeed] = useState<'normal' | 'fast'>('normal');
  const [busy, setBusy] = useState(false);

  // 可编辑声明字段（与 store.draft 实时同步）
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftChannels, setDraftChannels] = useState<Channel[]>(['官方微博', '官方公众号']);

  // 新增事实输入
  const [newFactSource, setNewFactSource] = useState('');
  const [newFactStatement, setNewFactStatement] = useState('');

  // 上帝视角自定义突发事件输入
  const [customInjectText, setCustomInjectText] = useState('');
  const [customInjectRound, setCustomInjectRound] = useState<RoundId>('r2_6h');

  // 签发人名称
  const [signerName, setSignerName] = useState('企业公关负责人');

  // 用于随时中止 SSE 或离线回放的 AbortController
  const abortRef = useRef<AbortController | null>(null);

  // 初始化：解析 URL ?mode=stage_replay 与 ?preset=...
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get('mode');
    const urlPreset = params.get('preset');

    if (urlMode === 'stage_replay' || urlMode === 'replay') {
      setMode('replay');
    }

    const initialPresetId = urlPreset && getPreset(urlPreset) ? urlPreset : DEMO_PRESETS[0].id;
    const preset = getPreset(initialPresetId);
    if (preset) {
      store.setActivePresetId(preset.id);
      store.setFactItems(preset.facts);
      store.setDraft(preset.draft);
      setDraftTitle(preset.draft.title);
      setDraftBody(preset.draft.body);
      setDraftChannels(preset.draft.channels);
    }

    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 实时本地雷区扫描（毫秒级）
  const liveTabooHits = useMemo(() => scanTabooWords(draftBody), [draftBody]);

  // 当前激活剧本定义（供展示预设突发事件选项）
  const activePreset = useMemo(
    () => (store.activePresetId ? getPreset(store.activePresetId) : undefined),
    [store.activePresetId],
  );

  // 实时估算总词元与费用（在 Step4 正式出账前也实时跳动）
  const liveTotalTokens =
    store.bill?.tokens ??
    store.tokenUsage.audit + store.tokenUsage.simulate + store.tokenUsage.rewrite;
  const liveTotalCost =
    store.bill?.total ?? Number((((liveTotalTokens / 1000) * 0.02) * 1.15).toFixed(4));

  const syncDraftToStore = (title: string, body: string, channels: Channel[]) => {
    store.setDraft({ title, body, channels });
  };

  const handleTitleChange = (val: string) => {
    setDraftTitle(val);
    syncDraftToStore(val, draftBody, draftChannels);
  };

  const handleBodyChange = (val: string) => {
    setDraftBody(val);
    syncDraftToStore(draftTitle, val, draftChannels);
  };

  const toggleChannel = (ch: Channel) => {
    const next = draftChannels.includes(ch)
      ? draftChannels.filter((c) => c !== ch)
      : [...draftChannels, ch];
    setDraftChannels(next);
    syncDraftToStore(draftTitle, draftBody, next);
  };

  const handleAbort = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    store.setStreaming('');
  };

  const handleReset = () => {
    handleAbort();
    store.reset();
    setDraftTitle('');
    setDraftBody('');
    setDraftChannels(['官方微博', '官方公众号']);
  };

  const loadPreset = (id: string) => {
    handleAbort();
    const preset = getPreset(id);
    if (!preset) return;
    store.reset();
    store.setActivePresetId(preset.id);
    store.setFactItems(preset.facts);
    store.setDraft(preset.draft);
    setDraftTitle(preset.draft.title);
    setDraftBody(preset.draft.body);
    setDraftChannels(preset.draft.channels);
    store.setPhase('idle');
  };

  const handleAddFact = () => {
    const stmt = newFactStatement.trim();
    if (!stmt) return;
    store.addFactItem({
      id: `f${store.factItems.length + 1}`,
      source: newFactSource.trim() || '内部核查',
      statement: stmt,
      citable: true,
    });
    setNewFactSource('');
    setNewFactStatement('');
  };

  const handleAddCustomInject = () => {
    const desc = customInjectText.trim();
    if (!desc) return;
    store.addInject({
      id: `custom_${Date.now()}`,
      description: desc,
      atRound: customInjectRound,
    });
    setCustomInjectText('');
  };

  // 一键采纳审校替换建议
  const handleApplySuggestion = (quote: string, suggestion: string) => {
    if (!quote || !draftBody.includes(quote)) return;
    const cleaned = suggestion
      .replace(/^建议替换为[:：]\s*/, '')
      .replace(/^改为[「“"]?/, '')
      .replace(/[」”"]$/, '')
      .trim();
    if (!cleaned) return;
    const nextBody = draftBody.replace(quote, cleaned);
    handleBodyChange(nextBody);
  };

  // 路演回放：加载当前剧本对应的预录制快照，零网络零 LLM 零卡顿
  const runReplay = async () => {
    handleAbort();
    const currentPresetId = store.activePresetId ?? DEMO_PRESETS[0].id;
    const savedInjects = [...store.injectEvents];
    const snapshot = getReplaySnapshot(currentPresetId);

    store.reset();
    store.setActivePresetId(currentPresetId);
    savedInjects.forEach((e) => store.addInject(e));

    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    store.setError(null);

    try {
      await replaySnapshot(
        snapshot,
        {
          setFactItems: store.setFactItems,
          setDraft: (d) => {
            store.setDraft(d);
            setDraftTitle(d.title);
            setDraftBody(d.body);
            setDraftChannels(d.channels);
          },
          setAudit: store.setAudit,
          appendComment: store.appendComment,
          appendTelemetry: store.appendTelemetry,
          setRewrite: store.setRewrite,
          setReceipt: store.setReceipt,
          setBill: store.setBill,
          setPhase: store.setPhase,
          setStreaming: store.setStreaming,
        },
        {
          delayMs: replaySpeed === 'fast' ? 180 : 380,
          signal: controller.signal,
          injectEvents: savedInjects,
        },
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  };

  // Step 1: 左脑审校
  const runAudit = async () => {
    if (!draftBody.trim()) {
      store.setError('请先输入或载入拟发布声明初稿（V1）');
      return;
    }
    setBusy(true);
    store.setError(null);
    store.setPhase('audit');
    store.setStreaming('Step 1/4 左脑合规审校：规则词典秒扫 + 事实冲突核查…');
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facts: store.factItems, draftBody }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || '审校请求失败');
      store.setAudit(data);
      if (typeof data.usageTokens === 'number') {
        store.setStageTokens('audit', data.usageTokens);
      }
    } catch (e) {
      store.setError(e instanceof Error ? e.message : String(e));
    } finally {
      store.setStreaming('');
      setBusy(false);
    }
  };

  // Step 2: 右脑红蓝对抗推演（SSE 流式）
  const runSimulation = async () => {
    if (!draftBody.trim()) {
      store.setError('请先输入或载入拟发布声明初稿（V1）');
      return;
    }
    handleAbort();
    const controller = new AbortController();
    abortRef.current = controller;

    // 清空上一轮推演数据，防止重复叠加与 key 冲突
    store.clearSimulation();
    setBusy(true);
    store.setPhase('simulating');
    store.setError(null);
    store.setStreaming('Step 2/4 正在调度 6 类本土化网民智能体进入舆论场…');

    const handleSseBlock = (block: string) => {
      const dataLine = block
        .split('\n')
        .find((l) => l.startsWith('data: '));
      if (!dataLine) return;
      try {
        const payload = JSON.parse(dataLine.slice(6));
        if (payload.type === 'round_start') {
          store.setStreaming(`Step 2/4 右脑对抗推演：${payload.data?.label ?? ''}…`);
        } else if (payload.type === 'inject') {
          store.setStreaming(`⚠️ 突发变量注入：${payload.data?.description ?? ''}`);
        } else if (payload.type === 'comment') {
          store.appendComment(payload.data as BrawlComment);
        } else if (payload.type === 'telemetry') {
          store.appendTelemetry(payload.data as RoundTelemetry);
        } else if (payload.type === 'usage' && typeof payload.data?.tokens === 'number') {
          store.setStageTokens('simulate', payload.data.tokens);
        } else if (payload.type === 'error') {
          store.setError(String(payload.data));
        }
      } catch {
        // 容错忽略单条损坏 JSON，不中断整体 SSE 流
      }
    };

    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draft: { title: draftTitle, body: draftBody, channels: draftChannels },
          facts: store.factItems,
          injectEvents: store.injectEvents,
        }),
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || `推演接口失败 (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          handleSseBlock(block);
        }
      }
      // 刷新尾部残留 buffer
      if (buffer.trim()) {
        handleSseBlock(buffer);
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) {
        store.setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        store.setStreaming('');
        setBusy(false);
      }
    }
  };

  // Step 3: 红军定调重写 + V2 真实爆雷率复测
  const runRewrite = async () => {
    if (!draftBody.trim()) {
      store.setError('请先输入或载入声明初稿');
      return;
    }
    setBusy(true);
    store.setError(null);
    store.setPhase('rewriting');
    store.setStreaming('Step 3/4 红军首席公关官定调重写，并执行 V2 爆雷率复测…');
    try {
      const lastTele = store.telemetry[store.telemetry.length - 1];
      const res = await fetch('/api/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftBody,
          factText: store.factItems
            .map((f) => `- [${f.id}｜${f.source}｜${f.citable ? '可公开' : '不可公开'}] ${f.statement}`)
            .join('\n'),
          blastRate: lastTele?.blastRate ?? (store.audit ? Math.max(25, 100 - store.audit.score) : 75),
          blueLandmines: store.comments.map((c) => c.text),
          auditIssues: (store.audit?.issues ?? []).map((i) => `「${i.quote}」${i.problem}`),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || '重写失败');
      store.setRewrite(data);
      if (typeof data.usageTokens === 'number') {
        store.setStageTokens('rewrite', data.usageTokens);
      }
    } catch (e) {
      store.setError(e instanceof Error ? e.message : String(e));
    } finally {
      store.setStreaming('');
      setBusy(false);
    }
  };

  // Step 4: 人民链三审三校存证 + 真实词元电表计费
  const runAttest = async () => {
    setBusy(true);
    store.setError(null);
    store.setPhase('attested');
    store.setStreaming('Step 4/4 生成三审三校 Merkle 哈希链与 ECDSA 签发回执…');
    try {
      const uniqueCorpusRefs = new Set([
        ...(store.audit?.corpusRefs ?? []),
        ...(store.rewrite?.corpusRefs ?? []),
      ]);
      const realTokens =
        store.tokenUsage.audit + store.tokenUsage.simulate + store.tokenUsage.rewrite;

      const res = await fetch('/api/attest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auditResultJson: JSON.stringify(store.audit ?? { skipped: true }),
          simulationReportJson: JSON.stringify({
            telemetry: store.telemetry,
            comments: store.comments,
            injectEvents: store.injectEvents,
          }),
          rewriteResultJson: store.rewrite ? JSON.stringify(store.rewrite) : undefined,
          signer: signerName.trim() || '企业公关签发人',
          tokens: realTokens,
          corpusHits: uniqueCorpusRefs.size,
          stageUsage: store.tokenUsage,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || '存证失败');
      store.setReceipt(data.receipt);
      store.setBill(data.bill);
    } catch (e) {
      store.setError(e instanceof Error ? e.message : String(e));
    } finally {
      store.setStreaming('');
      setBusy(false);
    }
  };

  const handleExportMarkdown = () => {
    const md = buildMarkdownReport({
      presetName: activePreset?.name,
      facts: store.factItems,
      draft: { title: draftTitle, body: draftBody, channels: draftChannels },
      audit: store.audit,
      comments: store.comments,
      telemetry: store.telemetry,
      injectEvents: store.injectEvents,
      rewrite: store.rewrite,
      receipt: store.receipt,
      bill: store.bill,
    });
    downloadTextFile(`guanlan-report-${Date.now()}.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      presetId: store.activePresetId,
      facts: store.factItems,
      draft: { title: draftTitle, body: draftBody, channels: draftChannels },
      audit: store.audit,
      comments: store.comments,
      telemetry: store.telemetry,
      injectEvents: store.injectEvents,
      rewrite: store.rewrite,
      receipt: store.receipt,
      bill: store.bill,
    };
    downloadTextFile(
      `guanlan-snapshot-${Date.now()}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const latestTele = store.telemetry.length ? store.telemetry[store.telemetry.length - 1] : null;
  const currentStepIdx = PHASE_INDEX[store.phase];
  const isReplay = mode === 'replay';

  return (
    <main className="min-h-screen px-4 sm:px-6 py-6 max-w-6xl mx-auto space-y-6">
      {/* 顶栏：品牌标识 + 模式切换 + 实时词元电表 */}
      <header className="rounded-2xl border border-slate-800/90 bg-slate-950/85 backdrop-blur px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-rose-600 flex items-center justify-center font-black text-white text-lg shadow-lg shadow-blue-950/50">
            澜
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-50">
                观澜沙盘 · 危机公关「红蓝对抗」推演系统
              </h1>
              <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
                OPC 决策工作台
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              发声前先让 6 类本土化网民「压测一遍」 · 事前推演舆情 · 三审三校可信存证
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode('live')}
              className={`px-3 py-1.5 rounded-md transition ${
                !isReplay ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              实时 LLM 推演
            </button>
            <button
              type="button"
              onClick={() => setMode('replay')}
              className={`px-3 py-1.5 rounded-md transition ${
                isReplay ? 'bg-violet-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              路演回放（零卡顿）
            </button>
          </div>

          <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs flex items-center gap-2 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-slate-400">词元电表</span>
            <span className="font-bold text-emerald-400">¥{liveTotalCost.toFixed(4)}</span>
            <span className="text-slate-500 text-[11px]">({liveTotalTokens.toLocaleString()} tok)</span>
          </div>
        </div>
      </header>

      {/* 四步闭环进度指示器 */}
      <nav className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {STEPS.map((step, idx) => {
          const isDone = currentStepIdx > idx || (idx === 3 && Boolean(store.receipt));
          const isCurrent = currentStepIdx === idx;
          return (
            <div
              key={step.id}
              className={`rounded-xl border px-3.5 py-2.5 transition ${
                isCurrent
                  ? 'border-blue-500/60 bg-blue-950/30'
                  : isDone
                    ? 'border-emerald-500/35 bg-emerald-950/15'
                    : 'border-slate-800/80 bg-slate-950/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-mono font-bold ${
                    isCurrent ? 'text-blue-400' : isDone ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  STEP {step.num}
                </span>
                <span className="text-[11px]">
                  {isDone ? '✓' : isCurrent && busy ? '●' : ''}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-100 mt-0.5">{step.label}</div>
              <div className="text-[11px] text-slate-400">{step.sub}</div>
            </div>
          );
        })}
      </nav>

      {/* 剧本快捷载入栏 */}
      <section className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 mr-1">一键演练剧本：</span>
          {DEMO_PRESETS.map((p) => {
            const active = store.activePresetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => loadPreset(p.id)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition ${
                  active
                    ? 'bg-blue-600/20 border-blue-500/60 text-blue-200 font-medium'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {busy && (
            <button
              type="button"
              onClick={handleAbort}
              className="px-3 py-1.5 text-xs rounded-lg border border-amber-500/40 bg-amber-950/40 text-amber-300 hover:bg-amber-950/70 transition"
            >
              ■ 中止运行
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-800 bg-slate-900/70 hover:bg-rose-950/40 hover:border-rose-500/40 text-rose-400 transition"
          >
            重置沙盘
          </button>
        </div>
      </section>

      {/* 输入工作台：左=可编辑事实清单，右=声明初稿 + 实时雷区扫描 */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 已核实事实清单（5 列） */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-950/80 p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">已核实客观事实清单</h2>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {store.factItems.length} 条（点击徽章切换可公开状态）
              </span>
            </div>

            <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
              {store.factItems.length === 0 && (
                <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-800 rounded-lg">
                  可点击上方剧本载入，或在下方手动添加已核实事实
                </div>
              )}
              {store.factItems.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg bg-slate-900/80 border border-slate-800/90 p-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-slate-500">{f.id}</span>
                      <span className="text-sky-300 font-medium">[{f.source}]</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => store.toggleFactCitable(f.id)}
                        className={`text-[10px] px-1.5 py-0.5 rounded border transition ${
                          f.citable
                            ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-950/60 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {f.citable ? '可公开' : '内部脱敏'}
                      </button>
                      <button
                        type="button"
                        onClick={() => store.removeFactItem(f.id)}
                        className="text-slate-500 hover:text-rose-400 px-1"
                        title="删除该事实"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  <p className="text-slate-200 leading-relaxed">{f.statement}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 新增事实表单 */}
          <div className="pt-2 border-t border-slate-800/80 flex gap-2">
            <input
              type="text"
              value={newFactSource}
              onChange={(e) => setNewFactSource(e.target.value)}
              placeholder="信源（如市监通报）"
              className="w-28 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={newFactStatement}
              onChange={(e) => setNewFactStatement(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddFact()}
              placeholder="新增客观事实，按回车添加…"
              className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={handleAddFact}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 transition"
            >
              添加
            </button>
          </div>
        </div>

        {/* 拟发布声明初稿 V1（7 列） */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-100">拟发布公关声明初稿（V1）</h2>
            <div className="flex items-center gap-2 text-[11px] tabular-nums">
              <span className="text-slate-400">{draftBody.length} 字</span>
              {liveTabooHits.length > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-rose-950/80 text-rose-300 border border-rose-500/40 font-medium">
                  ⚡ 实时检出 {liveTabooHits.length} 处高危雷区词
                </span>
              ) : draftBody.trim() ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">
                  ✓ 词典初筛无高危官话
                </span>
              ) : null}
            </div>
          </div>

          <input
            type="text"
            value={draftTitle}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="声明标题（如：关于某事件的情况说明）"
            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm font-medium text-slate-100 focus:outline-none focus:border-blue-500"
          />

          <textarea
            value={draftBody}
            onChange={(e) => handleBodyChange(e.target.value)}
            rows={5}
            placeholder="粘贴拟发布的声明 / 致歉信 / 通报正文…"
            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-3 text-sm text-slate-100 leading-relaxed resize-y focus:outline-none focus:border-blue-500"
          />

          {/* 实时雷区词预警条 */}
          {liveTabooHits.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500">雷区预警：</span>
              {liveTabooHits.map((hit) => (
                <span
                  key={hit.word}
                  title={`[${hit.group}] 建议：${hit.suggestion}`}
                  className="px-2 py-0.5 rounded bg-rose-950/70 text-rose-300 border border-rose-500/30 cursor-help"
                >
                  {hit.word}
                </span>
              ))}
            </div>
          )}

          {/* 拟发布渠道多选 */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-slate-500 mr-1">拟发布渠道：</span>
            {ALL_CHANNELS.map((ch) => {
              const selected = draftChannels.includes(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleChannel(ch)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition ${
                    selected
                      ? 'bg-blue-600/20 border-blue-500/50 text-blue-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {selected ? '✓ ' : ''}
                  {ch}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 上帝视角：突发黑天鹅变量注入面板 */}
      <section className="rounded-xl border border-amber-500/25 bg-amber-950/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-amber-200">
              ⚡ 上帝视角 · 突发黑天鹅变量注入（可选）
            </h2>
            <p className="text-[11px] text-slate-400">
              在推演前勾选或自定义突发变量（如曝光内部截图、监管介入），观察舆情爆雷率在指定回合的剧烈跳变
            </p>
          </div>
          {store.injectEvents.length > 0 && (
            <button
              type="button"
              onClick={store.clearInjects}
              className="text-[11px] text-amber-300 hover:underline"
            >
              清空已选变量（{store.injectEvents.length}）
            </button>
          )}
        </div>

        {/* 剧本预设突发变量 */}
        {activePreset && activePreset.injectOptions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {activePreset.injectOptions.map((opt) => {
              const active = store.injectEvents.some((e) => e.id === opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    active
                      ? store.removeInject(opt.id)
                      : store.addInject({
                          id: opt.id,
                          description: opt.description,
                          atRound: 'r2_6h',
                        })
                  }
                  className={`text-xs px-3 py-1.5 rounded-lg border text-left transition ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-medium'
                      : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-amber-500/40'
                  }`}
                >
                  {active ? '✓ [6h破圈期注入] ' : '+ '}
                  {opt.description}
                </button>
              );
            })}
          </div>
        )}

        {/* 自定义突发变量 */}
        <div className="flex flex-wrap gap-2">
          <select
            value={customInjectRound}
            onChange={(e) => setCustomInjectRound(e.target.value as RoundId)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="r1_1h">1h 发酵期注入</option>
            <option value="r2_6h">6h 破圈期注入</option>
            <option value="r3_24h">24h 定调期注入</option>
          </select>
          <input
            type="text"
            value={customInjectText}
            onChange={(e) => setCustomInjectText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddCustomInject()}
            placeholder="自定义突发黑天鹅事件（如：媒体曝光高管不当发言录屏）…"
            className="flex-1 min-w-[220px] bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-amber-500"
          />
          <button
            type="button"
            onClick={handleAddCustomInject}
            className="px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 text-amber-200 border border-amber-500/40 text-xs font-medium transition"
          >
            注入变量
          </button>
        </div>

        {/* 已挂载变量列表 */}
        {store.injectEvents.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {store.injectEvents.map((inj) => (
              <span
                key={inj.id}
                className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 text-amber-200"
              >
                <span className="font-mono text-amber-400">[{inj.atRound}]</span>
                {inj.description}
                <button
                  type="button"
                  onClick={() => store.removeInject(inj.id)}
                  className="text-amber-400 hover:text-white ml-0.5"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 核心动作控制栏 */}
      <section className="rounded-xl border border-slate-800 bg-slate-950/90 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isReplay ? (
            <>
              <button
                type="button"
                onClick={runReplay}
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-40 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition"
              >
                ▶ 一键回放完整四步推演（{activePreset?.name ?? '默认剧本'}）
              </button>
              <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setReplaySpeed('normal')}
                  className={`px-2.5 py-1 rounded-md ${
                    replaySpeed === 'normal' ? 'bg-slate-700 text-white' : 'text-slate-400'
                  }`}
                >
                  路演节奏 1x
                </button>
                <button
                  type="button"
                  onClick={() => setReplaySpeed('fast')}
                  className={`px-2.5 py-1 rounded-md ${
                    replaySpeed === 'fast' ? 'bg-slate-700 text-white' : 'text-slate-400'
                  }`}
                >
                  快速预览 2x
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={runAudit}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-sm font-semibold text-white transition"
              >
                ① 左脑审校
              </button>
              <button
                type="button"
                onClick={runSimulation}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-sm font-semibold text-white transition"
              >
                ② 红蓝推演
              </button>
              <button
                type="button"
                onClick={runRewrite}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-sm font-semibold text-white transition"
              >
                ③ 红军重写
              </button>
              <button
                type="button"
                onClick={runAttest}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-sm font-semibold text-white transition"
              >
                ④ 存证计费
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">签发人：</span>
          <input
            type="text"
            value={signerName}
            onChange={(e) => setSignerName(e.target.value)}
            className="w-32 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </section>

      {/* 实时状态条 / 错误提示 */}
      {busy && store.streaming && (
        <div className="rounded-xl border border-blue-500/40 bg-blue-950/30 px-4 py-2.5 text-xs text-blue-200 flex items-center gap-2.5">
          <span className="inline-block w-2 h-2 rounded-full bg-blue-400 animate-ping" />
          <span>{store.streaming}</span>
        </div>
      )}

      {store.error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-2">
          <span>⚠️ {store.error}</span>
          <button
            type="button"
            onClick={() => store.setError(null)}
            className="text-rose-300 hover:text-white shrink-0"
          >
            关闭
          </button>
        </div>
      )}

      {/* Step 1 输出：狙击标靶（左脑审校） */}
      {store.audit && (
        <section className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">
              一审 · 左脑合规审校与句级狙击标靶
            </h2>
            <span className="text-[11px] text-slate-500">点击「采纳建议」可直接修正初稿 V1</span>
          </div>
          <SniperTarget audit={store.audit} onApplySuggestion={handleApplySuggestion} />
        </section>
      )}

      {/* Step 2 输出：DEFCON 警报 + 感染星图 + 遥测大屏 + 盖楼互撕流 */}
      {latestTele && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 flex flex-col">
            <DefconAlert
              blastRate={latestTele.blastRate}
              roundLabel={latestTele.label}
              focusShift={latestTele.focusShift}
            />
          </div>
          <div className="lg:col-span-7">
            <ContagionStarMap comments={store.comments} />
          </div>
        </section>
      )}

      {store.telemetry.length > 0 && <TelemetryDashboard telemetry={store.telemetry} />}

      {store.comments.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">
            二审 · 盖楼互撕评论区攻防实录
          </h2>
          <BrawlFeedStream comments={store.comments} />
        </section>
      )}

      {/* Step 3 输出：红绿逆转 + V1/V2 并排对照 */}
      {store.rewrite && (
        <RedGreenReversal rewrite={store.rewrite} originalDraftBody={draftBody} />
      )}

      {/* Step 4 输出：人民链三审三校存证证书 + 词元电表明细 + 报告导出 */}
      {store.receipt && (
        <AttestationCard
          receipt={store.receipt}
          bill={store.bill}
          onExportMarkdown={handleExportMarkdown}
          onExportJson={handleExportJson}
        />
      )}
    </main>
  );
}
