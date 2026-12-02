'use client';

// 人民链本地存证记录簿（浏览器 localStorage 持久化，最多保留最近 20 条）
// 用于在「存证与词元」功能区回看历次签发的三审回执、词元账单与防篡改演练原文。

import { create } from 'zustand';
import type { AttestationPayload, AttestationReceipt, TokenBill } from '@/types/sandbox';

const STORAGE_KEY = 'guanlan_attest_ledger_v1';
const MAX_RECORDS = 20;

export interface AttestLedgerRecord {
  id: string;
  savedAt: string;
  presetName?: string;
  draftTitle: string;
  factCount: number;
  citableFactCount: number;
  receipt: AttestationReceipt;
  bill: TokenBill | null;
  payload: AttestationPayload | null;
}

interface AttestLedgerState {
  records: AttestLedgerRecord[];
  hydrated: boolean;
  hydrate: () => void;
  addRecord: (record: Omit<AttestLedgerRecord, 'id' | 'savedAt'>) => void;
  removeRecord: (id: string) => void;
  clearRecords: () => void;
}

function persist(records: AttestLedgerRecord[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // 忽略配额或隐私模式写入异常
  }
}

export const useAttestLedgerStore = create<AttestLedgerState>((set, get) => ({
  records: [],
  hydrated: false,

  hydrate: () => {
    if (get().hydrated || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          set({ records: parsed.slice(0, MAX_RECORDS) as AttestLedgerRecord[], hydrated: true });
          return;
        }
      }
    } catch {
      // 忽略损坏缓存
    }
    set({ hydrated: true });
  },

  addRecord: (input) => {
    const next: AttestLedgerRecord = {
      ...input,
      id: input.receipt.txHash || `rec_${Date.now()}`,
      savedAt: new Date().toISOString(),
    };
    set((s) => {
      const deduped = s.records.filter((r) => r.receipt.txHash !== next.receipt.txHash);
      const updated = [next, ...deduped].slice(0, MAX_RECORDS);
      persist(updated);
      return { records: updated };
    });
  },

  removeRecord: (id) =>
    set((s) => {
      const updated = s.records.filter((r) => r.id !== id);
      persist(updated);
      return { records: updated };
    }),

  clearRecords: () => {
    persist([]);
    set({ records: [] });
  },
}));
