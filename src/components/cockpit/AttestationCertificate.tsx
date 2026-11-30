'use client';

// D14 人民链三审三校存证证书与词元电表（AttestationCertificate）
// 诚信约束：人民链字样旁固定附带虚线 SimulatedMark「架构级模拟 · 非真实上链」

import { useState } from 'react';
import { Button, Callout, EcoBadge, MonoLabel, Panel, SimulatedMark, Tag } from '@/components/ui';
import type { AttestationReceipt, TokenBill, VerifyResult } from '@/types/sandbox';

export interface AttestationCertificateProps {
  receipt: AttestationReceipt;
  bill: TokenBill | null;
  onVerify: () => Promise<VerifyResult>;
  onExportMarkdown: () => void;
  onExportJson: () => void;
}

const METER_SOURCE_LABEL: Record<NonNullable<TokenBill['meterSource']>, string> = {
  signed_ticket: '服务端签名计量票据复核',
  client_reported: '客户端自报用量（未经票据复核）',
  replay_snapshot: '路演快照计量（预录制）',
};

export default function AttestationCertificate({
  receipt,
  bill,
  onVerify,
  onExportMarkdown,
  onExportJson,
}: AttestationCertificateProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleVerify = async () => {
    setLoading(true);
    setErr(null);
    try {
      setResult(await onVerify());
    } catch (e) {
      setResult(null);
      setErr(e instanceof Error ? e.message : '验签请求失败');
    } finally {
      setLoading(false);
    }
  };

  const hashRows = [
    { label: '一审 · 事实合规 Hash', value: receipt.auditHash },
    { label: '二审 · 压测报告 Hash', value: receipt.simulationHash },
    ...(receipt.rewriteHash ? [{ label: '三审 · 定调重写 Hash', value: receipt.rewriteHash }] : []),
    { label: 'Merkle Root', value: receipt.merkleRoot, highlight: true },
  ];

  return (
    <Panel tone="shell" className="border-[1.5px] border-ink space-y-6">
      {/* 证书顶栏 */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-line">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <EcoBadge kind="chain" compact />
            <SimulatedMark />
            <span className="font-mono text-caption text-ink-2">
              {receipt.keyId ? `平台密钥 ${receipt.keyId}` : '预录制快照'}
            </span>
          </div>
          <h3 className="text-h2 text-ink">人民链 · 三审三校可信存证回执</h3>
          <p className="text-caption text-ink-2">
            AI 决策全链路哈希存证与人民词元工厂计量结算 · 已预留人民链 OpenAPI 对接接口
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ink" icon="shield" onClick={handleVerify} disabled={loading}>
            {loading ? '验签中…' : '一键密码学验签'}
          </Button>
          <Button variant="ghost" icon="download" onClick={onExportMarkdown}>
            导出复盘报告 (.md)
          </Button>
          <Button variant="ghost" icon="download" onClick={onExportJson}>
            导出快照 (.json)
          </Button>
        </div>
      </div>

      {/* 验签结果 */}
      {(result || err) && (
        <div className="space-y-2.5">
          <Callout tone={result?.valid ? 'ok' : 'danger'}>
            {result ? `${result.valid ? '校验通过' : '校验异常'}：${result.detail}` : err}
          </Callout>
          {result && (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['Merkle', result.merkleValid],
                  ['TxHash', result.txValid],
                  ['ECDSA', result.signatureValid],
                  ['平台签发', result.trustedSigner],
                  ['原文复算', result.contentValid],
                ] as const
              ).map(([k, v]) => (
                <Tag
                  key={k}
                  tone={v === null ? 'dashed' : v ? 'ok' : 'danger'}
                  className="font-mono"
                >
                  {k}: {v === null ? '未提供' : v ? 'OK' : 'ERR'}
                </Tag>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 证书主体：左=三审哈希链 + 3D 区块图，右=词元电表 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-panel bg-stage p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-h3 text-ink">三审三校 Merkle 哈希链</h4>
            <MonoLabel>SHA-256 · ECDSA P-256</MonoLabel>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-8 space-y-2.5">
              {hashRows.map((row) => (
                <div
                  key={row.label}
                  className="rounded-card bg-shell border border-line px-3.5 py-2.5 space-y-0.5"
                >
                  <div className="text-caption text-ink-3">{row.label}</div>
                  <div
                    className={`font-mono text-caption truncate ${row.highlight ? 'font-bold text-signal-deep' : 'text-ink'}`}
                    title={row.value}
                  >
                    {row.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="sm:col-span-4 flex flex-col items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/visuals/chain-blocks.png"
                alt="人民链三审三校区块示意"
                className="w-40 h-40 object-contain select-none drop-shadow-[0_14px_20px_rgba(13,13,13,0.14)]"
              />
              <span className="text-caption text-ink-3 text-center mt-1">一审 · 二审 · 三审链式封存</span>
            </div>
          </div>

          {/* TxHash 黑底胶囊 */}
          <div className="rounded-card bg-ink text-ink-inv px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-caption text-ink-3 mr-2">人民链模拟 TxHash</span>
              <span className="font-mono text-caption font-bold text-signal-2 break-all">{receipt.txHash}</span>
            </div>
            <span className="text-caption text-ink-inv/80 tabular-nums">
              签发人：{receipt.signer} · {new Date(receipt.timestamp).toLocaleString('zh-CN', { hour12: false })}
            </span>
          </div>
        </div>

        {/* 右：词元电表 */}
        {bill && (
          <div className="lg:col-span-5 rounded-panel bg-stage p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <EcoBadge kind="factory" compact />
                <MonoLabel>TOKEN METER</MonoLabel>
              </div>

              <div className="rounded-card bg-shell border border-line p-4 flex items-end justify-between gap-2">
                <div>
                  <span className="text-caption text-ink-3 block">本次推演结算总额</span>
                  <span className="text-caption text-ink-2 tabular-nums">
                    共消耗 {bill.tokens.toLocaleString()} 词元
                  </span>
                </div>
                <span className="flex items-baseline tabular-nums text-ink">
                  <span className="font-sans text-h3 font-black mr-0.5">¥</span>
                  <span className="font-pixel text-[34px] leading-[40px] font-bold">{bill.total.toFixed(4)}</span>
                </span>
              </div>

              <div className="space-y-2">
                {bill.breakdown.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 py-2 border-b border-line last:border-0 text-body"
                  >
                    <span className="text-ink">{row.item}</span>
                    <div className="text-right tabular-nums shrink-0">
                      <span className="text-caption text-ink-3 mr-2">
                        {row.item.includes('语料') ? `${row.tokens} 条` : `${row.tokens.toLocaleString()} 词元`}
                      </span>
                      <span className="font-mono text-caption font-bold text-ink">¥{row.cost.toFixed(4)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-line space-y-1.5 text-caption text-ink-2 tabular-nums">
              <div className="flex items-center justify-between">
                <span>算力费用</span>
                <span className="font-mono font-bold text-ink">¥{bill.computeCost.toFixed(4)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>主流价值语料分润</span>
                <span className="font-mono font-bold text-signal-deep">¥{bill.corpusRoyalty.toFixed(4)}</span>
              </div>
              {bill.meterSource && (
                <div className="pt-1 text-caption text-ink-3">
                  计量来源：{METER_SOURCE_LABEL[bill.meterSource]}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
