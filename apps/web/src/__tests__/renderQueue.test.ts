import { describe, expect, it } from 'vitest';
import { RenderQueue } from '../engine/renderQueue.js';

describe('RenderQueue', () => {
  it('executes queued tasks strictly sequentially (concurrency = 1)', async () => {
    const queue = new RenderQueue();
    const events: string[] = [];

    const makeTask = (id: string, delayMs: number) => async () => {
      events.push(`start:${id}`);
      await new Promise((r) => setTimeout(r, delayMs));
      events.push(`end:${id}`);
      return id;
    };

    const results = await Promise.all([
      queue.enqueue(makeTask('A', 25)),
      queue.enqueue(makeTask('B', 10)),
      queue.enqueue(makeTask('C', 5)),
    ]);

    expect(results).toEqual(['A', 'B', 'C']);
    expect(events).toEqual([
      'start:A',
      'end:A',
      'start:B',
      'end:B',
      'start:C',
      'end:C',
    ]);
  });

  it('rejects aborted tasks immediately', async () => {
    const queue = new RenderQueue();
    const controller = new AbortController();
    controller.abort();

    await expect(queue.enqueue(async () => 'never', controller.signal)).rejects.toThrow();
  });
});
