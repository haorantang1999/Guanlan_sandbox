'use client';

// 视效组件⑦（新增）：人民链三审三校可信存证证书 + 一键 ECDSA 验签 + 词元电表明细 + 报告导出

import { useState } from 'react';
import type { AttestationReceipt, TokenBill, VerifyResult } from '@/types/sandbox';

interface Props {
  receipt: AttestationReceipt;
  bill: TokenBill | null;
  onVerify: () => Promise<VerifyResult>;
  onExportMarkdown: () => void;
  onExportJson: () => void;
}

interface VerifyState {
  loading: boolean;
  result?: VerifyResult;
  error?: string;
}

const METER_SOURCE_LABEL: Record<NonNullable<TokenBill['meterSource']>, string> = {
  signed_ticket: '✓ 服务端签名计量票据复核',
  client_reported: '⚠ 客户端自报用量（未经票据复核）',
  replay_snapshot: '路演快照计量（预录制）',
};

export default function AttestationCard({ receipt, bill, onVerify, onExportMarkdown, onExportJson }: Props) {
  const [verifyState, setVerifyState] = useState<VerifyState>({ loading: false });

  const handleVerify = async () => {
    setVerifyState({ loading: true });
    try {
      setVerifyState({ loading: false, result: await onVerify() });
    } catch (e) {
      setVerifyState({ loading: false, error: e instanceof Error ? e.message : '验签请求失败' });
    }
  };
  const vr = verifyState.result;
  const verifyOk = Boolean(vr?.valid);
  const verifyDetail = vr?.detail ?? verifyState.error;

  return (
    <div className="rounded-xl border border-emerald-500/30 bg-slate-950/90 p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40">
              人民链 · 三审三校可信存证
            </span>
            <span className="text-[11px] text-slate-500">
              单机 Crypto 架构级模拟 · 非真实上链 · 已预留人民链 OpenAPI
              {receipt.keyId ? ` · 平台密钥 ${receipt.keyId}` : ' · 预录制快照'}
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-100 mt-1">
            AI 决策全链路哈希存证回执与词元电表账单
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleVerify}
            disabled={verifyState.loading}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition"
          >
            {verifyState.loading ? '验签中…' : '🔐 一键密码学验签'}
          </button>
          <button
            type="button"
            onClick={onExportMarkdown}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
          >
            导出复盘报告 (.md)
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
          >
            导出快照 (.json)
          </button>
        </div>
      </div>

      {/* 验签结果条 */}
      {verifyDetail && (
        <div
          className={`rounded-lg px-3.5 py-2.5 text-xs border space-y-1.5 ${
            verifyOk
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="font-bold">{verifyOk ? '✓ 校验通过' : '✕ 校验异常'}</span>
            <span>{verifyDetail}</span>
          </div>
          {vr && (
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
              {(
                [
                  ['Merkle', vr.merkleValid],
                  ['TxHash', vr.txValid],
                  ['ECDSA', vr.signatureValid],
                  ['平台签发', vr.trustedSigner],
                  ['原文复算', vr.contentValid],
                ] as const
              ).map(([k, v]) => (
                <span
                  key={k}
                  className={`px-1.5 py-0.5 rounded border ${
                    v === null
                      ? 'border-slate-600 text-slate-400'
                      : v
                        ? 'border-emerald-500/40 text-emerald-300'
                        : 'border-rose-500/40 text-rose-300'
                  }`}
                >
                  {k}:{v === null ? '未提供' : v ? 'OK' : 'ERR'}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 左：三审哈希链（7 列） */}
        <div className="lg:col-span-7 rounded-xl bg-slate-900/75 border border-slate-800 p-4 space-y-2.5 text-xs font-mono">
          <div className="font-sans text-xs font-semibold text-slate-300 mb-2">三审三校 Merkle 哈希链</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800/80">
              <div className="font-sans text-[11px] text-slate-500">一审·事实合规 Hash</div>
              <div className="text-slate-300 truncate mt-0.5" title={receipt.auditHash}>
                {receipt.auditHash.slice(0, 28)}…
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800/80">
              <div className="font-sans text-[11px] text-slate-500">二审·压测报告 Hash</div>
              <div className="text-slate-300 truncate mt-0.5" title={receipt.simulationHash}>
                {receipt.simulationHash.slice(0, 28)}…
              </div>
            </div>
            {receipt.rewriteHash && (
              <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800/80">
                <div className="font-sans text-[11px] text-slate-500">三审·定调重写 Hash</div>
                <div className="text-slate-300 truncate mt-0.5" title={receipt.rewriteHash}>
                  {receipt.rewriteHash.slice(0, 28)}…
                </div>
              </div>
            )}
            <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800/80">
              <div className="font-sans text-[11px] text-slate-500">Merkle Root</div>
              <div className="text-sky-300 truncate mt-0.5" title={receipt.merkleRoot}>
                {receipt.merkleRoot.slice(0, 28)}…
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-sans text-[11px] text-slate-400 mr-2">人民链模拟 TxHash：</span>
              <span className="text-emerald-400 font-semibold">{receipt.txHash}</span>
            </div>
            <span className="font-sans text-[11px] text-slate-400">
              签发人：{receipt.signer} · {new Date(receipt.timestamp).toLocaleString('zh-CN', { hour12: false })}
            </span>
          </div>
        </div>

        {/* 右：词元电表明细（5 列） */}
        {bill && (
          <div className="lg:col-span-5 rounded-xl bg-slate-900/75 border border-slate-800 p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-300">词元电表 · 分润账单</span>
                <span className="text-xl font-black text-emerald-400 tabular-nums">
                  ¥{bill.total.toFixed(4)}
                </span>
              </div>
              <div className="space-y-1.5 text-xs">
                {bill.breakdown.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between py-1.5 border-b border-slate-800/70 last:border-0"
                  >
                    <span className="text-slate-300">{row.item}</span>
                    <div className="text-right tabular-nums">
                      <span className="text-slate-500 mr-2">
                        {row.item.includes('语料') ? `${row.tokens} 条` : `${row.tokens.toLocaleString()} tok`}
                      </span>
                      <span className="text-slate-100 font-medium">¥{row.cost.toFixed(4)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-800 tabular-nums">
              <span>总消耗词元：{bill.tokens.toLocaleString()}</span>
              <span>算力 ¥{bill.computeCost.toFixed(4)} + 语料分润 ¥{bill.corpusRoyalty.toFixed(4)}</span>
            </div>
            {bill.meterSource && (
              <div className="text-[11px] text-slate-400">计量来源：{METER_SOURCE_LABEL[bill.meterSource]}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
