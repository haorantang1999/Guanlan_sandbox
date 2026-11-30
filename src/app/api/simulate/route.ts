// Step2 右脑推演 API — SSE 流式推送评论流 + 突发事件 + 遥测 + 词元用量
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { runSimulation } from '@/lib/orchestrator';
import type { DraftInput, FactItem, InjectEvent } from '@/types/sandbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SimulateRequestSchema = z.object({
  draft: z.object({
    title: z.string().default(''),
    body: z.string().trim().min(1, '声明初稿不能为空'),
    channels: z.array(z.string()).default([]),
  }),
  facts: z
    .array(
      z.object({
        id: z.string(),
        statement: z.string(),
        source: z.string(),
        citable: z.boolean().default(true),
      }),
    )
    .default([]),
  injectEvents: z
    .array(
      z.object({
        id: z.string(),
        description: z.string().trim().min(1),
        atRound: z.enum(['r1_1h', 'r2_6h', 'r3_24h']),
      }),
    )
    .default([]),
});

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: '请求体 JSON 格式错误' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const parsed = SimulateRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: parsed.error.issues[0]?.message ?? '声明初稿不能为空' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const { draft, facts, injectEvents } = parsed.data;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
        } catch {
          // 客户端提前断开连接时忽略写入异常
        }
      };
      try {
        const { totalTokens } = await runSimulation(
          {
            draft: draft as DraftInput,
            facts: facts as FactItem[],
            injectEvents: injectEvents as InjectEvent[],
          },
          (evt) => send(evt),
        );
        send({ type: 'done', data: { totalTokens } });
      } catch (e) {
        send({ type: 'error', data: e instanceof Error ? e.message : String(e) });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
