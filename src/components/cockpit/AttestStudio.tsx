'use client';

// 视图 5 完整工作区：存证与词元中心（AttestStudio）
// 4 大可交互子功能区（顶栏分段切换，零长页面下滑）：
//   1. 三审存证与记录簿：签发人设置 + 三审锚点进度 + 人民链三审证书 + 本地存证历史账本
//   2. 防篡改验真台：交互式「亲手改一字」防篡改实验 + 外部回执 JSON/快照上传独立验签 + 平台密钥与 OpenAPI 槽位
//   3. 词元电表与信源库：实时电表拆解 + OPC 规模化成本测算器 + 人民信源主流价值语料库命中追踪
//   4. 脱敏词元资产：三段清洗流水线 + 实时 .jsonl 预览/复制/下载 + 可信底座内生机制

import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  Callout,
  EcoBadge,
  Glyph,
  MonoLabel,
  Panel,
  SectionHeader,
  Segmented,
  SimulatedMark,
  Tag,
  TextArea,
  TextInput,
} from '@/components/ui';
import {
  buildCurrentAttestationPayload,
  runAttest,
  runReplay,
  verifyCustomAttestation,
  verifyReceipt,
  verifyTamperDemo,
} from '@/lib/client/workflow';
import { LIMITS } from '@/lib/contracts/limits';
import { checkAction } from '@/lib/domain/workflow';
import { estimateLiveCost } from '@/lib/billing/tokenMeter';
import { useAttestLedgerStore, type AttestLedgerRecord } from '@/store/useAttestLedgerStore';
import { selectCorpusRefs, selectWorkflowSnapshot, useSandboxStore } from '@/store/useSandboxStore';
import type { AttestationPayload, AttestationReceipt, VerifyResult } from '@/types/sandbox';
import AttestationCertificate from './AttestationCertificate';
import { TokenAssetWorkshop, TokenMeterStudio } from './TokenFactoryPanel';
import { TrustFoundations } from './TrustFoundations';
import type { CockpitTab } from './TopNav';

type AttestSubTab = 'seal' | 'verify' | 'meter' | 'assets';

interface PlatformKeyStatus {
  mode: string;
  simulated: boolean;
  curve: string;
  hashAlgorithm: string;
  keyId: string;
  publicKeyPem: string;
  persistentEnvConfigured: boolean;
  openApiSlot: string;
}

export interface AttestStudioProps {
  onNavigate: (tab: CockpitTab) => void;
  onExportMarkdown: () => void;
  onExportJson: () => void;
  onExportTokenJsonl: () => void;
}

