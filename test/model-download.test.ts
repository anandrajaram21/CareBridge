// The model download state machine and the resumable downloader, against an in-memory store.
import { describe, expect, it } from 'vitest';

import {
  checkModel,
  downloadModel,
  DownloadError,
  formatProgress,
  initialModelState,
  modelProgress,
  modelReducer,
  type ModelSpec,
  type ModelState,
  type ModelStore,
  WHISPER_MODEL,
} from '@/lib/speech/model';

const SPEC: ModelSpec = { fileName: 'm.bin', url: 'https://example.com/m.bin', bytes: 1000 };
const noWait = async () => undefined;

/**
 * An in-memory ModelStore. `plan` says what each request does: deliver up to n bytes then end,
 * or deliver n bytes then fail.
 */
function memoryStore(plan: ({ deliver: number } | { deliverThenFail: number })[], initialPartial = 0) {
  let partial = initialPartial;
  let finished = 0;
  const offsets: number[] = [];
  const store: ModelStore = {
    finishedSize: () => finished,
    finishedPath: () => 'file:///models/m.bin',
    partialSize: () => partial,
    discardPartial: () => {
      partial = 0;
    },
    finish: () => {
      finished = partial;
      partial = 0;
    },
    async appendFrom(_url, offset, onBytes) {
      offsets.push(offset);
      const step = plan.shift() ?? { deliver: SPEC.bytes };
      const n = 'deliver' in step ? step.deliver : step.deliverThenFail;
      const amount = Math.min(n, SPEC.bytes - offset);
      for (let written = 100; written <= amount; written += 100) onBytes(written);
      partial += amount;
      if ('deliverThenFail' in step) throw new Error('network lost');
    },
  };
  return { store, offsets, get partial() { return partial; } };
}

describe('modelReducer', () => {
  const run = (events: Parameters<typeof modelReducer>[1][], from: ModelState = initialModelState) =>
    events.reduce(modelReducer, from);

  it('goes checking → missing → downloading → ready', () => {
    const state = run([
      { type: 'checked', ready: false, received: 0, total: 1000 },
      { type: 'start' },
      { type: 'progress', received: 400 },
      { type: 'done', path: '/m.bin' },
    ]);
    expect(state).toEqual({ status: 'ready', path: '/m.bin' });
  });

  it('keeps progress through a failure and resumes from it', () => {
    const failed = run([
      { type: 'checked', ready: false, received: 200, total: 1000 },
      { type: 'start' },
      { type: 'progress', received: 600 },
      { type: 'failed', message: 'offline' },
    ]);
    expect(failed).toEqual({ status: 'failed', received: 600, total: 1000, message: 'offline' });
    expect(modelProgress(failed)).toBeCloseTo(0.6);
    expect(modelReducer(failed, { type: 'start' })).toEqual({ status: 'downloading', received: 600, total: 1000 });
  });

  it('ignores events that do not apply', () => {
    const ready: ModelState = { status: 'ready', path: '/m.bin' };
    expect(modelReducer(ready, { type: 'start' })).toBe(ready);
    expect(modelReducer(ready, { type: 'failed', message: 'x' })).toBe(ready);
    const downloading: ModelState = { status: 'downloading', received: 500, total: 1000 };
    expect(modelReducer(downloading, { type: 'start' })).toBe(downloading);
    // Progress never goes backwards or past the total.
    expect(modelReducer(downloading, { type: 'progress', received: 100 })).toMatchObject({ received: 500 });
    expect(modelReducer(downloading, { type: 'progress', received: 5000 })).toMatchObject({ received: 1000 });
  });

  it('formats progress for people', () => {
    expect(formatProgress(84_000_000, WHISPER_MODEL.bytes)).toBe('84 of 190 MB');
  });
});


describe('downloadModel', () => {
  it('downloads in one go and reports progress', async () => {
    const fake = memoryStore([{ deliver: 1000 }]);
    const seen: number[] = [];
    const path = await downloadModel(fake.store, SPEC, { onProgress: (n) => seen.push(n), wait: noWait });
    expect(path).toBe('file:///models/m.bin');
    expect(fake.store.finishedSize()).toBe(1000);
    expect(seen.at(-1)).toBe(1000);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it('resumes from the bytes already on the phone after a dropped connection', async () => {
    const fake = memoryStore([{ deliverThenFail: 400 }, { deliverThenFail: 300 }, { deliver: 1000 }], 100);
    await downloadModel(fake.store, SPEC, { wait: noWait });
    expect(fake.offsets).toEqual([100, 500, 800]);
    expect(fake.store.finishedSize()).toBe(1000);
  });

  it('gives up with a friendly message after repeated failures, keeping what it has', async () => {
    const fake = memoryStore([
      { deliverThenFail: 200 },
      { deliverThenFail: 0 },
      { deliverThenFail: 0 },
      { deliverThenFail: 0 },
    ]);
    await expect(downloadModel(fake.store, SPEC, { wait: noWait, retries: 3 })).rejects.toThrow(DownloadError);
    expect(fake.partial).toBe(200);
    // Try again carries on from 200.
    await downloadModel(fake.store, SPEC, { wait: noWait });
    expect(fake.offsets.at(-1)).toBe(200);
    expect(fake.store.finishedSize()).toBe(1000);
  });

  it('throws away a partial file that is bigger than the model', async () => {
    const fake = memoryStore([{ deliver: 1000 }], 5000);
    await downloadModel(fake.store, SPEC, { wait: noWait });
    expect(fake.offsets).toEqual([0]);
  });

  it('finishes without a request when the partial file is already complete', async () => {
    const fake = memoryStore([], 1000);
    await downloadModel(fake.store, SPEC, { wait: noWait });
    expect(fake.offsets).toEqual([]);
    expect(checkModel(fake.store, SPEC)).toMatchObject({ ready: true });
  });
});
