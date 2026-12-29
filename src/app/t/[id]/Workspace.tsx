'use client';

import Link from 'next/link';
import { useActionState, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Button, Chip, CopyButton, HandNote, LayerCard, OptionGroup, PaintTin, Paper, SnapSlider, Stepper, TabPanel, Tabs, Tape, TAPE_COLORS, TextButton, type SnapStop } from '@/components/studio';
import { studioToken } from '@/components/studio/tokens';
import { lineArt, settingsForDifficulty, SKETCH_WEIGHT, traceLines, type Difficulty, type RasterImage } from '@/lib/processing';
import { drawGrid, loadRaster, rasterToCanvas, rasterToUrl } from '@/lib/processing/canvas';
import { buildProjectPlan, fabricColor, formatMinutes, MEDIUMS, planAsText } from '@/lib/plan';
import { sheetLayout } from '@/lib/sheets';
import { formatSize, SIZES } from '@/lib/sizes';
import { copyText, shoppingListText, shoppingPalette, type ShoppingColor } from '@/lib/shopping';
import { COLOR_OPTIONS, LEVELS, MOSTLY_ONE_COLOR, SMALLEST_AREAS } from '@/lib/paintByNumber';
import { mixKey, tubesToBuy } from '@/lib/paintByNumber/mixes';
import { NUMBER_POINTS, onePage, sheetNumbers } from '@/lib/paintByNumber/numbers';
import { isAiPicture } from '@/lib/db/pictures';
import type { TemplateCard } from '@/lib/db/queries';
import type { WorkspaceLayer } from '@/lib/db/types';
import type { ActionState } from '@/lib/validation';
import { deleteTemplateAction, setVisibilityAction, updateWorkspaceSettingsAction } from '@/app/actions/templates';
import { NumberedPaints, plural } from './NumberedPaints';
import { NumberedSheet } from './NumberedSheet';
import { closeUp, drawNumbered } from './numberedArt';
import { PrintPack, type NumberKey, type RealSize } from './PrintPack';
import { processAll, type ProcessParams, type ProcessResult, type WorkerRequest, type WorkerResponse } from './processing';
import { useNumberedPicture } from './useNumberedPicture';
import styles from './Workspace.module.css';
import { signOutAction } from '@/app/actions/auth';

const SAVE_DELAY = 800;
const PROCESS_DELAY = 120;
/** A numbered PNG is drawn this much larger than the picture, so its numbers are readable. */
const PNG_SCALE = 3;
/** Printed numbers smaller than this are hard to read. */
const READABLE_POINTS = 5;
const VIEWS = [{ id: 'sheet', label: 'Sheet' }, { id: 'plan', label: 'Plan' }];
const SINGLE_TOOL_MEDIUMS = ['pencil', 'tattoo'];
// Iron-on pens and some stencils leave a mirror image, so the print has to start out flipped.
const TRANSFER_MEDIUMS = ['embroidery', 'tattoo'];

// Presets are the difficulty levels, named by how the template looks.
const PRESETS: { id: Difficulty; label: string; hint: string }[] = [
  { id: 'beginner', label: 'Simple', hint: 'main shapes' },
  { id: 'intermediate', label: 'Balanced', hint: 'shapes + key details' },
  { id: 'advanced', label: 'Detailed', hint: 'fine detail' },
];
// The same levels for paint by number, named by how many areas there are to paint.
const AREA_LEVELS: Record<Difficulty, string> = { beginner: 'Fewer areas', intermediate: 'Balanced', advanced: 'More areas' };
const DETAIL_STOPS: SnapStop[] = [
  { value: 0.15, label: 'Very few' },
  { value: 0.3, label: 'Few' },
  { value: 0.55, label: 'Some' },
  { value: 0.8, label: 'Many' },
  { value: 0.95, label: 'All' },
];
const VALUE_OPTIONS = [2, 3, 4, 5, 6, 7, 8, 9];
const PALETTE_OPTIONS = [3, 4, 5, 6, 8, 10, 12, 14, 16];
const GRID_OPTIONS = [0, 2, 3, 4, 5, 6, 8, 10, 12];
const THUMB_SIZE = 220;

function downscale(img: RasterImage, maxSide: number): RasterImage {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return img;
  ctx.drawImage(rasterToCanvas(img), 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: data.width, height: data.height, data: data.data };
}
const LAYER_ORDER: { id: WorkspaceLayer; label: string }[] = [
  { id: 'lines', label: 'Line art' },
  { id: 'values', label: 'Values' },
  { id: 'grid', label: 'Grid' },
  { id: 'color', label: 'Color ref' },
];
// Paint by number keeps its finished look where other mediums keep their shading.
const NUMBERED_LAYERS: { id: WorkspaceLayer; label: string }[] = [
  { id: 'numbers', label: 'Numbers' },
  { id: 'values', label: 'Finished look' },
  { id: 'grid', label: 'Grid' },
  { id: 'color', label: 'Original' },
];
const DEFAULT_LAYERS: Record<WorkspaceLayer, boolean> = { lines: true, values: false, numbers: false, grid: false, color: false };

