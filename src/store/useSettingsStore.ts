'use client';

// 模型与密钥装配状态（localStorage 本地持久化；仅随请求头透传至本地后端，不写入存证与导出）

import { create } from 'zustand';

export type ProviderPresetId = 'minimax' | 'deepseek' | 'qwen' | 'openai' | 'custom';
export type ReasoningEffortSetting = '' | 'low' | 'medium' | 'high';

export interface ProviderPreset {
  id: ProviderPresetId;
  name: string;
  baseUrl: string;
  model: string;
  reasoningEffort: ReasoningEffortSetting;
  hint: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    reasoningEffort: '',
    hint: '中文网感强、性价比高，推理强度请保持「不发送」',
  },
  {
    id: 'qwen',
    name: '通义千问 Qwen',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    reasoningEffort: '',
    hint: '阿里云百炼 OpenAI 兼容端点，适合中文舆论模拟',
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    baseUrl: 'https://api.minimax.cn/v1',
    model: 'MiniMax-M3.1-Flash',
    reasoningEffort: 'low',
    hint: '推理模型建议 reasoning_effort=low 以满足 12–15s 推演节奏',
  },
  {
    id: 'openai',
    name: 'OpenAI / 兼容网关',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    reasoningEffort: '',
    hint: '支持任意 OpenAI Chat Completions 协议中转或私有部署',
  },
];

const STORAGE_KEY = 'guanlan.llm.settings.v1';

export interface LLMSettings {
  provider: ProviderPresetId;
  baseUrl: string;
  apiKey: string;
  model: string;
  reasoningEffort: ReasoningEffortSetting;
  /** 人民链 OpenAPI 预留配置槽（当前走单机架构级模拟，后续官方开放文档后即插即用） */
  peopleChainEndpoint: string;
  peopleChainKey: string;
}

export interface ServerLLMStatus {
  checked: boolean;
  serverKeyConfigured: boolean;
  defaultBaseUrl: string;
  defaultModel: string;
}

interface SettingsStore extends LLMSettings {
  hydrated: boolean;
  modalOpen: boolean;
  serverStatus: ServerLLMStatus;
  setModalOpen: (open: boolean) => void;
  hydrate: () => void;
  applyPreset: (id: ProviderPresetId) => void;
  patch: (partial: Partial<LLMSettings>) => void;
  clearKeys: () => void;
  refreshServerStatus: () => Promise<void>;
}

const DEFAULT_SETTINGS: LLMSettings = {
  provider: 'deepseek',
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  model: 'deepseek-chat',
  reasoningEffort: '',
  peopleChainEndpoint: '',
  peopleChainKey: '',
};

function persist(s: LLMSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // 隐私模式或存储受限时忽略
  }
}

function readStored(): Partial<LLMSettings> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<LLMSettings>;
  } catch {
    return {};
  }
}

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  ...DEFAULT_SETTINGS,
  hydrated: false,
  modalOpen: false,
  serverStatus: { checked: false, serverKeyConfigured: false, defaultBaseUrl: '', defaultModel: '' },

  setModalOpen: (modalOpen) => set({ modalOpen }),

  hydrate: () => {
    if (get().hydrated) return;
    const stored = readStored();
    set({ ...DEFAULT_SETTINGS, ...stored, hydrated: true });
    void get().refreshServerStatus();
  },

  applyPreset: (id) => {
    const p = PROVIDER_PRESETS.find((x) => x.id === id);
    if (!p) {
      set({ provider: 'custom' });
      return;
    }
    const next: LLMSettings = {
      provider: p.id,
      baseUrl: p.baseUrl,
      apiKey: get().apiKey,
      model: p.model,
      reasoningEffort: p.reasoningEffort,
      peopleChainEndpoint: get().peopleChainEndpoint,
      peopleChainKey: get().peopleChainKey,
    };
    persist(next);
    set(next);
  },

  patch: (partial) => {
    const cur = get();
    const next: LLMSettings = {
      provider: partial.provider ?? cur.provider,
      baseUrl: partial.baseUrl ?? cur.baseUrl,
      apiKey: partial.apiKey ?? cur.apiKey,
      model: partial.model ?? cur.model,
      reasoningEffort: partial.reasoningEffort ?? cur.reasoningEffort,
      peopleChainEndpoint: partial.peopleChainEndpoint ?? cur.peopleChainEndpoint,
      peopleChainKey: partial.peopleChainKey ?? cur.peopleChainKey,
    };
    persist(next);
    set(next);
  },

  clearKeys: () => {
    const cur = get();
    const next: LLMSettings = { ...cur, apiKey: '', peopleChainKey: '' };
    persist(next);
    set({ apiKey: '', peopleChainKey: '' });
  },

  refreshServerStatus: async () => {
    try {
      const res = await fetch('/api/llm/status');
      if (!res.ok) return;
      const data = (await res.json()) as Omit<ServerLLMStatus, 'checked'>;
      set({ serverStatus: { ...data, checked: true } });
    } catch {
      // 忽略网络错误
    }
  },
}));

/** 构建当前激活的 LLM 覆写请求头（仅当用户填了 apiKey 时才附带） */
export function buildLLMHeaders(override?: Partial<LLMSettings>): Record<string, string> {
  const s = override ? { ...useSettingsStore.getState(), ...override } : useSettingsStore.getState();
  const key = s.apiKey.trim();
  if (!key) return {};
  const headers: Record<string, string> = {
    'x-llm-api-key': key,
  };
  if (s.baseUrl.trim()) headers['x-llm-base-url'] = s.baseUrl.trim();
  if (s.model.trim()) headers['x-llm-model'] = s.model.trim();
  headers['x-llm-reasoning-effort'] = s.reasoningEffort;
  return headers;
}
