// 前端工作流编排（四步闭环 + 路演回放 + 二次复测）
// 从 Sandbox.tsx 中抽离全部业务流程：组件只负责渲染与触发，不承载业务逻辑（PRD §5.1 模块边界）。
// 所有动作通过 useSandboxStore.getState() 读取最新状态，避免 React 闭包陈旧值问题。

import { useSandboxStore, selectCorpusRefs, selectWorkflowSnapshot } from '@/store/useSandboxStore';
import { useAttestLedgerStore } from '@/store/useAttestLedgerStore';
import { checkAction, type WorkflowAction } from '@/lib/domain/workflow';
import { inputFingerprint } from '@/lib/domain/facts';
import { extractReplacement } from '@/lib/audit/tabooScanner';
import { replaySnapshot, type ReplaySnapshot } from '@/lib/replay';
import { isAbortError, postJSON, streamSSE } from './api';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';
import { getReplaySnapshot } from '@data/stage_replay_snapshot';
import type {
  AttestationPayload,
  AttestationReceipt,
  AuditResult,
  RewriteResult,
  TokenBill,
  UsageTicket,
  VerifyResult,
} from '@/types/sandbox';

const store = () => useSandboxStore.getState();

/** 当前运行中的请求/回放的取消控制器（页面级单例） */
let current: AbortController | null = null;

function begin(): AbortController {
  current?.abort();
  const c = new AbortController();
  current = c;
  store().setBusy(true);
  store().setError(null);
  return c;
}

function end(c: AbortController) {
  if (current === c) {
    current = null;
    store().setBusy(false);
    store().setStreaming('');
  }
}

function fail(e: unknown) {
  if (!isAbortError(e)) store().setError(e instanceof Error ? e.message : String(e));
}

function guard(action: WorkflowAction): boolean {
  const res = checkAction(action, selectWorkflowSnapshot(store()));
  if (!res.ok) store().setError(res.reason ?? '当前无法执行该步骤');
  return res.ok;
}

export function abort() {
  current?.abort();
  current = null;
  store().setBusy(false);
  store().setStreaming('');
}

export function loadPresetById(id: string) {
  abort();
  const preset = getPreset(id) ?? DEMO_PRESETS[0];
  store().loadPreset(preset);
}

export function resetSandbox() {
  abort();
  store().reset();
}

// ---------- Step 1 ----------

export async function runAudit(): Promise<boolean> {
  if (!guard('audit')) return false;
  const c = begin();
  const s = store();
  const fp = inputFingerprint(s.draft, s.factItems);
  s.setPhase('audit');
  s.setStreaming('Step 1/4 左脑合规审校：规则词典秒扫 + 事实冲突核查…');
  try {
    const data = await postJSON<AuditResult>('/api/audit', { facts: s.factItems, draftBody: s.draft.body }, c.signal);
    store().setAudit(data, fp);
    store().setStageUsage('audit', data.usageTokens ?? 0, data.usageTicket);
    return true;
  } catch (e) {
    fail(e);
    return false;
  } finally {
    end(c);
  }
}

/** 一键采纳审校建议：仅在能提取出可替换短语时修改初稿 */
export function applySuggestion(quote: string, suggestion: string): boolean {
  const replacement = extractReplacement(quote, suggestion);
  if (!replacement) {
    store().setError('该条建议为描述性意见，无法自动替换，请手动修改初稿');
    return false;
  }
  return store().replaceInDraft(quote, replacement);
}

// ---------- Step 2 ----------