export interface Settings extends ProcessParams {
  /** Paint by number only, in inches. */
  smallestArea: number;
  gridSize: number;
  size: number;
  layers: Record<WorkspaceLayer, boolean>;
}

export function initialSettings(template: Pick<TemplateCard, 'settings' | 'difficulty'> & Partial<Pick<TemplateCard, 'medium'>>): Settings {
  const saved = template.settings ?? {};
  const preset = settingsForDifficulty(template.difficulty);
  const level = LEVELS[template.difficulty];
  const isNumbered = template.medium === 'paint-by-number';
  // Projects saved before paint by number had real areas used the layers and palette differently.
  const isOldNumbered = isNumbered && saved.smallestArea === undefined;
  return {
    detail: saved.detail ?? preset.detail,
    // Sketch lines are always fine, whatever an older saved template says.
    weight: SKETCH_WEIGHT,
    valueSteps: saved.valueSteps ?? preset.valueSteps,
    paletteSize: isOldNumbered ? level.paletteSize : saved.paletteSize ?? preset.paletteSize,
    smallestArea: saved.smallestArea ?? level.smallestArea,
    gridSize: saved.gridSize ?? 0,
    size: saved.size ?? SIZES[template.medium ?? 'acrylic'].reference,
    layers: isOldNumbered
      ? { ...DEFAULT_LAYERS, lines: false, numbers: true, grid: Boolean(saved.layers?.grid) }
      : legacyLayers({ ...DEFAULT_LAYERS, ...(saved.layers ?? {}) }),
  };
}

/** Templates saved before the rename stored the color layer as `colour`. */
function legacyLayers(layers: Record<string, boolean>): Record<WorkspaceLayer, boolean> {
  const { colour, ...rest } = layers;
  return { ...rest, color: rest.color || Boolean(colour) } as Record<WorkspaceLayer, boolean>;
}

function slugify(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'inkloom';
}

interface Layers { color: string; lines: string; values: string; numbers: string; width: number; height: number }

/**
 * Paints the visible layers in sheet order: paper, color, values, regions, lines, grid.
 * Leave the paper out for printing, where the real paper is the background.
 */
