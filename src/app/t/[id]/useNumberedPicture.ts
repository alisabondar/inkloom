import { useEffect, useMemo, useRef, useState } from 'react';
import { LEVELS, type NumberedPicture } from '@/lib/paintByNumber';
import type { Difficulty, RasterImage } from '@/lib/processing';
import { rasterToUrl } from '@/lib/processing/canvas';
import { closeUp } from './numberedArt';
import { answer, type NumberParams, type WorkerRequest, type WorkerResponse } from './processing';

/** Waits for a pause in the changes, so stepping through sizes doesn't draw every one. */
const DELAY = 120;

export interface LevelPreview { areas: number; closeUp: string }

interface Drawn { key: string; picture: NumberedPicture; paintedUrl: string; preview: LevelPreview }

const keyOf = ({ paletteSize, smallestArea, size }: NumberParams) => `${paletteSize}|${smallestArea}|${size}`;
const levelsAt = (size: number) => Object.entries(LEVELS).map(([level, settings]) => ({ level: level as Difficulty, settings: { ...settings, size } }));

/**
 * Asks a worker for one picture at a time. A picture asked for meanwhile waits, and a newer one takes
 * its place, so quick changes don't pile up. If the worker can't start or breaks, pictures are drawn
 * on the page instead. `onAnswer` gets null when the picture can't be drawn at all.
 */
function createStudio(image: RasterImage, onAnswer: (key: string, picture: NumberedPicture | null) => void) {
  type Request = WorkerRequest & { numbers: NumberParams };
  let current: Request | null = null;
  let next: NumberParams | null = null;
  let lastId = 0;
  let worker: Worker | null = null;
  let stopped = false;

  const finish = (id: number, picture: NumberedPicture | null) => {
    if (stopped || current?.id !== id) return;
    const { numbers } = current;
    current = null;
    if (next) start(next);
    onAnswer(keyOf(numbers), picture);
  };
  const drawHere = (request: Request) => window.setTimeout(() => {
    if (stopped) return;
    let picture: NumberedPicture | null = null;
    try { picture = answer(request).picture ?? null; } catch { /* reported as null */ }
    finish(request.id, picture);
  });
  const start = (numbers: NumberParams) => {
    const request = { id: ++lastId, image, numbers };
    current = request;
    next = null;
    if (worker) worker.postMessage(request satisfies WorkerRequest);
    else drawHere(request);
  };

  if (typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./processing.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => finish(data.id, data.picture ?? null);
      worker.onerror = () => {
        worker?.terminate();
        worker = null;
        if (current) drawHere(current);
      };
    } catch {
      worker = null;
    }
  }

  return {
    ask(numbers: NumberParams) {
      if (!current) start(numbers);
      else next = keyOf(current.numbers) === keyOf(numbers) ? null : numbers;
    },
    stop() {
      stopped = true;
      worker?.terminate();
    },
  };
}

/**
 * Splits a picture into numbered areas away from the page, so the page stays quick. The settings in
 * use come first; then the other levels are drawn, one at a time, for their previews and area counts.
 * The last picture stays up, with `busy` set, until the new one is ready.
 */
export function useNumberedPicture(source: RasterImage | null, { paletteSize, smallestArea, size }: NumberParams) {
  const settings = useMemo(() => ({ paletteSize, smallestArea, size }), [paletteSize, smallestArea, size]);
  const key = keyOf(settings);
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const [shownKey, setShownKey] = useState<string | null>(null);
  const [failedKeys, setFailedKeys] = useState<string[]>([]);
  const studio = useRef<ReturnType<typeof createStudio> | null>(null);

  // What to keep: the settings in use, what's on screen, and the levels at this size.
  const keep = useRef<Set<string>>(new Set());
  useEffect(() => {
    keep.current = new Set([key, ...(shownKey ? [shownKey] : []), ...levelsAt(size).map((level) => keyOf(level.settings))]);
  }, [key, shownKey, size]);

  useEffect(() => {
    if (!source) return;
    const current = createStudio(source, (answered, picture) => {
      if (!picture) { setFailedKeys((keys) => [...keys, answered]); return; }
      const entry: Drawn = {
        key: answered,
        picture,
        paintedUrl: rasterToUrl(picture.painted),
        preview: { areas: picture.areas.length, closeUp: closeUp(picture, 'painted') },
      };
      setDrawn((all) => [...all.filter((other) => other.key !== answered), entry].filter((other) => keep.current.has(other.key)));
    });
    studio.current = current;
    return () => { current.stop(); studio.current = null; };
  }, [source]);

  const find = (wanted: string) => drawn.find((entry) => entry.key === wanted);
  if (find(key) && shownKey !== key) setShownKey(key);

  // Choosing settings that failed before tries them again.
  const [chosenKey, setChosenKey] = useState(key);
  if (chosenKey !== key) {
    setChosenKey(key);
    if (failedKeys.includes(key)) setFailedKeys(failedKeys.filter((failedKey) => failedKey !== key));
  }

  const next = [settings, ...levelsAt(size).map((level) => level.settings)]
    .find((wanted) => !find(keyOf(wanted)) && !failedKeys.includes(keyOf(wanted)));
  const nextKey = next && keyOf(next);
  useEffect(() => {
    if (!source || !nextKey) return;
    const [colors, area, inches] = nextKey.split('|').map(Number);
    const timer = window.setTimeout(() => studio.current?.ask({ paletteSize: colors, smallestArea: area, size: inches }), DELAY);
    return () => window.clearTimeout(timer);
  }, [source, nextKey]);

  const failed = failedKeys.includes(key);
  const shown = failed ? undefined : find(key) ?? (shownKey ? find(shownKey) : undefined);
  const levels: Partial<Record<Difficulty, LevelPreview>> = {};
  for (const { level, settings: levelSettings } of levelsAt(size)) {
    const entry = find(keyOf(levelSettings));
    if (entry) levels[level] = entry.preview;
  }
  return {
    picture: shown?.picture ?? null,
    paintedUrl: shown?.paintedUrl ?? '',
    /** The picture isn't the one the settings ask for. */
    busy: Boolean(source) && !failed && shown?.key !== key,
    failed,
    levels,
    /** Levels that couldn't be drawn at this size, so there is nothing to count. */
    failedLevels: levelsAt(size).filter((level) => failedKeys.includes(keyOf(level.settings))).map(({ level }) => level),
  };
}
