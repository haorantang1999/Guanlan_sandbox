// Step2 右脑推演 API — SSE 流式推送评论流 + 突发事件 + 遥测 + 词元用量
// 客户端断开（req.signal / stream cancel）即中止后续 LLM 调用，避免空烧词元。
import { SimulateRequestSchema } from '@/lib/contracts/api';
import { hasLLMKey } from '@/lib/llm/client';
import { jsonError, parseBody } from '@/lib/server/http';
import { resolveLLMConfig } from '@/lib/server/llmConfig';
import { issueUsageTicket } from '@/lib/server/usageTicket';
import { MissingLLMKeyError, runSimulation } from '@/lib/simulation/orchestrator';
import type { SimulationStreamEvent } from '@/types/sandbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const parsed = await parseBody(req, SimulateRequestSchema);
  if (!parsed.ok) return parsed.response;
  const cfg = resolveLLMConfig(req);
  if (!hasLLMKey(cfg)) return jsonError(new MissingLLMKeyError().message, 503);

  const encoder = new TextEncoder();
  const abort = new AbortController();
  req.signal.addEventListener('abort', () => abort.abort(), { once: true });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (evt: SimulationStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(evt)}\n\n`));
        } catch {
          closed = true; // 客户端已断开
        }
      };
      try {
        const { totalTokens, elapsedMs } = await runSimulation(parsed.data, send, { cfg, signal: abort.signal });
        send({
          type: 'done',
          data: { totalTokens, elapsedMs, ...(totalTokens > 0 ? { ticket: issueUsageTicket('simulate', totalTokens) } : {}) },
        });
      } catch (e) {
        if (!abort.signal.aborted) send({ type: 'error', data: e instanceof Error ? e.message : String(e) });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