async function composite(layers: Layers, visible: Record<WorkspaceLayer, boolean>, gridSize: number, { paper }: { paper: boolean }): Promise<string> {
  const { width, height } = layers;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  if (paper) {
    ctx.fillStyle = studioToken('paper');
    ctx.fillRect(0, 0, width, height);
  }
  const order: (keyof Layers & WorkspaceLayer)[] = ['color', 'values', 'lines'];
  for (const id of order) {
    if (!visible[id]) continue;
    const img = new Image();
    img.src = layers[id];
    await img.decode().catch(() => undefined);
    ctx.globalCompositeOperation = id === 'color' ? 'source-over' : 'multiply';
    ctx.globalAlpha = id === 'values' && visible.color ? 0.6 : 1;
    ctx.drawImage(img, 0, 0, width, height);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (visible.grid && gridSize > 0) drawGrid(ctx, { width, height, cells: gridSize, color: studioToken('teal') });
  return canvas.toDataURL('image/png');
}

function useProcessor(enabled: boolean) {
  const workerRef = useRef<Worker | null>(null);
  const seq = useRef(0);
  const pending = useRef(new Map<number, (r: WorkerResponse) => void>());

  useEffect(() => {
    if (!enabled || typeof Worker === 'undefined') return;
    try {
      const worker = new Worker(new URL('./processing.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        pending.current.get(e.data.id)?.(e.data);
        pending.current.delete(e.data.id);
      };
      worker.onerror = () => { workerRef.current = null; worker.terminate(); };
      workerRef.current = worker;
      return () => worker.terminate();
    } catch {
      workerRef.current = null;
    }
  }, [enabled]);

  return useCallback((image: RasterImage, params: ProcessParams) => {
    const id = ++seq.current;
    const worker = workerRef.current;
    const run = (): Promise<{ id: number; result: ProcessResult }> =>
      new Promise((resolve, reject) => {
        // Fallback: main thread, deferred a frame so the slider repaints first.
        requestAnimationFrame(() => {
          try { resolve({ id, result: processAll(image, params) }); } catch (err) { reject(err); }
        });
      });
    if (!worker) return { id, latest: () => seq.current, done: run() };
    const done = new Promise<{ id: number; result: ProcessResult }>((resolve, reject) => {
      pending.current.set(id, (r) => (r.result ? resolve({ id, result: r.result }) : reject(new Error(r.error))));
      const msg: WorkerRequest = { id, image, params };
      worker.postMessage(msg);
    }).catch(() => run());
    return { id, latest: () => seq.current, done };
  }, []);
}

/** A palette color's name, linked to a shop search when there is one. */
function ShopLink({ url, label, children }: { url?: string; label: string; children: ReactNode }) {
  if (!url) return <>{children}</>;
  return (
    <a className={styles.shop} href={url} target="_blank" rel="noopener noreferrer" title={label}>
      {children}
    </a>
  );
}

export interface WorkspaceProps { template: TemplateCard; isOwner: boolean; isGuest?: boolean }

export function Workspace({ template, isOwner, isGuest = false }: WorkspaceProps) {
  const [deleteState, deleteAction] = useActionState(deleteTemplateAction, {} as ActionState);
  const [settings, setSettings] = useState<Settings>(() => initialSettings(template));
  const [difficulty, setDifficulty] = useState<Difficulty>(template.difficulty);
  const [source, setSource] = useState<{ raster: RasterImage; url: string } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [result, setResult] = useState<(ProcessResult & { urls: Omit<Layers, 'color' | 'width' | 'height'> }) | null>(null);
  // Which settings the shown result was drawn with; the sheet is busy until it matches the current ones.
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(template.is_public);
  const [view, setView] = useState('sheet');
  const [fineTune, setFineTune] = useState(false);
  const [printing, setPrinting] = useState<'page' | 'real'>(template.medium === 'paint-by-number' ? 'real' : 'page');
  const [mirrored, setMirrored] = useState(false);
  // The flattened pictures for the print pack, and which request they were drawn for.
  const [flattened, setFlattened] = useState<{ request: object; page: string; underlay: string } | null>(null);
  const isNumbered = template.medium === 'paint-by-number';
  const process = useProcessor(!isNumbered);
  const dirty = useRef(false);

  const mediumLabel = MEDIUMS.find((m) => m.id === template.medium)?.label ?? template.medium;
  // Pencil and tattoo stencils use a single tool, so a color palette doesn't apply.
  const usesPaints = !SINGLE_TOOL_MEDIUMS.includes(template.medium);
  // Embroidery is stitched in thread, so its palette is threads, not paints.
  const colorWord = template.medium === 'embroidery' ? 'Threads' : 'Paints';
  const slug = slugify(template.title);

  useEffect(() => {
    if (!template.conceptUrl) return;
    let live = true;
    loadRaster(template.conceptUrl, { enlarge: isNumbered }).then(
      (s) => live && setSource(s),
      (e: Error) => live && setImageError(e.message),
    );
    return () => { live = false; };
  }, [template.conceptUrl, isNumbered]);

  const { detail, weight, valueSteps, paletteSize } = settings;
  const paramsKey = `${detail}|${weight}|${valueSteps}|${paletteSize}`;
  const { smallestArea } = settings;
  const numbered = useNumberedPicture(isNumbered ? source?.raster ?? null : null, { paletteSize, smallestArea, size: settings.size });
  const areas = isNumbered ? numbered.picture : null;
  const drawError = numbered.failed ? 'Could not split this picture into areas. Try another level or size.' : imageError;
  const loadError = template.conceptUrl ? drawError : 'This template has no concept image.';
  const busy = isNumbered ? numbered.busy : Boolean(source) && drawnKey !== paramsKey;
  useEffect(() => {
    if (!source || isNumbered) return;
    const timer = window.setTimeout(() => {
      const job = process(source.raster, { detail, weight, valueSteps, paletteSize });
      const finish = () => { if (job.id === job.latest()) setDrawnKey(paramsKey); };
      job.done.then(({ id, result: r }) => {
        if (id !== job.latest()) return;
        setResult({ ...r, urls: { lines: rasterToUrl(r.lines), values: rasterToUrl(r.values), numbers: rasterToUrl(r.numbers) } });
        finish();
      }, finish);
    }, PROCESS_DELAY);
    return () => window.clearTimeout(timer);
  }, [source, detail, weight, valueSteps, paletteSize, paramsKey, process, isNumbered]);

  // 8.4: debounce saving to the template (owner only).
  useEffect(() => {
    if (!isOwner || !dirty.current) return;
    setSaveNote('saving…');
    const timer = window.setTimeout(async () => {
      const res = await updateWorkspaceSettingsAction({
        id: template.id,
        detail: settings.detail,
        weight: settings.weight,
        valueSteps: settings.valueSteps,
        paletteSize: settings.paletteSize,
        ...(isNumbered ? { smallestArea: settings.smallestArea } : {}),
        gridSize: settings.gridSize,
        size: settings.size,
        difficulty,
        layers: JSON.stringify(settings.layers),
      }).catch(() => ({ ok: false, error: 'Could not save' }));
      setSaveNote(res.ok ? 'saved ✓' : res.error ?? 'not saved');
    }, SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [settings, difficulty, isOwner, isNumbered, template.id]);

  const update = (patch: Partial<Settings>) => {
    dirty.current = true;
    setSettings((s) => ({ ...s, ...patch }));
  };
  const toggleLayer = (id: WorkspaceLayer) => {
    dirty.current = true;
    setSettings((s) => {
      const layers = { ...s.layers, [id]: !s.layers[id] };
      // Turning the grid on with no cells picks a sensible default.
      return { ...s, layers, gridSize: id === 'grid' && layers.grid && s.gridSize === 0 ? 4 : s.gridSize };
    });
  };
  const applyDifficulty = (d: Difficulty) => {
    setDifficulty(d);
    update(isNumbered ? LEVELS[d] : settingsForDifficulty(d));
  };

  // Thread numbers for embroidery, pigment codes for paints, and a shop link for each color.
  const paints = useMemo(() => shoppingPalette(template.medium, result?.palette ?? []), [template.medium, result]);
  // Paint by number has a mix for each number instead, all made from a few tubes.
  const key = useMemo(() => {
    const mixes = mixKey((areas?.colors ?? []).map((color) => color.rgb));
    return { colors: (areas?.colors ?? []).map((color, i) => ({ ...color, name: mixes[i].text })), tubes: tubesToBuy(mixes) };
  }, [areas]);
  const palette: ShoppingColor[] = isNumbered ? key.colors : paints;
  // Embroidery leaves the background unstitched: that color is the fabric, not a thread to buy.
  const fabric = template.medium === 'embroidery' ? fabricColor(palette) : undefined;

  // Live line-art previews of this template for each preset card.
  const presetThumbs = useMemo(() => {
    if (!source || isNumbered) return {} as Partial<Record<Difficulty, string>>;
    const small = downscale(source.raster, THUMB_SIZE);
    return Object.fromEntries(PRESETS.map(({ id }) => {
      const preset = settingsForDifficulty(id);
      return [id, rasterToUrl(lineArt(small, { detail: preset.detail, weight: SKETCH_WEIGHT }))];
    })) as Partial<Record<Difficulty, string>>;
  }, [source, isNumbered]);

  const activePreset = settingsForDifficulty(difficulty);
  const isCustom = isNumbered ? paletteSize !== LEVELS[difficulty].paletteSize || smallestArea !== LEVELS[difficulty].smallestArea : settings.detail !== activePreset.detail
    || settings.valueSteps !== activePreset.valueSteps
    || (usesPaints && settings.paletteSize !== activePreset.paletteSize);
  const presetLabel = isNumbered ? AREA_LEVELS[difficulty] : PRESETS.find((p) => p.id === difficulty)?.label ?? difficulty;
  const isRealSize = printing === 'real';
  const plan = useMemo(
    () => buildProjectPlan({ medium: template.medium, palette, valueSteps: settings.valueSteps, difficulty, regions: areas ? areas.areas.length : result?.regions, size: settings.size, tubes: key.tubes.map((tube) => tube.name), onePage: isNumbered && !isRealSize }),
    [template.medium, palette, settings.valueSteps, difficulty, areas, result?.regions, settings.size, key.tubes, isNumbered, isRealSize],
  );

  const numbersThumb = useMemo(() => (areas ? closeUp(areas, 'outlines') || undefined : undefined), [areas]);
  const layerData = useMemo((): Layers | null => (source && result
    ? { color: source.url, ...result.urls, width: source.raster.width, height: source.raster.height }
    : null), [source, result]);

  // Keep flattened copies ready for the print pack: the whole page, and at real size the shading
  // and color on their own, since the lines and grid are drawn as shapes there.
  const { layers, gridSize, size } = settings;
  const printRequest = useMemo(
    () => ({ layerData, layers, gridSize, underlay: isRealSize && (layers.values || layers.color) }),
    [layerData, layers, gridSize, isRealSize],
  );
  useEffect(() => {
    const request = printRequest;
    if (!request.layerData) return;
    let live = true;
    Promise.all([
      composite(request.layerData, request.layers, request.gridSize, { paper: false }),
      request.underlay ? composite(request.layerData, { ...request.layers, lines: false, grid: false }, 0, { paper: false }) : '',
    ]).then(([page, underlay]) => { if (live) setFlattened({ request, page, underlay }); });
    return () => { live = false; };
  }, [printRequest]);
  const canPrint = !busy && (isNumbered ? Boolean(areas) : flattened?.request === printRequest);

  const underlayUrl = flattened?.underlay ?? '';
  const canMirror = TRANSFER_MEDIUMS.includes(template.medium);
  const tracedLines = useMemo(() => (isRealSize && layers.lines && result ? traceLines(result.lines) : []), [isRealSize, layers.lines, result]);
  // Paint by number always prints its outlines and numbers, whichever layers are on, so a print can't
  // come out blank or colored in. It's drawn as shapes on one page too, to keep small numbers sharp.
  const page = useMemo(() => (areas ? onePage(areas) : null), [areas]);
  const printsTiny = !isRealSize && page !== null && page.smallest < READABLE_POINTS;
  const printGrid = layers.grid ? gridSize : 0;
  const printNumbers = useMemo(
    () => (areas && !busy && isRealSize ? sheetLayout(areas, size).sheets.map((sheet) => sheetNumbers(areas, sheet, size)) : []),
    [areas, busy, isRealSize, size],
  );
  const numberedPrint = useMemo((): RealSize | undefined => (areas && page && !busy ? {
    picture: { width: areas.width, height: areas.height },
    size: isRealSize ? size : page.size,
    lines: areas.borders,
    underlayUrl: '',
    gridSize: printGrid,
    mirrored: false,
    hoop: false,
    numbers: isRealSize ? printNumbers : [page.numbers],
    onePage: !isRealSize,
  } : undefined), [areas, page, busy, isRealSize, size, printNumbers, printGrid]);
  const numberKey = useMemo((): NumberKey | undefined => (areas ? { ...key, areas: areas.areas.length, size, onePage: !isRealSize } : undefined), [areas, key, size, isRealSize]);
  const realSize = useMemo((): RealSize | undefined => (isRealSize && source ? {
    picture: { width: source.raster.width, height: source.raster.height },
    size,
    lines: tracedLines,
    underlayUrl,
    gridSize: printGrid,
    mirrored: canMirror && mirrored,
    hoop: template.medium === 'embroidery',
  } : undefined), [isRealSize, source, size, tracedLines, underlayUrl, printGrid, canMirror, mirrored, template.medium]);
  const pictureSize = areas ?? source?.raster;
  const sheetCount = pictureSize ? sheetLayout(pictureSize, size).sheets.length : 0;
  const realSizeHint = sheetCount ? `${size}″ · ${sheetCount} ${sheetCount === 1 ? 'sheet' : 'sheets'}` : 'true inches';

  const canDownload = isNumbered ? Boolean(areas) && !busy : Boolean(layerData);
  const downloadPng = async () => {
    const url = areas
      ? await drawNumbered(areas, {
        scale: PNG_SCALE,
        maxFont: ((NUMBER_POINTS.max / 72) * Math.max(areas.width, areas.height)) / size,
        numbers: layers.numbers,
        pictures: [...(layers.color && source ? [source.url] : []), ...(layers.values ? [numbered.paintedUrl] : [])],
        grid: printGrid,
      })
      : layerData && await composite(layerData, settings.layers, settings.gridSize, { paper: true });
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-template.png`;
    a.click();
  };

  const toggleVisibility = async () => {
    const next = !isPublic;
    setIsPublic(next);
    const res = await setVisibilityAction({ id: template.id, isPublic: next }).catch(() => ({ ok: false }));
    if (!res.ok) setIsPublic(!next);
  };

  const layerOrder = isNumbered ? NUMBERED_LAYERS : LAYER_ORDER;
  const thumbs: Partial<Record<WorkspaceLayer, string>> = {
    lines: result?.urls.lines,
    values: isNumbered ? numbered.paintedUrl || undefined : result?.urls.values,
    numbers: numbersThumb,
    color: source?.url,
  };
  // Washi tape holding the sheet is tinted with the template's own palette.
  // Single-tool mediums don't show a palette, so their tape keeps the studio colors.
  const tapeColors = [...(usesPaints ? palette.map((p) => p.hex) : []), ...TAPE_COLORS].slice(0, 4);
  const aspect = source ? `${source.raster.width} / ${source.raster.height}` : '4 / 3';
  const grid = settings.layers.grid && settings.gridSize > 0 ? settings.gridSize : 0;
  const timeLabel = formatMinutes(plan.totalMinutes);
  const sheetLabel = areas
    ? `${plural(areas.areas.length, 'numbered area')} in ${plural(areas.colors.length, 'color')}`
    : `${template.title}: ${layerOrder.filter((l) => settings.layers[l.id]).map((l) => l.label).join(', ') || 'no layers'} visible`;
  const levelsTitle = isNumbered ? 'How much detail' : 'Starting point';
  const levelPictures: Partial<Record<Difficulty, string>> = isNumbered
    ? { beginner: numbered.levels.beginner?.closeUp, intermediate: numbered.levels.intermediate?.closeUp, advanced: numbered.levels.advanced?.closeUp }
    : presetThumbs;
  const areaCount = (level: Difficulty) => {
    const drawnLevel = numbered.levels[level];
    if (drawnLevel) return plural(drawnLevel.areas, 'area');
    return numbered.failedLevels.includes(level) ? 'couldn’t count' : 'counting…';
  };
  const hasLittleToPaint = areas?.colors.some((color) => color.share >= MOSTLY_ONE_COLOR) ?? false;

  return (
    <div className={styles.root}>
      <div className={styles.screen}>
        <header className={styles.top}>
          <div className={styles.crumbs}>
            <Link href={isOwner ? '/projects' : '/gallery'}>{isOwner ? 'My projects' : 'Gallery'}</Link> / <b>{template.title}</b>{' '}
            <em>{mediumLabel} · {isAiPicture(template.concept_path) && 'AI-generated · '}{isCustom ? 'custom' : presetLabel.toLowerCase()}</em>
            {!isOwner && template.makerUsername && <span className={styles.maker}> by @{template.makerUsername}</span>}
          </div>
          <Tabs id="workspace" label="Workspace view" tabs={VIEWS} value={view} onChange={setView} />
        </header>

        <aside className={styles.left} aria-label="Layers and palette">
          <h2 className={styles.lbl}>Layers</h2>
          <div className={styles.layers}>
            {layerOrder.map((l) => (
              <LayerCard
                key={l.id}
                label={l.label}
                active={settings.layers[l.id]}
                onToggle={() => toggleLayer(l.id)}
                thumbnail={l.id === 'grid' ? <span className={styles.gridThumb} /> : thumbs[l.id] ?? <span className={styles.blankThumb} />}
              />
            ))}
          </div>
          {usesPaints && <h2 className={styles.lbl}>{colorWord}</h2>}
          {!usesPaints ? null : isNumbered ? <NumberedPaints title={template.title} colors={key.colors} tubes={key.tubes} /> : palette.length ? (
            <>
              <PaintTin colors={palette} label={`${palette.length - (fabric ? 1 : 0)} ${colorWord.toLowerCase()}${fabric ? ' + fabric' : ''} · matched`} />
              <ul className={styles.shares}>
                {palette.map((c) => (
                  <li key={c.hex + c.name}>
                    <span className={styles.dot} style={{ background: c.hex }} aria-hidden="true" />
                    {template.medium === 'embroidery' && c.code ? (
                      <span className={styles.shareName}>
                        <span>
                          {c === fabric ? <b>{c.code}</b> : <ShopLink url={c.shopUrl} label={`Find ${c.code} at Michaels`}><b>{c.code}</b></ShopLink>}
                          {c === fabric && <span className={styles.fabricTag}>fabric</span>}
                        </span>
                        <small className={styles.code}>{c.name.slice(c.code.length + 1)}</small>
                      </span>
                    ) : (
                      <span className={styles.shareName}>
                        <ShopLink url={c.shopUrl} label={`Find ${c.name} at Michaels`}>{c.name}</ShopLink>
                        {c.code && <small className={styles.code} title="Pigment code printed on the tube">{c.code}</small>}
                      </span>
                    )}
                    <i>{Math.round(c.share * 100)}%</i>
                    <CopyButton text={copyText(c)} label={`Copy ${c.code?.startsWith('DMC ') ? c.code : c.name}`} />
                  </li>
                ))}
              </ul>
              <CopyButton className={styles.copyList} text={shoppingListText(template.title, palette, fabric)} label="Copy shopping list">
                copy shopping list
              </CopyButton>
            </>
          ) : (
            <HandNote>{template.medium === 'embroidery' ? 'matching the threads…' : 'mixing the paints…'}</HandNote>
          )}
        </aside>

        <div className={styles.desk}>
          <TabPanel tabs="workspace" id="sheet" value={view} className={styles.panel}>
            <div className={styles.sheetWrap}>
              <Paper className={styles.sheet}>
                <Tape className={styles.tapeTL} angle={-36} size="sm" color={tapeColors[0]} />
                <Tape className={styles.tapeTR} angle={36} size="sm" color={tapeColors[1]} />
                <Tape className={styles.tapeBL} angle={36} size="sm" color={tapeColors[2]} />
                <Tape className={styles.tapeBR} angle={-36} size="sm" color={tapeColors[3]} />
                <div className={styles.stack} style={{ aspectRatio: aspect }} role="img" aria-label={sheetLabel}>
                  {/* eslint-disable @next/next/no-img-element */}
                  {source && settings.layers.color && <img src={source.url} alt="" className={styles.layerImg} />}
                  {result && settings.layers.values && <img src={result.urls.values} alt="" className={`${styles.layerImg} ${styles.multiply}`} style={{ opacity: settings.layers.color ? 0.6 : 1 }} />}
                  {result && settings.layers.lines && <img src={result.urls.lines} alt="" className={`${styles.layerImg} ${styles.multiply}`} />}
                  {areas && settings.layers.values && <img src={numbered.paintedUrl} alt="" className={styles.layerImg} />}
                  {/* eslint-enable @next/next/no-img-element */}
                  {areas && settings.layers.numbers && <NumberedSheet picture={areas} overPicture={settings.layers.values || settings.layers.color} />}
                  {grid > 0 && <div className={styles.gridOverlay} data-testid="grid-overlay" style={{ backgroundSize: `${100 / grid}% ${100 / grid}%` }} />}
                  {!source && !loadError && <HandNote className={styles.loading}>laying out the paper…</HandNote>}
                </div>
                {loadError && <div className={styles.loadError}><Alert tone="danger">{loadError}</Alert></div>}
              </Paper>
              {busy && <HandNote className={styles.busy}>redrawing…</HandNote>}
              {hasLittleToPaint && <p className={styles.sheetNote}>Most of this picture is one color, so there isn’t much to paint. A picture with a filled-in background works better.</p>}
            </div>
          </TabPanel>
          <TabPanel tabs="workspace" id="plan" value={view} className={styles.panel}>
            <PlanSheet plan={plan} title={template.title} onPrint={() => window.print()} canPrint={canPrint} />
          </TabPanel>
        </div>

        <aside className={styles.right} aria-label="Settings and export">
          <div className={styles.clip} aria-hidden="true" />
          <Paper className={styles.clipboard} tooth>
            <h2 className={styles.lbl}>{levelsTitle}</h2>
            <OptionGroup
              label={levelsTitle}
              kind="toggle"
              layout="compact"
              value={isCustom ? null : difficulty}
              onChange={(id) => applyDifficulty(id as Difficulty)}
              options={PRESETS.map((p) => ({
                id: p.id,
                title: isNumbered ? AREA_LEVELS[p.id] : p.label,
                description: isNumbered ? areaCount(p.id) : p.hint,
                image: (
                  <span className={styles.picture} data-testid="preset-picture">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {levelPictures[p.id] ? <img src={levelPictures[p.id]} alt="" /> : null}
                  </span>
                ),
              }))}
            />

            {/* studio-allow: a disclosure used once */}
            <button
              type="button"
              className={styles.fineToggle}
              aria-expanded={fineTune}
              aria-controls="ws-fine-tune"
              onClick={() => setFineTune((open) => !open)}
            >
              <span>Fine-tune <small className={styles.fineHint}>{isNumbered ? 'colors, smallest area' : `detail, shading${usesPaints ? `, ${colorWord.toLowerCase()}` : ''}`}, grid</small></span>
              <span aria-hidden="true">{fineTune ? '▴' : '▾'}</span>
            </button>
            {fineTune && (
              <div id="ws-fine-tune" className={styles.fine}>
                {isNumbered ? (
                  <>
                    <Stepper label="Colors" options={COLOR_OPTIONS} value={settings.paletteSize} format={(v) => `up to ${v}`} onChange={(v) => update({ paletteSize: v })} />
                    <Stepper label="Smallest area" options={SMALLEST_AREAS.map((area) => area.value)} value={settings.smallestArea} format={(v) => SMALLEST_AREAS.find((area) => area.value === v)?.label ?? `${v}″`} onChange={(v) => update({ smallestArea: v })} />
                  </>
                ) : (
                  <>
                    <SnapSlider id="ws-detail" label="Line detail" stops={DETAIL_STOPS} value={settings.detail} onChange={(v) => update({ detail: v })} />
                    <Stepper label="Shading" options={VALUE_OPTIONS} value={settings.valueSteps} format={(v) => `${v} tones`} onChange={(v) => update({ valueSteps: v })} />
                    {usesPaints && <Stepper label={colorWord} options={PALETTE_OPTIONS} value={settings.paletteSize} format={(v) => `up to ${v}`} onChange={(v) => update({ paletteSize: v })} />}
                  </>
                )}
                <Stepper label="Grid" options={GRID_OPTIONS} value={settings.gridSize} format={(v) => (v ? `${v}×${v}` : 'Off')} onChange={(v) => update({ gridSize: v, layers: { ...settings.layers, grid: v > 0 } })} />
              </div>
            )}
            <Stepper label="Size" options={SIZES[template.medium].options} value={settings.size} format={(v) => formatSize(template.medium, v)} onChange={(v) => update({ size: v })} />
            <p className={styles.time}>About <b>{timeLabel}</b> of {isNumbered ? 'painting' : `${mediumLabel.toLowerCase()} work`}</p>
            {saveNote && isOwner && <HandNote className={styles.saved}><span role="status">{saveNote}</span></HandNote>}
            {!isOwner && <HandNote className={styles.saved}>tweak away · changes stay with you</HandNote>}
            <div className={styles.printSection}>
              <h2 className={styles.lbl}>Printing</h2>
              <OptionGroup
                label="Printing"
                kind="radio"
                layout="compact"
                className={styles.printing}
                value={printing}
                onChange={(id) => setPrinting(id as 'page' | 'real')}
                options={[
                  { id: 'page', title: 'One page', description: 'fits your paper' },
                  { id: 'real', title: 'Real size', description: realSizeHint },
                ]}
              />
              {isRealSize && canMirror && (
                <p className={styles.mirror}><Chip active={mirrored} onClick={() => setMirrored((on) => !on)}>Mirror for transfer</Chip></p>
              )}
              {isRealSize && <p className={styles.printNote}>When you print, choose 100% or “Actual size” and keep the default margins.</p>}
              {printsTiny && <p className={styles.printNote}>The numbers will be very small on one page. Real size is easier to paint from.</p>}
            </div>
            <div className={styles.exports}>
              <Button onClick={downloadPng} disabled={!canDownload}>Download PNG</Button>
              <Button variant="paper" onClick={() => window.print()} disabled={!canPrint}>Print pack</Button>
            </div>
            {isOwner && isGuest && (
              <form action={signOutAction} className={styles.owner} data-testid="guest-note">
                <input type="hidden" name="next" value="/signup" />
                <p className={styles.guestNote}>
                  Guest templates stay private. To publish,{' '}
                  <TextButton type="submit" tone="inherit">create your own account</TextButton>. This template won&apos;t move to it, so download it first.
                </p>
              </form>
            )}
            {isOwner && (
              <div className={styles.owner} data-testid="owner-controls">
                {deleteState.error && <Alert tone="danger" className={styles.deleteError}>{deleteState.error}</Alert>}
                {!isGuest && (
                  <Button variant="mint" size="sm" aria-pressed={isPublic} onClick={toggleVisibility}>
                    {isPublic ? 'Public · make private' : 'Private · make public'}
                  </Button>
                )}
                <form
                  action={deleteAction}
                  onSubmit={(e) => { if (!window.confirm('Delete this template? This cannot be undone.')) e.preventDefault(); }}
                >
                  <input type="hidden" name="id" value={template.id} />
                  <Button type="submit" variant="danger" size="sm">Delete</Button>
                </form>
              </div>
            )}
          </Paper>
        </aside>
      </div>

      <PrintPack
        title={template.title}
        mediumLabel={mediumLabel}
        imageUrl={isNumbered ? numbered.paintedUrl : flattened?.page ?? ''}
        palette={palette}
        fabric={fabric}
        valueSteps={settings.valueSteps}
        plan={plan}
        realSize={isNumbered ? numberedPrint : realSize}
        numberKey={numberKey}
        notReady={isNumbered && !numberedPrint ? loadError ?? 'The numbers are still being drawn. Wait a moment, then print again.' : undefined}
      />
    </div>
  );
}

function PlanSheet({ plan, title, onPrint, canPrint }: { plan: ReturnType<typeof buildProjectPlan>; title: string; onPrint: () => void; canPrint: boolean }) {
  return (
    <Paper className={styles.planSheet} tape as="section">
      <div className={styles.planHead}>
        <h2 className={styles.planTitle}>Project plan</h2>
        <div className={styles.planActions}>
          <CopyButton className={styles.planCopy} text={planAsText(title, plan)} label="Copy plan as text">Copy plan</CopyButton>
          <Button variant="paper" size="sm" onClick={onPrint} disabled={!canPrint}>Print pack</Button>
        </div>
      </div>
      <h3 className={styles.lbl}>Materials</h3>
      <ul className={styles.materials}>
        {plan.materials.map((m) => (
          // studio-allow: a checklist used once
          <li key={m}><label><input type="checkbox" /> {m}</label></li>
        ))}
      </ul>
      <h3 className={styles.lbl}>Steps</h3>
      <ol className={styles.steps}>
        {plan.steps.map((s) => (
          <li key={s.title}><b>{s.title}</b> <i>{formatMinutes(s.minutes)}</i><p>{s.detail}</p></li>
        ))}
      </ol>
    </Paper>
  );
}
