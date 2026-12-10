'use client';

// 模型与密钥装配弹窗（SettingsModal）
// 支持：厂商快捷预设（DeepSeek / Qwen / MiniMax / OpenAI 兼容）、API Key 显隐切换、
//       一键测试连通性（/api/llm/test）、服务端 .env 状态感知、外部存证链 OpenAPI 预留装配槽。

import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  Callout,
  Divider,
  FieldLabel,
  Glyph,
  IconButton,
  MonoLabel,
  Segmented,
  SimulatedMark,
  StatusDot,
  Tag,
  TextInput,
} from '@/components/ui';
import {
  buildLLMHeaders,
  PROVIDER_PRESETS,
  useSettingsStore,
  type ReasoningEffortSetting,
} from '@/store/useSettingsStore';

interface TestResult {
  ok: boolean;
  elapsedMs: number;
  model?: string;
  tokens?: number;
  reply?: string;
  error?: string;
}

export default function SettingsModal() {
  const {
    modalOpen,
    setModalOpen,
    provider,
    baseUrl,
    apiKey,
    model,
    reasoningEffort,
    peopleChainEndpoint,
    peopleChainKey,
    serverStatus,
    applyPreset,
    patch,
    clearKeys,
  } = useSettingsStore(
    useShallow((s) => ({
      modalOpen: s.modalOpen,
      setModalOpen: s.setModalOpen,
      provider: s.provider,
      baseUrl: s.baseUrl,
      apiKey: s.apiKey,
      model: s.model,
      reasoningEffort: s.reasoningEffort,
      peopleChainEndpoint: s.peopleChainEndpoint,
      peopleChainKey: s.peopleChainKey,
      serverStatus: s.serverStatus,
      applyPreset: s.applyPreset,
      patch: s.patch,
      clearKeys: s.clearKeys,
    })),
  );

  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testRes, setTestRes] = useState<TestResult | null>(null);
  const [showChainSlot, setShowChainSlot] = useState(false);

  // ESC 关闭弹窗
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, setModalOpen]);

  if (!modalOpen) return null;

  const currentPreset = PROVIDER_PRESETS.find((p) => p.id === provider);
  const hasClientKey = Boolean(apiKey.trim());
  const effectiveReady = hasClientKey || serverStatus.serverKeyConfigured;

  const handleTest = async () => {
    setTesting(true);
    setTestRes(null);
    try {
      const res = await fetch('/api/llm/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...buildLLMHeaders() },
      });
      const data = (await res.json()) as TestResult;
      setTestRes(data);
    } catch (e) {
      setTestRes({ ok: false, elapsedMs: 0, error: e instanceof Error ? e.message : '网络异常' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="模型与密钥装配设置"
      onClick={(e) => {
        if (e.target === e.currentTarget) setModalOpen(false);
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto scrollbar-thin rounded-shell bg-shell border-[1.5px] border-ink shadow-shell p-6 sm:p-7 space-y-6">
        {/* 顶栏 */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <MonoLabel>RUNTIME KEYS & ENGINE CONFIG</MonoLabel>
              <Tag tone={effectiveReady ? 'ok' : 'warn'}>
                <StatusDot tone={effectiveReady ? 'ok' : 'signal'} />
                {hasClientKey
                  ? '使用当前装配密钥'
                  : serverStatus.serverKeyConfigured
                    ? '使用服务端 .env 密钥'
                    : '未配置密钥（降级/回放）'}
              </Tag>
            </div>
            <h2 className="text-h2 text-ink">模型与密钥装配</h2>
            <p className="text-caption text-ink-2">
              装配任意 OpenAI 兼容协议的模型密钥后，无需修改 .env 或重启服务即可立即运行实时审校、多视角推演与定调重构。密钥仅保存在本地浏览器，随请求头透传且绝不写入存证或导出文件。
            </p>
          </div>
          <IconButton icon="x" label="关闭设置" onClick={() => setModalOpen(false)} />
        </div>

        {/* 厂商快捷预设 */}
        <div className="space-y-2.5">
          <FieldLabel hint={currentPreset?.hint}>模型厂商快捷预设</FieldLabel>
          <div className="flex flex-wrap gap-2">
            {PROVIDER_PRESETS.map((p) => {
              const active = provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    applyPreset(p.id);
                    setTestRes(null);
                  }}
                  className={`h-9 px-4 rounded-full text-caption font-bold transition-colors ${
                    active ? 'bg-ink text-ink-inv' : 'bg-well text-ink hover:bg-[#d9d9d4]'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* 参数表单 */}
        <div className="space-y-4">
          <div>
            <FieldLabel hint="OpenAI 兼容接口地址（以 /v1 结尾）">API Base URL</FieldLabel>
            <TextInput
              value={baseUrl}
              onChange={(e) => patch({ baseUrl: e.target.value, provider: 'custom' })}
              placeholder="https://api.deepseek.com/v1"
              className="font-mono text-caption"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <FieldLabel hint="留空则回退服务端 .env">API Key</FieldLabel>
              <div className="relative flex items-center gap-2">
                <TextInput
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  autoComplete="off"
                  onChange={(e) => patch({ apiKey: e.target.value })}
                  placeholder={
                    serverStatus.serverKeyConfigured ? '服务端已配置（此处可覆盖）' : 'sk-...'
                  }
                  className="font-mono text-caption pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="h-11 px-3 rounded-card bg-well text-caption font-bold text-ink-2 hover:text-ink shrink-0"
                >
                  {showKey ? '隐藏' : '显示'}
                </button>
              </div>
            </div>

            <div className="sm:col-span-5">
              <FieldLabel>模型名称（Model）</FieldLabel>
              <TextInput
                value={model}
                onChange={(e) => patch({ model: e.target.value })}
                placeholder="deepseek-chat"
                className="font-mono text-caption"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-stage px-4 py-3">
            <div>
              <span className="text-caption font-bold text-ink block">推理强度（reasoning_effort）</span>
              <span className="text-caption text-ink-3">
                DeepSeek / 通义千问等非推理模型请选「不发送」，MiniMax 推理模型推荐选 low
              </span>
            </div>
            <Segmented<ReasoningEffortSetting>
              size="sm"
              value={reasoningEffort}
              onChange={(v) => patch({ reasoningEffort: v })}
              ariaLabel="推理强度设置"
              options={[
                { value: '', label: '不发送' },
                { value: 'low', label: 'low' },
                { value: 'medium', label: 'medium' },
                { value: 'high', label: 'high' },
              ]}
            />
          </div>
        </div>

        {/* 连通性测试结果 */}
        {testRes && (
          <Callout tone={testRes.ok ? 'ok' : 'danger'}>
            {testRes.ok
              ? `连通性测试通过：${testRes.model} 响应「${testRes.reply || 'OK'}」，耗时 ${testRes.elapsedMs}ms（消耗 ${testRes.tokens ?? 0} 词元）`
              : `连通性测试失败（${testRes.elapsedMs}ms）：${testRes.error ?? '请检查 API Key、Base URL 与模型名称'}`}
          </Callout>
        )}

        {/* 外部存证链 OpenAPI 预留装配槽（渐进披露） */}
        <div className="rounded-card border border-dashed border-ink-3 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Glyph name="chain" size={16} />
              <span className="text-body font-bold text-ink">外部存证链 OpenAPI 接入槽位</span>
              <SimulatedMark>当前走单机架构级模拟</SimulatedMark>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setShowChainSlot((v) => !v)}>
              {showChainSlot ? '收起' : '展开配置'}
            </Button>
          </div>
          {showChainSlot && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <FieldLabel>存证链 OpenAPI Endpoint（预留）</FieldLabel>
                <TextInput
                  value={peopleChainEndpoint}
                  onChange={(e) => patch({ peopleChainEndpoint: e.target.value })}
                  placeholder="待接入外部存证接口后填入"
                  className="font-mono text-caption"
                />
              </div>
              <div>
                <FieldLabel>存证链接入密钥（预留）</FieldLabel>
                <TextInput
                  type="password"
                  value={peopleChainKey}
                  onChange={(e) => patch({ peopleChainKey: e.target.value })}
                  placeholder="OpenAPI AppKey"
                  className="font-mono text-caption"
                />
              </div>
            </div>
          )}
        </div>

        <Divider />

        {/* 底部动作 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="signal" icon="bolt" disabled={testing} onClick={() => void handleTest()}>
              {testing ? '测试连通中…' : '测试模型连通性'}
            </Button>
            {hasClientKey && (
              <Button variant="ghost" onClick={clearKeys}>
                清空本地密钥
              </Button>
            )}
          </div>
          <Button variant="ink" icon="check" onClick={() => setModalOpen(false)}>
            完成并返回
          </Button>
        </div>
      </div>
    </div>
  );
}