/** 独立的「防篡改验真台」：支持交互式改一字验真 + 粘贴/上传外部回执 JSON 验签 + 平台公钥查看 */
function VerificationLab({
  activeReceipt,
  activePayload,
  onQuickReplay,
}: {
  activeReceipt: AttestationReceipt | null;
  activePayload: AttestationPayload | null;
  onQuickReplay: () => void;
}) {
  const busy = useSandboxStore((s) => s.busy);

  // 1. 平台签发密钥实时状态
  const [keyStatus, setKeyStatus] = useState<PlatformKeyStatus | null>(null);
  const [pemOpen, setPemOpen] = useState(false);

  // 2. 交互式防篡改实验室（可亲手修改声明正文或签发人后提交复算）
  const [tamperDraft, setTamperDraft] = useState('');
  const [tamperSigner, setTamperSigner] = useState('');
  const [tamperResult, setTamperResult] = useState<VerifyResult | null>(null);
  const [tamperErr, setTamperErr] = useState<string | null>(null);
  const [tamperLoading, setTamperLoading] = useState(false);

  // 3. 外部回执 JSON / 快照独立核验
  const [rawJson, setRawJson] = useState('');
  const [extResult, setExtResult] = useState<VerifyResult | null>(null);
  const [extErr, setExtErr] = useState<string | null>(null);
  const [extLoading, setExtLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/attest/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PlatformKeyStatus | null) => {
        if (active && d) setKeyStatus(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // 同步当前存证原文到防篡改实验输入框
  useEffect(() => {
    if (activeReceipt && activePayload) {
      setTamperDraft(activePayload.audit.draft.body);
      setTamperSigner(activeReceipt.signer);
      setTamperResult(null);
      setTamperErr(null);
    }
  }, [activeReceipt, activePayload]);

  const runInteractiveVerify = async (overrideDraft?: string, overrideSigner?: string) => {
    if (!activeReceipt || !activePayload) return;
    const nextDraft = overrideDraft ?? tamperDraft;
    const nextSigner = overrideSigner ?? tamperSigner;
    if (overrideDraft !== undefined) setTamperDraft(overrideDraft);
    if (overrideSigner !== undefined) setTamperSigner(overrideSigner);

    setTamperLoading(true);
    setTamperErr(null);
    try {
      const testReceipt: AttestationReceipt = { ...activeReceipt, signer: nextSigner };
      const testPayload: AttestationPayload = {
        ...activePayload,
        audit: {
          ...activePayload.audit,
          draft: { ...activePayload.audit.draft, body: nextDraft },
        },
      };
      setTamperResult(await verifyCustomAttestation(testReceipt, testPayload));
    } catch (e) {
      setTamperResult(null);
      setTamperErr(e instanceof Error ? e.message : '复算验真请求失败');
    } finally {
      setTamperLoading(false);
    }
  };

  const handleLoadActiveToJson = () => {
    if (!activeReceipt) return;
    setRawJson(
      JSON.stringify(
        {
          receipt: activeReceipt,
          ...(activePayload ? { payload: activePayload } : {}),
        },
        null,
        2,
      ),
    );
    setExtResult(null);
    setExtErr(null);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawJson(text);
      setExtResult(null);
      setExtErr(null);
    } catch {
      setExtErr('读取文件失败，请确认上传的是有效的 .json 快照或回执文件');
    } finally {
      e.target.value = '';
    }
  };

  const handleVerifyExternal = async () => {
    setExtErr(null);
    setExtResult(null);
    const trimmed = rawJson.trim();
    if (!trimmed) {
      setExtErr('请先粘贴回执 JSON、点击「载入当前回执」或上传导出的快照文件');
      return;
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      setExtErr('JSON 格式解析失败，请检查括号与引号是否完整');
      return;
    }

    // 兼容三种常见结构：{ receipt, payload }、完整导出快照（含 receipt + audit + draft + facts）、裸 receipt
    let receipt: AttestationReceipt | null = null;
    let payload: AttestationPayload | undefined;

    if (parsed.receipt && typeof parsed.receipt === 'object') {
      receipt = parsed.receipt as AttestationReceipt;
      if (parsed.payload && typeof parsed.payload === 'object') {
        payload = parsed.payload as AttestationPayload;
      } else if (parsed.audit && parsed.draft && Array.isArray(parsed.facts)) {
        payload = {
          audit: {
            facts: parsed.facts as AttestationPayload['audit']['facts'],
            draft: parsed.draft as AttestationPayload['audit']['draft'],
            result: parsed.audit as AttestationPayload['audit']['result'],
          },
          simulation: {
            draft: parsed.draft as AttestationPayload['simulation']['draft'],
            injectEvents: (parsed.injectEvents as AttestationPayload['simulation']['injectEvents']) ?? [],
            comments: (parsed.comments as AttestationPayload['simulation']['comments']) ?? [],
            telemetry: (parsed.telemetry as AttestationPayload['simulation']['telemetry']) ?? [],
          },
          ...(parsed.rewrite ? { rewrite: parsed.rewrite as AttestationPayload['rewrite'] } : {}),
        };
      }
    } else if (typeof parsed.merkleRoot === 'string' && typeof parsed.txHash === 'string') {
      receipt = parsed as unknown as AttestationReceipt;
    }

    if (!receipt) {
      setExtErr('未在 JSON 中找到有效的存证回执字段（需包含 merkleRoot / txHash 或顶层 receipt 对象）');
      return;
    }

    setExtLoading(true);
    try {
      setExtResult(await verifyCustomAttestation(receipt, payload));
    } catch (e) {
      setExtErr(e instanceof Error ? e.message : '独立核验失败');
    } finally {
      setExtLoading(false);
    }
  };

  const draftModified = Boolean(activePayload && tamperDraft !== activePayload.audit.draft.body);
  const signerModified = Boolean(activeReceipt && tamperSigner !== activeReceipt.signer);

  return (
    <div className="space-y-6">
      {/* A. 交互式防篡改实验台 */}
      <Panel tone="shell" className="border-[1.5px] border-ink space-y-5">
        <SectionHeader
          level={2}
          index="LAB 01"
          en="INTERACTIVE TAMPER VERIFICATION"
          title="亲手改一字 · 人民链防篡改实验台"
          desc="尝试修改下方已封存声明正文中的任意一个字，或冒改签发人姓名，点击提交复算即可现场观察 Merkle 哈希与 ECDSA 签名的实时拦截机制"
          aside={
            <div className="flex flex-wrap items-center gap-2">
              <EcoBadge kind="chain" compact />
              <SimulatedMark>架构级模拟</SimulatedMark>
            </div>
          }
        />

        {activeReceipt && activePayload ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-caption font-bold text-ink">已封存的声明正文（可直接修改任意字符测试）</span>
                  {draftModified ? (
                    <Tag tone="danger">正文已被修改</Tag>
                  ) : (
                    <Tag tone="ok">与封存原文一致</Tag>
                  )}
                </div>
                <TextArea
                  rows={4}
                  value={tamperDraft}
                  onChange={(e) => setTamperDraft(e.target.value)}
                />
              </div>

              <div className="lg:col-span-4 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-caption font-bold text-ink">回执签发人</span>
                    {signerModified ? <Tag tone="danger">签发人被冒改</Tag> : <Tag tone="ok">一致</Tag>}
                  </div>
                  <TextInput value={tamperSigner} onChange={(e) => setTamperSigner(e.target.value)} />
                </div>

                <div className="rounded-card bg-stage p-3 space-y-1 text-caption">
                  <div className="text-ink-3">锁定 Merkle Root</div>
                  <div className="font-mono font-bold text-ink truncate" title={activeReceipt.merkleRoot}>
                    {activeReceipt.merkleRoot}
                  </div>
                  <div className="text-ink-3 pt-1">对应 TxHash</div>
                  <div className="font-mono text-signal-deep truncate" title={activeReceipt.txHash}>
                    {activeReceipt.txHash}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="signal"
                icon="shield"
                disabled={tamperLoading}
                onClick={() => void runInteractiveVerify()}
              >
                {tamperLoading ? '服务端复算中…' : '提交服务端复算验真'}
              </Button>
              <Button
                variant="dashed"
                icon="bolt"
                disabled={tamperLoading}
                onClick={() =>
                  void runInteractiveVerify(`${activePayload.audit.draft.body}（改）`, activeReceipt.signer)
                }
              >
                一键在末尾篡改 1 字并验真
              </Button>
              <Button
                variant="outline"
                icon="refresh"
                disabled={tamperLoading}
                onClick={() => void runInteractiveVerify(activePayload.audit.draft.body, activeReceipt.signer)}
              >
                恢复封存原文并验真
              </Button>
            </div>

            {(tamperResult || tamperErr) && (
              <div className="space-y-2.5">
                <Callout tone={tamperResult?.valid ? 'ok' : 'danger'}>
                  {tamperResult
                    ? `${tamperResult.valid ? '验真通过（未被篡改）' : '验真拦截（检测到篡改）'}：${tamperResult.detail}`
                    : tamperErr}
                </Callout>
                {tamperResult && (
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ['Merkle 树', tamperResult.merkleValid],
                        ['TxHash', tamperResult.txValid],
                        ['ECDSA 签名', tamperResult.signatureValid],
                        ['本平台密钥', tamperResult.trustedSigner],
                        ['原文复算', tamperResult.contentValid],
                      ] as const
                    ).map(([k, v]) => (
                      <Tag key={k} tone={v === null ? 'dashed' : v ? 'ok' : 'danger'} className="font-mono">
                        {k}: {v === null ? '未提供' : v ? 'PASS' : 'FAIL'}
                      </Tag>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-panel bg-stage border border-dashed border-ink-3 p-8 text-center space-y-4">
            <p className="text-h3 text-ink">当前尚未签发可供实验的存证回执</p>
            <p className="text-body text-ink-2 max-w-lg mx-auto">
              您可以一键运行路演回放快速生成一份真实的 ECDSA 三审存证，然后在这里亲手修改任意文字测试防篡改拦截。
            </p>
            <Button variant="signal" icon="play" disabled={busy} onClick={onQuickReplay}>
              一键生成演示存证并开启防篡改实验
            </Button>
          </div>
        )}
      </Panel>

      {/* B. 外部回执 JSON / 快照文件独立核验器 */}
      <Panel tone="stage" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <MonoLabel>OFFLINE AUDIT VERIFIER · 独立验真</MonoLabel>
            <h3 className="text-h3 text-ink mt-0.5">外部回执 JSON / 快照文件独立核验</h3>
            <p className="text-caption text-ink-2 mt-0.5">
              支持上传从本系统导出的 <code className="font-mono">.json</code> 完整快照，或粘贴任意三审存证回执 JSON 交由服务端复核签名与哈希树
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeReceipt && (
              <Button size="sm" variant="outline" onClick={handleLoadActiveToJson}>
                填入当前回执 JSON
              </Button>
            )}
            <label className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-shell border border-line hover:border-ink text-caption font-bold text-ink cursor-pointer transition-colors">
              <Glyph name="download" size={14} />
              <span>上传 .json 快照</span>
              <input type="file" accept=".json,application/json" onChange={handleUploadFile} className="hidden" />
            </label>
          </div>
        </div>

        <TextArea
          rows={5}
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder='粘贴导出的完整快照 JSON，或 {"receipt": {...}, "payload": {...}}，或单个 AttestationReceipt JSON…'
          className="font-mono text-caption"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ink" icon="shield" disabled={extLoading} onClick={() => void handleVerifyExternal()}>
            {extLoading ? '校验中…' : '执行独立密码学复核'}
          </Button>
          {rawJson && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRawJson('');
                setExtResult(null);
                setExtErr(null);
              }}
            >
              清空输入
            </Button>
          )}
        </div>

        {(extResult || extErr) && (
          <div className="space-y-2">
            <Callout tone={extResult?.valid ? 'ok' : 'danger'}>
              {extResult ? `${extResult.valid ? '独立核验通过' : '核验未通过'}：${extResult.detail}` : extErr}
            </Callout>
            {extResult && (
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['Merkle', extResult.merkleValid],
                    ['TxHash', extResult.txValid],
                    ['ECDSA', extResult.signatureValid],
                    ['平台签发', extResult.trustedSigner],
                    ['原文复算', extResult.contentValid],
                  ] as const
                ).map(([k, v]) => (
                  <Tag key={k} tone={v === null ? 'dashed' : v ? 'ok' : 'danger'} className="font-mono">
                    {k}: {v === null ? '未提供原文' : v ? 'OK' : 'ERR'}
                  </Tag>
                ))}
              </div>
            )}
          </div>
        )}
      </Panel>

      {/* C. 平台签发密钥与人民链 OpenAPI 预留状态 */}
      {keyStatus && (
        <Panel tone="stage" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <MonoLabel>PLATFORM SIGNING IDENTITY · 密钥与接口槽位</MonoLabel>
              <h3 className="text-h3 text-ink mt-0.5">平台签发密钥指纹与人民链适配状态</h3>
            </div>
            <SimulatedMark>单机 crypto 架构级模拟 · 非真实上链</SimulatedMark>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-caption">
            <div className="rounded-card bg-shell border border-line p-3.5 space-y-1">
              <span className="text-ink-3 block">当前平台密钥指纹（Key ID）</span>
              <span className="font-mono font-bold text-ink">{keyStatus.keyId}</span>
              <span className="text-ink-3 block">
                {keyStatus.persistentEnvConfigured ? '来自 ATTEST_PRIVATE_KEY_PEM 持久配置' : '当前进程内存级 ECDSA 密钥'}
              </span>
            </div>
            <div className="rounded-card bg-shell border border-line p-3.5 space-y-1">
              <span className="text-ink-3 block">密码学套件</span>
              <span className="font-mono font-bold text-ink">{keyStatus.curve}</span>
              <span className="text-ink-3 block">{keyStatus.hashAlgorithm}</span>
            </div>
            <div className="rounded-card bg-shell border border-line p-3.5 space-y-1">
              <span className="text-ink-3 block">生产上链预留接口</span>
              <span className="font-mono font-bold text-signal-deep">{keyStatus.openApiSlot}</span>
              <span className="text-ink-3 block">接入官方接口后可无痛切换真实链上锚定</span>
            </div>
          </div>

          <div>
            <Button size="sm" variant="ghost" onClick={() => setPemOpen((v) => !v)}>
              {pemOpen ? '收起平台 SPKI 公钥 (PEM)' : '查看平台 SPKI 公钥 (PEM)'}
            </Button>
            {pemOpen && (
              <pre className="mt-2 rounded-card bg-ink text-ink-inv p-3.5 font-mono text-caption overflow-x-auto">
                {keyStatus.publicKeyPem}
              </pre>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}

export default function AttestStudio({
  onNavigate,
  onExportMarkdown,
  onExportJson,
  onExportTokenJsonl,
}: AttestStudioProps) {
  const [sub, setSub] = useState<AttestSubTab>('seal');
  const [selectedLedgerId, setSelectedLedgerId] = useState<string | null>(null);

  const {
    receipt,
    bill,
    tokenUsage,
    audit,
    rewrite,
    signerName,
    setSignerName,
    busy,
    setMode,
    setReplaySpeed,
  } = useSandboxStore(
    useShallow((s) => ({
      receipt: s.receipt,
      bill: s.bill,
      tokenUsage: s.tokenUsage,
      audit: s.audit,
      rewrite: s.rewrite,
      signerName: s.signerName,
      setSignerName: s.setSignerName,
      busy: s.busy,
      setMode: s.setMode,
      setReplaySpeed: s.setReplaySpeed,
    })),
  );
  const corpusRefs = useMemo(() => selectCorpusRefs({ audit, rewrite }), [audit, rewrite]);
  const snapshot = useSandboxStore(useShallow(selectWorkflowSnapshot));
  const attestGuard = checkAction('attest', snapshot);

  const { records, hydrate, removeRecord, clearRecords } = useAttestLedgerStore(
    useShallow((s) => ({
      records: s.records,
      hydrate: s.hydrate,
      removeRecord: s.removeRecord,
      clearRecords: s.clearRecords,
    })),
  );

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const liveTokens = tokenUsage.audit + tokenUsage.simulate + tokenUsage.rewrite;
  const liveCost = estimateLiveCost(tokenUsage, corpusRefs.length);

  // 当前正在查看的存证：优先当前会话刚签发的，或用户在历史记录簿中点选的
  const selectedLedger: AttestLedgerRecord | null =
    (selectedLedgerId ? records.find((r) => r.id === selectedLedgerId) : null) ?? null;

  const displayReceipt = selectedLedger?.receipt ?? receipt ?? records[0]?.receipt ?? null;
  const displayBill = selectedLedger ? selectedLedger.bill : receipt ? bill : (records[0]?.bill ?? null);
  const displayPayload = selectedLedger
    ? selectedLedger.payload
    : receipt
      ? buildCurrentAttestationPayload()
      : (records[0]?.payload ?? null);

  const isViewingHistory = Boolean(
    displayReceipt && (!receipt || displayReceipt.txHash !== receipt.txHash),
  );

  const handleQuickReplayDemo = async () => {
    setMode('replay');
    setReplaySpeed('fast');
    setSelectedLedgerId(null);
    await runReplay();
  };

  const handleVerifyDisplayed = async (): Promise<VerifyResult> => {
    if (!displayReceipt) throw new Error('尚无存证回执');
    if (!isViewingHistory) return verifyReceipt();
    return verifyCustomAttestation(displayReceipt, displayPayload ?? undefined);
  };

  const handleTamperDisplayed = async (): Promise<VerifyResult> => {
    if (!displayReceipt) throw new Error('尚无存证回执');
    if (!isViewingHistory) return verifyTamperDemo();
    if (!displayPayload) throw new Error('该历史记录缺少原文快照，无法演练原文篡改');
    const mutated: AttestationPayload = {
      ...displayPayload,
      audit: {
        ...displayPayload.audit,
        draft: { ...displayPayload.audit.draft, body: `${displayPayload.audit.draft.body}（已篡改一字）` },
      },
    };
    return verifyCustomAttestation(displayReceipt, mutated);
  };

  return (
    <div className="space-y-5">
      {/* 顶部子视图切换条 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<AttestSubTab>
          value={sub}
          onChange={setSub}
          accent="ink"
          ariaLabel="存证与词元子功能区"
          options={[
            { value: 'seal', label: `三审存证台 (${records.length})` },
            { value: 'verify', label: '防篡改验真台' },
            { value: 'meter', label: `词元电表与信源库 (${corpusRefs.length})` },
            { value: 'assets', label: '脱敏词元资产' },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <EcoBadge kind="factory" compact />
          <EcoBadge kind="chain" compact />
        </div>
      </div>

      {/* 子视图 1：三审存证台 + 本地存证历史记录簿 */}
      {sub === 'seal' && (
        <div className="space-y-6">
          {/* 三审锚定签发控制台 */}
          <Panel tone="shell" className="border border-line space-y-5">
            <SectionHeader
              level={2}
              index="STAGE 04"
              en="PEOPLE CHAIN × TOKEN FACTORY"
              title="人民链三审封存与词元结算台"
              desc="将当前会话的一审事实合规、二审舆论压测与三审定调重构原文求哈希锚定为 Merkle 树，同步出具服务端复核词元账单"
              aside={
                <div className="flex flex-wrap items-center gap-2">
                  <SimulatedMark>架构级模拟 · 非真实上链</SimulatedMark>
                </div>
              }
            />

            {/* 三审锚点就绪度 + 实时词元读数 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  label: '一审 · 事实合规锚点',
                  ready: snapshot.auditCurrent,
                  tok: tokenUsage.audit,
                  goTab: 'simulation' as CockpitTab,
                  goLabel: '去审校',
                },
                {
                  label: '二审 · 舆论压测锚点',
                  ready: snapshot.simulationComplete && snapshot.simulationCurrent,
                  tok: tokenUsage.simulate,
                  goTab: 'simulation' as CockpitTab,
                  goLabel: '去推演',
                },
                {
                  label: '三审 · 定调重构锚点（可选）',
                  ready: snapshot.rewriteExists,
                  tok: tokenUsage.rewrite,
                  goTab: 'rewrite' as CockpitTab,
                  goLabel: '去重构',
                },
              ].map((st) => (
                <div key={st.label} className="rounded-card bg-stage p-4 flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-caption font-bold text-ink">{st.label}</span>
                    <Tag tone={st.ready ? 'ok' : 'neutral'}>{st.ready ? '已就绪' : '待完成'}</Tag>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-caption text-ink-2 tabular-nums">
                      {st.tok.toLocaleString()} tok
                    </span>
                    {!st.ready && (
                      <button
                        type="button"
                        onClick={() => onNavigate(st.goTab)}
                        className="text-caption font-bold text-signal-deep hover:underline"
                      >
                        {st.goLabel} →
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <div className="rounded-card bg-ink text-ink-inv p-4 space-y-1.5">
                <span className="text-caption text-ink-3 block">当前实时词元估算</span>
                <div className="flex items-baseline gap-1 text-signal-2 tabular-nums">
                  <span className="font-sans text-body font-black">¥</span>
                  <span className="font-pixel text-h2 font-bold">{liveCost.toFixed(4)}</span>
                </div>
                <span className="font-mono text-caption text-ink-3 block tabular-nums">
                  {liveTokens.toLocaleString()} tok · 语料 {corpusRefs.length} 条
                </span>
              </div>
            </div>

            {/* 签发人配置 + 立即签发 / 一键路演演示生成存证 */}
            <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-caption font-bold text-ink">
                  <span>存证签发人</span>
                  <TextInput
                    value={signerName}
                    maxLength={LIMITS.signer}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="如：企业公关负责人"
                    className="w-44"
                  />
                </label>
                <span className="text-caption text-ink-2">
                  {attestGuard.ok ? '三审条件已齐备，可立即签发新回执' : attestGuard.reason}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {attestGuard.ok ? (
                  <Button
                    variant="signal"
                    icon="shield"
                    disabled={busy}
                    onClick={async () => {
                      setSelectedLedgerId(null);
                      await runAttest();
                    }}
                  >
                    签发三审三校存证回执
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="signal"
                      icon="play"
                      disabled={busy}
                      onClick={() => void handleQuickReplayDemo()}
                    >
                      一键演示全链路并生成存证
                    </Button>
                    <Button variant="ghost" onClick={() => onNavigate('workbench')}>
                      前往推演工作台
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Panel>

          {/* 当前展示的存证证书（支持查看当前会话或记录簿历史条目） */}
          {displayReceipt && (
            <div className="space-y-2.5">
              {isViewingHistory && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <span className="text-caption font-bold text-ink-2">
                    正在查看历史存证记录（{selectedLedger?.draftTitle ?? records[0]?.draftTitle}）
                  </span>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSub('verify')}>
                      送入防篡改验真台
                    </Button>
                    {receipt && (
                      <Button size="sm" variant="ghost" onClick={() => setSelectedLedgerId(null)}>
                        切回本次最新存证
                      </Button>
                    )}
                  </div>
                </div>
              )}
              <AttestationCertificate
                key={displayReceipt.txHash}
                receipt={displayReceipt}
                bill={displayBill}
                onVerify={handleVerifyDisplayed}
                onTamperDemo={displayPayload ? handleTamperDisplayed : undefined}
                onExportMarkdown={onExportMarkdown}
                onExportJson={onExportJson}
                onExportTokenJsonl={onExportTokenJsonl}
              />
            </div>
          )}

          {/* 本地存证历史记录簿 */}
          <Panel tone="stage" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <MonoLabel>LOCAL ATTESTATION LEDGER · 存证账本</MonoLabel>
                <h3 className="text-h3 text-ink mt-0.5">本地存证记录簿（{records.length} 条）</h3>
                <p className="text-caption text-ink-2 mt-0.5">
                  自动归档历次签发的三审回执与词元账单，支持切换回看或送入「防篡改验真台」复核
                </p>
              </div>
              {records.length > 0 && (
                <Button size="sm" variant="ghost" onClick={clearRecords}>
                  清空记录簿
                </Button>
              )}
            </div>

            {records.length === 0 ? (
              <div className="rounded-card bg-shell border border-dashed border-ink-3 p-6 text-center text-caption text-ink-2">
                尚无归档记录。完成任意一次推演存证或点击上方「一键演示全链路并生成存证」后，将自动登记于此。
              </div>
            ) : (
              <div className="space-y-2.5">
                {records.map((rec) => {
                  const active = displayReceipt?.txHash === rec.receipt.txHash;
                  return (
                    <div
                      key={rec.id}
                      className={`rounded-card bg-shell border p-3.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        active ? 'border-[1.5px] border-ink shadow-press' : 'border-line'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {active && <Tag tone="signal">当前查看</Tag>}
                          <span className="text-body font-bold text-ink truncate">{rec.draftTitle}</span>
                          {rec.presetName && <Tag tone="neutral">{rec.presetName}</Tag>}
                          <Tag tone="ok">签发人：{rec.receipt.signer}</Tag>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-caption text-ink-3 font-mono tabular-nums">
                          <span>Tx: {rec.receipt.txHash.slice(0, 18)}…</span>
                          <span>Merkle: {rec.receipt.merkleRoot.slice(0, 14)}…</span>
                          <span>
                            {new Date(rec.receipt.timestamp).toLocaleString('zh-CN', { hour12: false })}
                          </span>
                          {rec.bill && (
                            <span className="font-bold text-ink">
                              ¥{rec.bill.total.toFixed(4)} ({rec.bill.tokens.toLocaleString()} tok)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant={active ? 'ink' : 'outline'}
                          onClick={() => setSelectedLedgerId(rec.id)}
                        >
                          查看证书
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedLedgerId(rec.id);
                            setSub('verify');
                          }}
                        >
                          去验真
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => removeRecord(rec.id)}>
                          移除
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      )}

      {/* 子视图 2：独立防篡改验真台 */}
      {sub === 'verify' && (
        <VerificationLab
          activeReceipt={displayReceipt}
          activePayload={displayPayload}
          onQuickReplay={() => void handleQuickReplayDemo()}
        />
      )}

      {/* 子视图 3：词元电表、OPC 成本测算与人民信源语料库 */}
      {sub === 'meter' && <TokenMeterStudio />}

      {/* 子视图 4：脱敏词元资产车间 + 内生底座架构 */}
      {sub === 'assets' && (
        <div className="space-y-6">
          <TokenAssetWorkshop
            onExportMarkdown={onExportMarkdown}
            onExportJson={onExportJson}
            onExportTokenJsonl={onExportTokenJsonl}
            onQuickReplay={() => void handleQuickReplayDemo()}
          />
          <TrustFoundations />
        </div>
      )}
    </div>
  );
}
