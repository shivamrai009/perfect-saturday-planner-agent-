import { runAgent } from '@/lib/agent';
import type { AgentEvent, RawInput } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Streams the agent's trace and result as newline-delimited JSON. */
export async function POST(req: Request) {
  let input: RawInput;
  try {
    input = await req.json();
  } catch {
    return Response.json({ error: 'Body must be JSON' }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: AgentEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + '\n'));
      try {
        await runAgent(input, emit);
      } catch (err) {
        console.error(err);
        emit({ type: 'error', message: 'Something went wrong while planning. Please try again.' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
