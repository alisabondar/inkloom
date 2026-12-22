'use client';

import { useEffect, useMemo, useState } from 'react';
import { Chip, Paper, SnapSlider, Stepper, Tape, TAPE_COLORS, type SnapStop } from '@/components/studio';
import { lineArt, SKETCH_WEIGHT, valueStudy, type RasterImage } from '@/lib/processing';
import { loadRaster, rasterToUrl } from '@/lib/processing/canvas';
import styles from './studio-page.module.css';

// Resized by Next, because the original is 1.5 MB.
const PICTURE = `/_next/image?url=${encodeURIComponent('/landscape-painting.png')}&w=640&q=75`;
const STOPS: SnapStop[] = [
  { value: 0.15, label: 'Very few' },
  { value: 0.3, label: 'Few' },
  { value: 0.55, label: 'Some' },
  { value: 0.8, label: 'Many' },
  { value: 0.95, label: 'All' },
];
const LAYERS = [
  { id: 'lines', label: 'Line art' },
  { id: 'values', label: 'Values' },
  { id: 'grid', label: 'Grid' },
  { id: 'color', label: 'Color' },
] as const;

/** A small working template: the same controls and image processing as the workspace. */
export function SampleTemplate() {
  const [source, setSource] = useState<{ raster: RasterImage; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [on, setOn] = useState({ lines: true, values: false, grid: true, color: true });
  const [detail, setDetail] = useState(0.55);
  const [grid, setGrid] = useState(4);

  useEffect(() => {
    let cancelled = false;
    loadRaster(PICTURE).then(
      (loaded) => { if (!cancelled) setSource(loaded); },
      () => { if (!cancelled) setFailed(true); },
    );
    return () => { cancelled = true; };
  }, []);

  const lines = useMemo(() => source && rasterToUrl(lineArt(source.raster, { detail, weight: SKETCH_WEIGHT })), [source, detail]);
  const values = useMemo(() => source && rasterToUrl(valueStudy(source.raster, 5)), [source]);
  const visible = LAYERS.filter((layer) => on[layer.id]).map((layer) => layer.label.toLowerCase()).join(', ');

  return (
    <Paper className={styles.bench}>
      <Tape size="sm" color={TAPE_COLORS[0]} angle={-36} className={styles.benchTapeLeft} />
      <Tape size="sm" color={TAPE_COLORS[1]} angle={36} className={styles.benchTapeRight} />
      <div className={styles.stack} role="img" aria-label={`Sample landscape template showing ${visible || 'no layers'}`} data-ready={Boolean(lines && values)}>
        {/* eslint-disable @next/next/no-img-element -- drawn in the browser */}
        {source && on.color && <img src={source.url} alt="" />}
        {values && on.values && <img src={values} alt="" className={styles.multiply} style={{ opacity: on.color ? 0.6 : 1 }} />}
        {lines && on.lines && <img src={lines} alt="" className={styles.multiply} />}
        {/* eslint-enable @next/next/no-img-element */}
        {on.grid && grid > 0 && <div className={styles.grid} style={{ backgroundSize: `${100 / grid}% ${100 / grid}%` }} />}
      </div>
      {failed && <p className={styles.note}>The sample picture couldn’t be loaded.</p>}
      <div className={styles.benchControls}>
        <div className={styles.row}>
          {LAYERS.map(({ id, label }) => (
            <Chip key={id} active={on[id]} onClick={() => setOn((now) => ({ ...now, [id]: !now[id] }))}>{label}</Chip>
          ))}
        </div>
        <SnapSlider label="Line detail" stops={STOPS} value={detail} onChange={setDetail} />
        <Stepper label="Grid" options={[0, 2, 3, 4, 5, 6, 8]} value={grid} onChange={setGrid} format={(n) => (n ? `${n}×${n}` : 'Off')} />
      </div>
    </Paper>
  );
}
