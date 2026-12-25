import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { NumberedPicture } from '@/lib/paintByNumber';
import { createRaster } from '@/lib/processing';
import { drawNumbered } from '../numberedArt';

const picture: NumberedPicture = {
  width: 1024, height: 512, ids: new Int32Array(0),
  areas: [{ number: 1, pixels: 1, x: 100, y: 100, room: 50 }, { number: 12, pixels: 1, x: 700, y: 200, room: 6 }],
  colors: [], borders: [{ d: 'M0 0L9 9', left: 0, top: 0, right: 9, bottom: 9 }], painted: createRaster(1, 1),
};

describe('drawNumbered', () => {
  const ctx = {
    scale: vi.fn(), fillRect: vi.fn(), drawImage: vi.fn(), stroke: vi.fn(), fillText: vi.fn(), strokeText: vi.fn(),
    beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), globalAlpha: 1, font: '',
  };
  let canvas: HTMLCanvasElement;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('Path2D', class { constructor(public d: string) {} });
    vi.stubGlobal('Image', class { src = ''; decode = async () => undefined; });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) { canvas = this; return ctx as never; });
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,x');
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('draws the outlines and numbers at three times the size', async () => {
    const fonts: string[] = [];
    ctx.fillText.mockImplementation(() => fonts.push(ctx.font));
    const url = await drawNumbered(picture, { scale: 3, maxFont: 8, numbers: true, pictures: [], grid: 0 });
    expect(url).toBe('data:image/png;base64,x');
    expect([canvas.width, canvas.height]).toEqual([3072, 1536]);
    expect(ctx.scale).toHaveBeenCalledWith(3, 3);
    expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual(['1', '12']);
    expect(fonts[0]).toMatch(/ 8px /);
    expect(ctx.stroke).toHaveBeenCalledTimes(1);
  });

  it('draws only the layers it is given', async () => {
    await drawNumbered(picture, { scale: 1, maxFont: 8, numbers: false, pictures: ['original.png', 'painted.png'], grid: 4 });
    expect(ctx.drawImage.mock.calls.map(([image]) => image.src)).toEqual(['original.png', 'painted.png']);
    expect(ctx.fillText).not.toHaveBeenCalled();
    expect(ctx.moveTo).toHaveBeenCalledTimes(6); // the grid's lines
  });
});
