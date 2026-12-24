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
import { copyText, shoppingListText, shoppingPalette } from '@/lib/shopping';
import type { TemplateCard } from '@/lib/db/queries';
import type { WorkspaceLayer } from '@/lib/db/types';
import type { ActionState } from '@/lib/validation';
import { deleteTemplateAction, setVisibilityAction, updateWorkspaceSettingsAction } from '@/app/actions/templates';
import { PrintPack, type RealSize } from './PrintPack';
import { processAll, type ProcessParams, type ProcessResult, type WorkerRequest, type WorkerResponse } from './processing';
import styles from './Workspace.module.css';
import { signOutAction } from '@/app/actions/auth';

const SAVE_DELAY = 800;
const PROCESS_DELAY = 120;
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
const DEFAULT_LAYERS: Record<WorkspaceLayer, boolean> = { lines: true, values: false, numbers: false, grid: false, color: false };

export interface Settings extends ProcessParams {
  gridSize: number;
  size: number;
  layers: Record<WorkspaceLayer, boolean>;
}

export function initialSettings(template: Pick<TemplateCard, 'settings' | 'difficulty'> & Partial<Pick<TemplateCard, 'medium'>>): Settings {
  const saved = template.settings ?? {};
  const preset = settingsForDifficulty(template.difficulty);
  return {
    detail: saved.detail ?? preset.detail,
    // Sketch lines are always fine, whatever an older saved template says.
    weight: SKETCH_WEIGHT,
    valueSteps: saved.valueSteps ?? preset.valueSteps,
    paletteSize: saved.paletteSize ?? preset.paletteSize,
    gridSize: saved.gridSize ?? 0,
    size: saved.size ?? SIZES[template.medium ?? 'acrylic'].reference,
    layers: legacyLayers({ ...DEFAULT_LAYERS, ...(saved.layers ?? {}) }),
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

function useProcessor() {
  const workerRef = useRef<Worker | null>(null);
  const seq = useRef(0);
  const pending = useRef(new Map<number, (r: WorkerResponse) => void>());

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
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
  }, []);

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
  const loadError = template.conceptUrl ? imageError : 'This template has no concept image.';
  const [result, setResult] = useState<(ProcessResult & { urls: Omit<Layers, 'color' | 'width' | 'height'> }) | null>(null);
  // Which settings the shown result was drawn with; the sheet is busy until it matches the current ones.
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(template.is_public);
  const [view, setView] = useState('sheet');
  const [fineTune, setFineTune] = useState(false);
  const [printing, setPrinting] = useState<'page' | 'real'>('page');
  const [mirrored, setMirrored] = useState(false);
  // The flattened pictures for the print pack, and which request they were drawn for.
  const [flattened, setFlattened] = useState<{ request: object; page: string; underlay: string } | null>(null);
  const process = useProcessor();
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
    loadRaster(template.conceptUrl).then(
      (s) => live && setSource(s),
      (e: Error) => live && setImageError(e.message),
    );
    return () => { live = false; };
  }, [template.conceptUrl]);

  const { detail, weight, valueSteps, paletteSize } = settings;
  const paramsKey = `${detail}|${weight}|${valueSteps}|${paletteSize}`;
  const busy = Boolean(source) && drawnKey !== paramsKey;
  useEffect(() => {
    if (!source) return;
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
  }, [source, detail, weight, valueSteps, paletteSize, paramsKey, process]);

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
        gridSize: settings.gridSize,
        size: settings.size,
        difficulty,
        layers: JSON.stringify(settings.layers),
      }).catch(() => ({ ok: false, error: 'Could not save' }));
      setSaveNote(res.ok ? 'saved ✓' : res.error ?? 'not saved');
    }, SAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [settings, difficulty, isOwner, template.id]);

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
    update(settingsForDifficulty(d));
  };

  // Thread numbers for embroidery, pigment codes for paints, and a shop link for each color.
  const palette = useMemo(() => shoppingPalette(template.medium, result?.palette ?? []), [template.medium, result]);
  // Embroidery leaves the background unstitched: that color is the fabric, not a thread to buy.
  const fabric = template.medium === 'embroidery' ? fabricColor(palette) : undefined;

  // Live line-art previews of this template for each preset card.
  const presetThumbs = useMemo(() => {
    if (!source) return {} as Partial<Record<Difficulty, string>>;
    const small = downscale(source.raster, THUMB_SIZE);
    return Object.fromEntries(PRESETS.map(({ id }) => {
      const preset = settingsForDifficulty(id);
      return [id, rasterToUrl(lineArt(small, { detail: preset.detail, weight: SKETCH_WEIGHT }))];
    })) as Partial<Record<Difficulty, string>>;
  }, [source]);

  const activePreset = settingsForDifficulty(difficulty);
  const isCustom = settings.detail !== activePreset.detail
    || settings.valueSteps !== activePreset.valueSteps
    || (usesPaints && settings.paletteSize !== activePreset.paletteSize);
  const presetLabel = PRESETS.find((p) => p.id === difficulty)?.label ?? difficulty;
  const plan = useMemo(
    () => buildProjectPlan({ medium: template.medium, palette, valueSteps: settings.valueSteps, difficulty, regions: result?.regions, size: settings.size }),
    [template.medium, palette, settings.valueSteps, difficulty, result?.regions, settings.size],
  );

  const layerData = useMemo((): Layers | null => (source && result
    ? { color: source.url, ...result.urls, width: source.raster.width, height: source.raster.height }
    : null), [source, result]);

  // Keep flattened copies ready for the print pack: the whole page, and at real size the shading
  // and color on their own, since the lines and grid are drawn as shapes there.
  const { layers, gridSize, size } = settings;
  const isRealSize = printing === 'real';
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
  const canPrint = !busy && flattened?.request === printRequest;

  const underlayUrl = flattened?.underlay ?? '';
  const canMirror = TRANSFER_MEDIUMS.includes(template.medium);
  const tracedLines = useMemo(() => (isRealSize && layers.lines && result ? traceLines(result.lines) : []), [isRealSize, layers.lines, result]);
  const realSize = useMemo((): RealSize | undefined => (isRealSize && source ? {
    picture: { width: source.raster.width, height: source.raster.height },
    size,
    lines: tracedLines,
    underlayUrl,
    gridSize: layers.grid ? gridSize : 0,
    mirrored: canMirror && mirrored,
    hoop: template.medium === 'embroidery',
  } : undefined), [isRealSize, source, size, tracedLines, underlayUrl, layers.grid, gridSize, canMirror, mirrored, template.medium]);
  const sheetCount = source ? sheetLayout(source.raster, size).sheets.length : 0;
  const realSizeHint = sheetCount ? `${size}″ · ${sheetCount} ${sheetCount === 1 ? 'sheet' : 'sheets'}` : 'true inches';

  const downloadPng = async () => {
    if (!layerData) return;
    const url = await composite(layerData, settings.layers, settings.gridSize, { paper: true });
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

  const thumbs: Partial<Record<WorkspaceLayer, string>> = {
    lines: result?.urls.lines,
    values: result?.urls.values,
    numbers: result?.urls.numbers,
    color: source?.url,
  };
  // Washi tape holding the sheet is tinted with the template's own palette.
  // Single-tool mediums don't show a palette, so their tape keeps the studio colors.
  const tapeColors = [...(usesPaints ? palette.map((p) => p.hex) : []), ...TAPE_COLORS].slice(0, 4);
  const aspect = source ? `${source.raster.width} / ${source.raster.height}` : '4 / 3';
  const grid = settings.layers.grid && settings.gridSize > 0 ? settings.gridSize : 0;
  const timeLabel = formatMinutes(plan.totalMinutes);

  return (
    <div className={styles.root}>
      <div className={styles.screen}>
        <header className={styles.top}>
          <div className={styles.crumbs}>
            <Link href={isOwner ? '/projects' : '/gallery'}>{isOwner ? 'My projects' : 'Gallery'}</Link> / <b>{template.title}</b>{' '}
            <em>{mediumLabel} · {isCustom ? 'custom' : presetLabel.toLowerCase()}</em>
            {!isOwner && template.makerUsername && <span className={styles.maker}> by @{template.makerUsername}</span>}
          </div>
          <Tabs id="workspace" label="Workspace view" tabs={VIEWS} value={view} onChange={setView} />
        </header>

        <aside className={styles.left} aria-label="Layers and palette">
          <h2 className={styles.lbl}>Layers</h2>
          <div className={styles.layers}>
            {LAYER_ORDER.map((l) => (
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
          {!usesPaints ? null : palette.length ? (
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
                <div className={styles.stack} style={{ aspectRatio: aspect }} role="img" aria-label={`${template.title}: ${LAYER_ORDER.filter((l) => settings.layers[l.id]).map((l) => l.label).join(', ') || 'no layers'} visible`}>
                  {/* eslint-disable @next/next/no-img-element */}
                  {source && settings.layers.color && <img src={source.url} alt="" className={styles.layerImg} />}
                  {result && settings.layers.values && <img src={result.urls.values} alt="" className={`${styles.layerImg} ${styles.multiply}`} style={{ opacity: settings.layers.color ? 0.6 : 1 }} />}
                  {result && settings.layers.lines && <img src={result.urls.lines} alt="" className={`${styles.layerImg} ${styles.multiply}`} />}
                  {/* eslint-enable @next/next/no-img-element */}
                  {grid > 0 && <div className={styles.gridOverlay} data-testid="grid-overlay" style={{ backgroundSize: `${100 / grid}% ${100 / grid}%` }} />}
                  {!source && !loadError && <HandNote className={styles.loading}>laying out the paper…</HandNote>}
                </div>
                {loadError && <div className={styles.loadError}><Alert tone="danger">{loadError}</Alert></div>}
              </Paper>
              {busy && <HandNote className={styles.busy}>redrawing…</HandNote>}
            </div>
          </TabPanel>
          <TabPanel tabs="workspace" id="plan" value={view} className={styles.panel}>
            <PlanSheet plan={plan} title={template.title} onPrint={() => window.print()} canPrint={canPrint} />
          </TabPanel>
        </div>

        <aside className={styles.right} aria-label="Settings and export">
          <div className={styles.clip} aria-hidden="true" />
          <Paper className={styles.clipboard} tooth>
            <h2 className={styles.lbl}>Starting point</h2>
            <OptionGroup
              label="Starting point"
              kind="toggle"
              layout="compact"
              value={isCustom ? null : difficulty}
              onChange={(id) => applyDifficulty(id as Difficulty)}
              options={PRESETS.map((p) => ({
                id: p.id,
                title: p.label,
                description: p.hint,
                image: (
                  <span className={styles.picture} data-testid="preset-picture">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {presetThumbs[p.id] ? <img src={presetThumbs[p.id]} alt="" /> : null}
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
              <span>Fine-tune <small className={styles.fineHint}>detail, shading{usesPaints ? `, ${colorWord.toLowerCase()}` : ''}, grid</small></span>
              <span aria-hidden="true">{fineTune ? '▴' : '▾'}</span>
            </button>
            {fineTune && (
              <div id="ws-fine-tune" className={styles.fine}>
                <SnapSlider id="ws-detail" label="Line detail" stops={DETAIL_STOPS} value={settings.detail} onChange={(v) => update({ detail: v })} />
                <Stepper label="Shading" options={VALUE_OPTIONS} value={settings.valueSteps} format={(v) => `${v} tones`} onChange={(v) => update({ valueSteps: v })} />
                {usesPaints && <Stepper label={colorWord} options={PALETTE_OPTIONS} value={settings.paletteSize} format={(v) => `up to ${v}`} onChange={(v) => update({ paletteSize: v })} />}
                <Stepper label="Grid" options={GRID_OPTIONS} value={settings.gridSize} format={(v) => (v ? `${v}×${v}` : 'Off')} onChange={(v) => update({ gridSize: v, layers: { ...settings.layers, grid: v > 0 } })} />
              </div>
            )}
            <Stepper label="Size" options={SIZES[template.medium].options} value={settings.size} format={(v) => formatSize(template.medium, v)} onChange={(v) => update({ size: v })} />
            <p className={styles.time}>About <b>{timeLabel}</b> of {mediumLabel.toLowerCase()} work</p>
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
            </div>
            <div className={styles.exports}>
              <Button onClick={downloadPng} disabled={!layerData}>Download PNG</Button>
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
        imageUrl={flattened?.page ?? ''}
        palette={palette}
        fabric={fabric}
        valueSteps={settings.valueSteps}
        plan={plan}
        realSize={realSize}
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