export async function runSimulation(): Promise<boolean> {
  if (!guard('simulate')) return false;
  const c = begin();
  const s = store();
  const fp = inputFingerprint(s.draft, s.factItems);
  s.clearSimulation();
  s.setPhase('simulating');
  s.setStreaming('Step 2/4 正在调度 6 类本土化网民智能体进入舆论场…');
  let completed = false;
  try {
    await streamSSE(
      '/api/simulate',
      { draft: s.draft, facts: s.factItems, injectEvents: s.injectEvents },
      (evt) => {
        const st = store();
        switch (evt.type) {
          case 'round_start':
            st.setStreaming(`Step 2/4 右脑对抗推演：${evt.data.label}…`);
            break;
          case 'inject':
            st.setStreaming(`⚠️ 突发变量注入：${evt.data.description}`);
            break;
          case 'comment':
            st.appendComment(evt.data);
            break;
          case 'telemetry':
            st.appendTelemetry(evt.data);
            break;
          case 'usage':
            st.setStageUsage('simulate', evt.data.tokens);
            break;
          case 'done':
            st.setStageUsage('simulate', evt.data.totalTokens, evt.data.ticket);
            st.markSimulationComplete(fp, evt.data.elapsedMs);
            completed = true;
            break;
          case 'error':
            st.setError(evt.data);
            break;
        }
      },
      c.signal,
    );
    return completed;
  } catch (e) {
    fail(e);
    return false;
  } finally {
    end(c);
  }
}

// ---------- 组合编排：一审 + 二审连跑 ----------

/** 从推演工作台一键启动：先执行一审左脑合规审校，通过后自动衔接二审 6 类模拟公众 3 轮压测 */
export async function runAuditAndSimulate(): Promise<{ audited: boolean; simulated: boolean }> {
  const audited = await runAudit();
  if (!audited) return { audited: false, simulated: false };
  const simulated = await runSimulation();
  return { audited: true, simulated };
}

// ---------- Step 3 ----------

export async function runRewrite(): Promise<boolean> {
  if (!guard('rewrite')) return false;
  const c = begin();
  const s = store();
  s.setPhase('rewriting');
  s.setStreaming('Step 3/4 首席公关官定调重写，并执行 V2 爆雷率复测…');
  try {
    const lastTele = s.telemetry[s.telemetry.length - 1];
    const data = await postJSON<RewriteResult>(
      '/api/rewrite',
      {
        draft: s.draft,
        facts: s.factItems,
        ...(lastTele ? { blastRate: lastTele.blastRate } : {}),
        comments: s.comments,
        auditIssues: s.audit?.issues ?? [],
        ...(s.audit ? { auditScore: s.audit.score } : {}),
      },
      c.signal,
    );
    store().setRewrite(data);
    store().setStageUsage('rewrite', data.usageTokens ?? 0, data.usageTicket);
    return true;
  } catch (e) {
    fail(e);
    return false;
  } finally {
    end(c);
  }
}

/** 采纳 V2 并二次入沙盘复测：V2 → 一审 → 二审，用真实推演验证爆雷率逆转 */
export async function retestWithRewrite(): Promise<void> {
  if (!guard('retest')) return;
  if (store().mode === 'replay') {
    store().setError('二次入沙盘复测需要实时 LLM 推演，请切换到「实时 LLM 推演」模式');
    return;
  }
  abort();
  if (!store().adoptRewriteAsDraft()) return;
  if (await runAudit()) await runSimulation();
}

// ---------- Step 4 ----------

export function buildCurrentAttestationPayload(): AttestationPayload | null {
  const s = store();
  if (!s.audit) return null;
  return {
    audit: { facts: s.factItems, draft: s.draft, result: s.audit },
    simulation: { draft: s.draft, injectEvents: s.injectEvents, comments: s.comments, telemetry: s.telemetry },
    ...(s.rewrite ? { rewrite: s.rewrite } : {}),
  };
}

function recordReceiptToLedger(receipt: AttestationReceipt, bill: TokenBill | null, payload: AttestationPayload | null) {
  const s = store();
  const preset = s.activePresetId ? getPreset(s.activePresetId) : undefined;
  useAttestLedgerStore.getState().addRecord({
    presetName: preset?.name,
    draftTitle: s.draft.title || '未命名声明',
    factCount: s.factItems.length,
    citableFactCount: s.factItems.filter((f) => f.citable).length,
    receipt,
    bill,
    payload,
  });
}

async function requestAttestation(
  signal: AbortSignal,
  meterSourceHint?: 'replay_snapshot',
): Promise<{ receipt: AttestationReceipt; bill: TokenBill; payload: AttestationPayload }> {
  const s = store();
  const payload = buildCurrentAttestationPayload();
  if (!payload) throw new Error('缺少一审结果，无法存证');
  const tickets = Object.values(s.usageTickets).filter((t): t is UsageTicket => Boolean(t));
  const res = await postJSON<{ receipt: AttestationReceipt; bill: TokenBill }>(
    '/api/attest',
    {
      payload,
      signer: s.signerName.trim() || '企业公关签发人',
      usageTickets: tickets,
      stageUsage: s.tokenUsage,
      corpusRefs: selectCorpusRefs(s),
      ...(meterSourceHint ? { meterSourceHint } : {}),
    },
    signal,
  );
  return { ...res, payload };
}

