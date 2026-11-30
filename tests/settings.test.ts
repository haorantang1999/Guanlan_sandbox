import { describe, expect, it } from 'vitest';
import { LLM_HEADERS, resolveLLMConfig } from '@/lib/server/llmConfig';
import { buildTokenDatasetJsonl } from '@/lib/exportReport';
import { REPLAY_SNAPSHOTS } from '@data/stage_replay_snapshot';

describe('resolveLLMConfig（页面密钥装配）', () => {
  it('使用请求头覆盖 apiKey / baseUrl / model，且非 MiniMax 不自动附带 reasoning_effort', () => {
    const req = new Request('http://localhost/api/audit', {
      headers: {
        [LLM_HEADERS.apiKey]: 'sk-test-123',
        [LLM_HEADERS.baseUrl]: 'https://api.deepseek.com/v1/',
        [LLM_HEADERS.model]: 'deepseek-chat',
      },
    });
    const cfg = resolveLLMConfig(req);
    expect(cfg.apiKey).toBe('sk-test-123');
    expect(cfg.baseUrl).toBe('https://api.deepseek.com/v1');
    expect(cfg.model).toBe('deepseek-chat');
    expect(cfg.reasoningEffort).toBeUndefined();
  });

  it('显式指定 reasoning_effort=low 生效，非法协议 URL 被忽略回退默认', () => {
    const req = new Request('http://localhost/api/audit', {
      headers: {
        [LLM_HEADERS.apiKey]: 'sk-mm',
        [LLM_HEADERS.baseUrl]: 'javascript:alert(1)',
        [LLM_HEADERS.reasoningEffort]: 'low',
      },
    });
    const cfg = resolveLLMConfig(req);
    expect(cfg.baseUrl.startsWith('http')).toBe(true);
    expect(cfg.reasoningEffort).toBe('low');
  });
});

describe('buildTokenDatasetJsonl（人民词元工厂脱敏词元资产导出）', () => {
  it('剔除不可公开的内部脱敏事实，产出合法 JSONL 两行', () => {
    const snap = REPLAY_SNAPSHOTS.food_safety;
    const jsonl = buildTokenDatasetJsonl({
      facts: [...snap.facts, { id: 'f_secret', statement: '内部机密信息绝不可导出', source: '内部', citable: false }],
      draft: snap.draft,
      audit: snap.audit,
      comments: snap.comments,
      telemetry: snap.telemetry,
      injectEvents: [],
      rewrite: snap.rewrite,
      receipt: snap.receipt,
      bill: snap.bill,
    });
    const lines = jsonl.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(jsonl).not.toContain('内部机密信息绝不可导出');
    const row1 = JSON.parse(lines[0]);
    const row2 = JSON.parse(lines[1]);
    expect(row1.task).toBe('crisis_pr_compliance_audit');
    expect(row2.task).toBe('crisis_pr_tone_rewrite');
    expect(row2.merkle_root).toBe(snap.receipt.merkleRoot);
  });
});
