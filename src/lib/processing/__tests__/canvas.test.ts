import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawGrid, loadRaster } from '../canvas';

it('draws the lines between cells in the color it is given, then restores the opacity', () => {
  let opacityWhenStroked = 0;
  const ctx = {
    globalAlpha: 1,
    strokeStyle: '',
    lineWidth: 0,
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(() => { opacityWhenStroked = ctx.globalAlpha; }),
  };
  drawGrid(ctx as unknown as CanvasRenderingContext2D, { width: 900, height: 600, cells: 3, color: '#106f68' });
  expect(ctx.strokeStyle).toBe('#106f68');
  expect(ctx.moveTo.mock.calls).toEqual([[300, 0], [0, 200], [600, 0], [0, 400]]);
  expect(ctx.lineTo.mock.calls).toEqual([[300, 600], [900, 200], [600, 600], [900, 400]]);
  expect(opacityWhenStroked).toBe(0.55);
  expect(ctx.globalAlpha).toBe(1);
});

describe('loadRaster', () => {
  const size = { naturalWidth: 512, naturalHeight: 256 };
  const calls: string[] = [];
  const ctx = {
    fillStyle: '', imageSmoothingQuality: 'low',
    fillRect: (...box: number[]) => { calls.push(`fill ${ctx.fillStyle} ${box}`); },
    drawImage: (_: unknown, ...box: number[]) => { calls.push(`draw ${box}`); },
    getImageData: (x: number, y: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
  };
  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal('Image', class { onload?: () => void; naturalWidth = size.naturalWidth; naturalHeight = size.naturalHeight; set src(_: string) { queueMicrotask(() => this.onload?.()); } });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:');
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('leaves a small picture as it is', async () => {
    const { raster } = await loadRaster('small.png');
    expect([raster.width, raster.height]).toEqual([512, 256]);
    expect(calls).toEqual(['draw 0,0,512,256']);
  });

  it('can enlarge it instead, on white, so see-through parts are not read as black', async () => {
    const { raster } = await loadRaster('small.png', { enlarge: true });
    expect([raster.width, raster.height]).toEqual([1024, 512]);
    expect(calls).toEqual(['fill white 0,0,1024,512', 'draw 0,0,1024,512']);
  });
});