export async function runAttest(): Promise<boolean> {
  if (!guard('attest')) return false;
  const c = begin();
  store().setPhase('attested');
  store().setStreaming('Step 4/4 生成三审三校 Merkle 哈希链与 ECDSA 签发回执…');
  try {
    const { receipt, bill, payload } = await requestAttestation(c.signal);
    store().setReceipt(receipt);
    store().setBill(bill);
    recordReceiptToLedger(receipt, bill, payload);
    return true;
  } catch (e) {
    fail(e);
    return false;
  } finally {
    end(c);
  }
}

/** 独立核验任意存证回执（可选携带三审原文复算内容哈希） */
export async function verifyCustomAttestation(
  receipt: AttestationReceipt,
  payload?: AttestationPayload,
): Promise<VerifyResult> {
  return postJSON<VerifyResult>('/api/attest/verify', { receipt, ...(payload ? { payload } : {}) });
}

/** 一键验签：携带三审原文，服务端复算内容哈希 */
export async function verifyReceipt(): Promise<VerifyResult> {
  const s = store();
  if (!s.receipt) throw new Error('尚无存证回执');
  const payload = buildCurrentAttestationPayload();
  return verifyCustomAttestation(s.receipt, payload ?? undefined);
}

/** 防篡改演练：故意篡改初稿正文的 1 个字符后提交验签，现场验证人民链 Merkle 原文复算拦截 */
export async function verifyTamperDemo(): Promise<VerifyResult> {
  const s = store();
  if (!s.receipt) throw new Error('尚无存证回执');
  const payload = buildCurrentAttestationPayload();
  if (!payload) throw new Error('缺少三审原文，无法执行防篡改演练');
  const mutated: AttestationPayload = {
    ...payload,
    audit: {
      ...payload.audit,
      draft: { ...payload.audit.draft, body: `${payload.audit.draft.body}（已篡改一字）` },
    },
  };
  return verifyCustomAttestation(s.receipt, mutated);
}

// ---------- 路演回放 ----------

export async function runReplay(): Promise<void> {
  const s0 = store();
  const presetId = s0.activePresetId ?? DEMO_PRESETS[0].id;
  const savedInjects = [...s0.injectEvents];
  const snapshot: ReplaySnapshot = getReplaySnapshot(presetId);

  abort();
  const preset = getPreset(presetId);
  if (preset) store().loadPreset(preset);
  savedInjects.forEach((e) => store().addInject(e));

  const c = begin();
  const st = store();
  try {
    await replaySnapshot(
      snapshot,
      {
        setFactItems: st.setFactItems,
        setDraft: st.setDraft,
        setAudit: (a) => store().setAudit(a),
        appendComment: st.appendComment,
        appendTelemetry: st.appendTelemetry,
        setRewrite: st.setRewrite,
        setReceipt: st.setReceipt,
        setBill: st.setBill,
        setPhase: st.setPhase,
        setStreaming: st.setStreaming,
        setStageUsage: (stage, tokens) => store().setStageUsage(stage, tokens),
        onSimulationComplete: () => {
          const s = store();
          s.markSimulationComplete(inputFingerprint(s.draft, s.factItems), null);
        },
      },
      {
        delayMs: st.replaySpeed === 'fast' ? 180 : 380,
        signal: c.signal,
        injectEvents: savedInjects,
        // 用回放后实际展示的数据（含突发变量叠加）现场存证，回执与页面内容严格一致
        attest: async () => {
          const res = await requestAttestation(c.signal, 'replay_snapshot');
          recordReceiptToLedger(res.receipt, res.bill, res.payload);
          return { receipt: res.receipt, bill: res.bill };
        },
      },
    );
  } catch (e) {
    fail(e);
  } finally {
    end(c);
  }
}
