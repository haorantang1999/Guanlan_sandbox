import { describe, expect, it } from 'vitest';
import { extractReplacement, scanTabooWords, buildLocalFallbackAudit } from '@/lib/audit/tabooScanner';
import { checkAction, type WorkflowSnapshot } from '@/lib/domain/workflow';
import { inputFingerprint, nextFactId, publicFacts } from '@/lib/domain/facts';
import { parseJSON } from '@/lib/llm/client';
import { searchCorpus, corpusContext } from '@/lib/rag/matcher';
import { AttestRequestSchema, SimulateRequestSchema } from '@/lib/contracts/api';
import { buildLocalFallbackRewrite, baselineBlastRate } from '@/lib/services/rewrite';
import { runAudit } from '@/lib/services/audit';
import { DEMO_PRESETS, getPreset } from '@data/demo_presets';
import { REPLAY_SNAPSHOTS } from '@data/stage_replay_snapshot';

describe('雷区词典扫描', () => {
  it('长词优先、重叠去重', () => {
    const hits = scanTabooWords('该事件系个别员工个人行为，与公司无关');
    expect(hits.map((h) => h.word)).toContain('个别员工个人行为');
    expect(hits.map((h) => h.word)).not.toContain('个别员工');
    expect(hits.map((h) => h.word)).not.toContain('个人行为');
  });

  it('三套剧本初稿均能命中雷区（演示稳定性）', () => {
    for (const p of DEMO_PRESETS) expect(scanTabooWords(p.draft.body).length).toBeGreaterThanOrEqual(2);
  });

  it('一键采纳：词典替换词 / 引号建议可提取，描述性建议返回 null', () => {
    expect(extractReplacement('深表遗憾', '任意')).toBe('深感愧疚并诚恳致歉');
    expect(extractReplacement('xx', '改为「已责令停业整改」，不甩锅')).toBe('已责令停业整改');
    expect(extractReplacement('xx', '建议补充整改措施')).toBeNull();
  });

  it('本地降级审校：识别泄露不可公开事实', () => {
    const res = buildLocalFallbackAudit(
      [{ id: 'f1', statement: '内部会议纪要显示早已知情', source: '内部', citable: false }],
      '据内部会议纪要显示早已知情，我们深表遗憾',
      [],
    );
    expect(res.mode).toBe('local_fallback');
    expect(res.passed).toBe(false);
    expect(res.issues.some((i) => i.refIds.includes('f1'))).toBe(true);
  });
});

describe('工作流守卫', () => {
  const base: WorkflowSnapshot = {
    busy: false,
    hasDraft: true,
    auditCurrent: false,
    simulationComplete: false,
    simulationCurrent: false,
    rewriteExists: false,
  };
  it('存证需要当前有效的一审 + 完整二审', () => {
    expect(checkAction('attest', base).ok).toBe(false);
    expect(checkAction('attest', { ...base, auditCurrent: true }).ok).toBe(false);
    expect(checkAction('attest', { ...base, auditCurrent: true, simulationComplete: true }).ok).toBe(false);
    expect(
      checkAction('attest', { ...base, auditCurrent: true, simulationComplete: true, simulationCurrent: true }).ok,
    ).toBe(true);
  });
  it('重写至少需要一审或二审；运行中全部禁用', () => {
    expect(checkAction('rewrite', base).ok).toBe(false);
    expect(checkAction('rewrite', { ...base, auditCurrent: true }).ok).toBe(true);
    expect(checkAction('audit', { ...base, busy: true }).ok).toBe(false);
    expect(checkAction('audit', { ...base, hasDraft: false }).reason).toMatch(/初稿/);
  });
});

describe('领域工具', () => {
  it('nextFactId 删除后不重复', () => {
    expect(nextFactId([{ id: 'f1' }, { id: 'f3' }] as never)).toBe('f4');
  });
  it('publicFacts 过滤内部事实；指纹随初稿变化', () => {
    const p = getPreset('food_safety')!;
    expect(publicFacts([...p.facts, { ...p.facts[0], id: 'fx', citable: false }])).toHaveLength(p.facts.length);
    expect(inputFingerprint(p.draft, p.facts)).not.toBe(inputFingerprint({ ...p.draft, body: p.draft.body + '!' }, p.facts));
  });
});

describe('parseJSON 容错', () => {
  it('剥离围栏、尾逗号、裸换行', () => {
    expect(parseJSON<{ a: number }>('```json\n{"a": 1,}\n```').a).toBe(1);
    expect(parseJSON<{ t: string }>('前缀 {"t": "第一行\n第二行"} 后缀').t).toBe('第一行\n第二行');
  });
});

describe('语料检索', () => {
  it('命中关键词并返回 refs', () => {
    const ctx = corpusContext('食品安全 致歉 整改', 3);
    expect(ctx.refs.length).toBeGreaterThan(0);
    expect(ctx.text).toContain(ctx.refs[0]);
    expect(searchCorpus('', 2)).toHaveLength(2);
  });
});

describe('API 契约', () => {
  it('超长初稿被拒绝', () => {
    const p = getPreset('food_safety')!;
    const r = SimulateRequestSchema.safeParse({ draft: { ...p.draft, body: 'x'.repeat(5000) }, facts: p.facts });
    expect(r.success).toBe(false);
  });
  it('非法渠道被过滤', () => {
    const p = getPreset('food_safety')!;
    const r = SimulateRequestSchema.parse({ draft: { ...p.draft, channels: ['官方微博', '黑客频道'] }, facts: [] });
    expect(r.draft.channels).toEqual(['官方微博']);
  });
  it('存证要求二审评论与遥测非空；快照数据可通过契约校验', () => {
    const s = REPLAY_SNAPSHOTS.food_safety;
    const ok = AttestRequestSchema.safeParse({
      payload: {
        audit: { facts: s.facts, draft: s.draft, result: s.audit },
        simulation: { draft: s.draft, injectEvents: [], comments: s.comments, telemetry: s.telemetry },
        rewrite: s.rewrite,
      },
    });
    expect(ok.success).toBe(true);
    const bad = AttestRequestSchema.safeParse({
      payload: {
        audit: { facts: s.facts, draft: s.draft, result: s.audit },
        simulation: { draft: s.draft, injectEvents: [], comments: [], telemetry: [] },
      },
    });
    expect(bad.success).toBe(false);
  });
});

describe('无 Key 降级', () => {
  it('审校服务走本地规则', async () => {
    const p = getPreset('product_recall')!;
    const res = await runAudit({ facts: p.facts, draftBody: p.draft.body }, { cfg: { baseUrl: '', apiKey: '', model: '' } });
    expect(res.mode).toBe('local_fallback');
    expect(res.issues.length).toBeGreaterThan(0);
  });
  it('重写模板：四段式、无雷区词、只引用可公开事实', () => {
    const p = getPreset('gov_notice')!;
    const facts = [...p.facts, { id: 'f9', statement: '内部：领导曾批示缓报', source: '内部', citable: false }];
    const res = buildLocalFallbackRewrite({ draft: p.draft, facts, comments: [], auditIssues: [], auditScore: 30 }, []);
    expect(res.body.split('\n\n')).toHaveLength(4);
    expect(scanTabooWords(res.body)).toHaveLength(0);
    expect(res.body).not.toContain('缓报');
    expect(res.blastRateBefore).toBe(70);
    expect(baselineBlastRate({ blastRate: 88 })).toBe(88);
  });
});
