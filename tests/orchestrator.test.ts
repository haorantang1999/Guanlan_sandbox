import { describe, expect, it, vi } from 'vitest';
import { runSimulation, MissingLLMKeyError } from '@/lib/simulation/orchestrator';
import type { LLMCaller, LLMClientConfig } from '@/lib/llm/client';
import type { SimulationEvent } from '@/types/sandbox';
import { getPreset } from '@data/demo_presets';

const cfg: LLMClientConfig = { baseUrl: 'http://fake', apiKey: 'test', model: 'fake' };
const preset = getPreset('food_safety')!;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fakeLLM(opts: { commentDelay?: number; teleDelay?: number; failComments?: boolean } = {}) {
  const prompts: string[] = [];
  const call: LLMCaller = async (prompt, system, _cfg, o) => {
    prompts.push(prompt);
    const isTele = system.includes('研判官');
    await sleep(isTele ? (opts.teleDelay ?? 5) : (opts.commentDelay ?? 5));
    if (o?.signal?.aborted) throw new Error('cancelled');
    if (isTele) {
      return {
        content: JSON.stringify({
          blastRate: 70,
          hotTopics: ['#测试#'],
          stanceDist: { red: 1, blue: 3, neutral: 1 },
          sentimentCurve: [{ t: 0, value: -0.5 }, { t: 10, value: -0.7 }],
          focusShift: '焦点转移',
        }),
        totalTokens: 100,
        promptTokens: 80,
        completionTokens: 20,
      };
    }
    if (opts.failComments) throw new Error('boom');
    return {
      content: JSON.stringify({ text: '评论', replyTo: 'c0', sentiment: -2, likes: 999999, infectCount: 10, triggers: ['翻旧账', '不存在'] }),
      totalTokens: 10,
      promptTokens: 8,
      completionTokens: 2,
    };
  };
  return { call, prompts };
}

describe('runSimulation 编排', () => {
  it('3 轮 × 6 网民 + 3 次研判 = 21 次调用；词元累计正确；事件完整', async () => {
    const { call, prompts } = fakeLLM();
    const events: SimulationEvent[] = [];
    const res = await runSimulation({ draft: preset.draft, facts: preset.facts }, (e) => events.push(e), { call, cfg });
    expect(prompts).toHaveLength(21);
    expect(res.totalTokens).toBe(18 * 10 + 3 * 100);
    expect(events.filter((e) => e.type === 'comment')).toHaveLength(18);
    expect(events.filter((e) => e.type === 'telemetry')).toHaveLength(3);
  });

  it('流水线：第 1 轮研判与第 2 轮网民发言并行（r2 round_start 早于 r1 telemetry）', async () => {
    const { call } = fakeLLM({ commentDelay: 10, teleDelay: 60 });
    const order: string[] = [];
    await runSimulation(
      { draft: preset.draft, facts: preset.facts },
      (e) => {
        if (e.type === 'round_start') order.push(`start:${e.data.round}`);
        if (e.type === 'telemetry') order.push(`tele:${e.data.round}`);
      },
      { call, cfg },
    );
    expect(order.indexOf('start:r2_6h')).toBeLessThan(order.indexOf('tele:r1_1h'));
    // 遥测链保持回合顺序
    expect(order.indexOf('tele:r1_1h')).toBeLessThan(order.indexOf('tele:r2_6h'));
    expect(order.indexOf('tele:r2_6h')).toBeLessThan(order.indexOf('tele:r3_24h'));
  });

  it('输出归一化：情绪/点赞截断、非法触发词剔除、首轮 replyTo 置空', async () => {
    const { call } = fakeLLM();
    const events: SimulationEvent[] = [];
    await runSimulation({ draft: preset.draft, facts: preset.facts }, (e) => events.push(e), { call, cfg });
    const comments = events.flatMap((e) => (e.type === 'comment' ? [e.data] : []));
    const first = comments.filter((c) => c.round === 'r1_1h');
    expect(first.every((c) => c.replyTo === null)).toBe(true);
    expect(comments.every((c) => c.sentiment === -1 && c.likes === 50000)).toBe(true);
    expect(comments.every((c) => c.triggers.every((t) => t !== ('不存在' as never)))).toBe(true);
    const tele = events.flatMap((e) => (e.type === 'telemetry' ? [e.data] : []));
    expect(tele[0].stanceDist.red + tele[0].stanceDist.blue + tele[0].stanceDist.neutral).toBeCloseTo(1, 2);
  });

  it('不可公开的内部事实不进入质询方（模拟公众）上下文；发布渠道注入 Prompt', async () => {
    const { call, prompts } = fakeLLM();
    const facts = [...preset.facts, { id: 'f9', statement: '内部机密：老板早已知情', source: '内部', citable: false }];
    await runSimulation({ draft: preset.draft, facts }, () => {}, { call, cfg });
    const commentPrompts = prompts.filter((p) => p.includes('请以你的网民身份'));
    expect(commentPrompts.length).toBe(18);
    expect(commentPrompts.some((p) => p.includes('老板早已知情'))).toBe(false);
    expect(commentPrompts.every((p) => p.includes('官方微博'))).toBe(true);
  });

  it('网民调用失败时以占位评论补位，不中断推演', async () => {
    const { call } = fakeLLM({ failComments: true });
    const events: SimulationEvent[] = [];
    await runSimulation({ draft: preset.draft, facts: preset.facts }, (e) => events.push(e), { call, cfg });
    const comments = events.filter((e) => e.type === 'comment');
    expect(comments).toHaveLength(18);
  });

  it('突发变量仅在指定回合注入', async () => {
    const { call, prompts } = fakeLLM();
    const events: SimulationEvent[] = [];
    await runSimulation(
      { draft: preset.draft, facts: preset.facts, injectEvents: [{ id: 'x', description: '曝光截图', atRound: 'r2_6h' }] },
      (e) => events.push(e),
      { call, cfg },
    );
    expect(events.filter((e) => e.type === 'inject')).toHaveLength(1);
    expect(prompts.filter((p) => p.includes('曝光截图')).length).toBe(6 + 1);
  });

  it('AbortSignal 中止后停止后续调用并抛出 AbortError', async () => {
    const { call, prompts } = fakeLLM({ commentDelay: 20 });
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 30);
    await expect(
      runSimulation({ draft: preset.draft, facts: preset.facts }, () => {}, { call, cfg, signal: ac.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    await sleep(80);
    expect(prompts.length).toBeLessThan(21);
  });

  it('未配置 Key 时直接报错', async () => {
    const call = vi.fn();
    await expect(
      runSimulation({ draft: preset.draft, facts: [] }, () => {}, { call, cfg: { ...cfg, apiKey: '' } }),
    ).rejects.toBeInstanceOf(MissingLLMKeyError);
    expect(call).not.toHaveBeenCalled();
  });
});
