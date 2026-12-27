import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { LEVELS, type NumberedPicture } from '@/lib/paintByNumber';
import { createRaster } from '@/lib/processing';
import type { WorkerRequest } from '../processing';

vi.mock('@/lib/processing/canvas', () => ({ rasterToUrl: () => 'painted.png' }));
vi.mock('../numberedArt', () => ({ closeUp: (picture: NumberedPicture) => `close-up of ${picture.areas.length}` }));

import { useNumberedPicture } from '../useNumberedPicture';

const source = createRaster(4, 4);
const fewer = { ...LEVELS.beginner, size: 16 };
const balanced = { ...LEVELS.intermediate, size: 16 };
const more = { ...LEVELS.advanced, size: 16 };

/** A picture with this many areas, to tell answers apart. */
const picture = (areas: number) => ({ areas: Array.from({ length: areas }), painted: source }) as unknown as NumberedPicture;

class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage?: (event: { data: unknown }) => void;
  onerror?: () => void;
  asked: Extract<WorkerRequest, { numbers: unknown }>[] = [];
  terminate = vi.fn();
  constructor() { FakeWorker.all.push(this); }
  postMessage(request: never) { this.asked.push(request); }
  async fail(index: number) {
    await act(async () => { this.onmessage?.({ data: { id: this.asked[index].id, error: 'broken' } }); });
  }
  async answer(index: number, areas: number) {
    await act(async () => { this.onmessage?.({ data: { id: this.asked[index].id, picture: picture(areas) } }); });
  }
}

const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(500); });
function start(settings = balanced) {
  const hook = renderHook((props) => useNumberedPicture(source, props), { initialProps: settings });
  return { ...hook, worker: () => FakeWorker.all[FakeWorker.all.length - 1] };
}

describe('useNumberedPicture', () => {
  beforeEach(() => { vi.useFakeTimers(); FakeWorker.all = []; vi.stubGlobal('Worker', FakeWorker); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('draws the current settings first, then the other levels one at a time', async () => {
    const { result, worker } = start();
    expect(result.current).toMatchObject({ picture: null, busy: true, levels: {} });
    await settle();
    expect(worker().asked.map((request) => request.numbers)).toEqual([balanced]);

    await worker().answer(0, 188);
    expect(result.current).toMatchObject({ busy: false, paintedUrl: 'painted.png', levels: { intermediate: { areas: 188, closeUp: 'close-up of 188' } } });
    expect(result.current.picture?.areas).toHaveLength(188);
    await settle();
    expect(worker().asked.map((request) => request.numbers)).toEqual([balanced, fewer]);
    await worker().answer(1, 60);
    await settle();
    expect(worker().asked[2].numbers).toEqual(more);
    await worker().answer(2, 375);
    expect(result.current.levels).toMatchObject({ beginner: { areas: 60 }, intermediate: { areas: 188 }, advanced: { areas: 375 } });
    // The sheet still shows the level that was asked for.
    expect(result.current.picture?.areas).toHaveLength(188);
  });

  it('ends on the last of several quick changes, and never shows a late answer', async () => {
    const { result, rerender, worker } = start();
    await settle();
    rerender({ ...balanced, size: 20 });
    rerender({ ...balanced, size: 24 });
    await settle();
    expect(result.current.busy).toBe(true);
    await worker().answer(0, 100);
    expect(worker().asked.map((request) => request.numbers.size)).toEqual([16, 24]);
    expect(result.current).toMatchObject({ picture: null, busy: true });
    // The counts belong to a canvas size, so those for 16 inches aren't shown at 24.
    expect(result.current.levels).toEqual({});
    await worker().answer(1, 240);
    expect(result.current.busy).toBe(false);
    expect(result.current.picture?.areas).toHaveLength(240);
  });

  it('skips the choices in between when changes come faster than it can draw', async () => {
    const { result, rerender, worker } = start();
    await settle();
    for (const paletteSize of [12, 10, 8, 6]) {
      rerender({ ...balanced, paletteSize });
      await settle();
    }
    expect(worker().asked).toHaveLength(1);
    await worker().answer(0, 188);
    expect(worker().asked.map((request) => request.numbers.paletteSize)).toEqual([16, 6]);
    await worker().answer(1, 40);
    expect(result.current).toMatchObject({ busy: false, picture: { areas: { length: 40 } } });
  });

  it('switches at once to a level it has already drawn', async () => {
    const { result, rerender, worker } = start();
    await settle();
    await worker().answer(0, 188);
    await settle();
    await worker().answer(1, 60);
    rerender(fewer);
    expect(result.current.busy).toBe(false);
    expect(result.current.picture?.areas).toHaveLength(60);
  });

  it('keeps the old picture up, but busy, while the next one is drawn', async () => {
    const { result, rerender, worker } = start();
    await settle();
    await worker().answer(0, 188);
    rerender({ ...balanced, paletteSize: 12 });
    expect(result.current.busy).toBe(true);
    expect(result.current.picture?.areas).toHaveLength(188);
  });

  it('starts no worker and is never busy without a picture', async () => {
    const { result } = renderHook(() => useNumberedPicture(null, balanced));
    await settle();
    expect(FakeWorker.all).toHaveLength(0);
    expect(result.current).toEqual({ picture: null, paintedUrl: '', busy: false, failed: false, levels: {}, failedLevels: [] });
  });

  it('tries a failed picture again when it is chosen again', async () => {
    const { result, rerender, worker } = start();
    await settle();
    await worker().fail(0);
    expect(result.current).toMatchObject({ failed: true, busy: false, failedLevels: ['intermediate'] });
    await settle();
    await worker().answer(1, 60);
    rerender(fewer);
    await settle();
    await worker().answer(2, 375);
    rerender(balanced);
    expect(result.current).toMatchObject({ failed: false, busy: true, failedLevels: [] });
    await settle();
    expect(worker().asked[3].numbers).toEqual(balanced);
    await worker().answer(3, 188);
    expect(result.current).toMatchObject({ failed: false, busy: false, levels: { intermediate: { areas: 188 } } });
  });

  it('asks for a failed picture only once while it stays chosen', async () => {
    const { worker } = start();
    await settle();
    await worker().fail(0);
    await settle();
    await worker().answer(1, 60);
    await settle();
    await worker().answer(2, 375);
    await settle();
    expect(worker().asked.map((request) => request.numbers)).toEqual([balanced, fewer, more]);
  });

  it('draws on the page itself when the worker breaks', async () => {
    const { result, worker } = start();
    await settle();
    await act(async () => { worker().onerror?.(); await vi.advanceTimersByTimeAsync(500); });
    expect(result.current.busy).toBe(false);
    expect(result.current.picture?.areas).toHaveLength(1);
  });
});
