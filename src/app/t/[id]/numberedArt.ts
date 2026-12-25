// Browser only: draws a paint-by-number picture on a canvas, for the PNG and the small previews.
import { studioToken } from '@/components/studio/tokens';
import type { NumberedPicture } from '@/lib/paintByNumber';
import { placeNumbers } from '@/lib/paintByNumber/numbers';
import { drawGrid, rasterToCanvas } from '@/lib/processing/canvas';

/** From the middle of a digit down to its baseline, for a font size of 1. */
export const BASELINE = 0.36;
/** The outline's width in picture pixels. */
export const OUTLINE = 1;

const PREVIEW_SIDE = 220;
/** How much of the picture's width a preview shows. The whole picture would be too small to compare. */
const PREVIEW_SHARE = 0.4;

function drawOutlines(ctx: CanvasRenderingContext2D, picture: NumberedPicture, width: number) {
  ctx.strokeStyle = studioToken('ink-soft');
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(picture.borders.map((border) => border.d).join('')));
}

function drawNumbers(ctx: CanvasRenderingContext2D, picture: NumberedPicture, maxFont: number, overPicture: boolean) {
  const family = studioToken('font-body') || 'sans-serif';
  ctx.fillStyle = studioToken('ink');
  ctx.strokeStyle = studioToken('paper');
  ctx.textAlign = 'center';
  for (const { number, x, y, fontSize } of placeNumbers(picture, maxFont)) {
    ctx.font = `600 ${fontSize}px ${family}`;
    if (overPicture) {
      ctx.lineWidth = fontSize / 4;
      ctx.strokeText(String(number), x, y + fontSize * BASELINE);
    }
    ctx.fillText(String(number), x, y + fontSize * BASELINE);
  }
}

/** Everything that's switched on, `scale` times the picture's size, as an image address. */
export async function drawNumbered(picture: NumberedPicture, options: {
  scale: number;
  /** In picture pixels. */
  maxFont: number;
  numbers: boolean;
  /** Pictures to put under the numbers, the lowest first. */
  pictures: string[];
  /** 0 when the grid is off. */
  grid: number;
}): Promise<string> {
  const { scale, maxFont, numbers, pictures, grid } = options;
  const { width, height } = picture;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(scale, scale);
  ctx.fillStyle = studioToken('paper');
  ctx.fillRect(0, 0, width, height);
  for (const src of pictures) {
    const image = new Image();
    image.src = src;
    await image.decode();
    ctx.drawImage(image, 0, 0, width, height);
  }
  if (numbers) {
    drawOutlines(ctx, picture, OUTLINE);
    drawNumbers(ctx, picture, maxFont, pictures.length > 0);
  }
  if (grid) drawGrid(ctx, { width, height, cells: grid, color: studioToken('teal') });
  return canvas.toDataURL('image/png');
}

/** The middle of the picture up close, so you can see how fine the areas are. */
export function closeUp(picture: NumberedPicture, look: 'painted' | 'outlines'): string {
  const canvas = document.createElement('canvas');
  canvas.width = PREVIEW_SIDE;
  canvas.height = Math.round(PREVIEW_SIDE * 0.75);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const scale = Math.max(PREVIEW_SIDE / (picture.width * PREVIEW_SHARE), canvas.height / picture.height);
  ctx.fillStyle = studioToken('paper');
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate((canvas.width - picture.width * scale) / 2, (canvas.height - picture.height * scale) / 2);
  ctx.scale(scale, scale);
  if (look === 'painted') ctx.drawImage(rasterToCanvas(picture.painted), 0, 0);
  drawOutlines(ctx, picture, (look === 'painted' ? 1 : 2) / scale);
  return canvas.toDataURL('image/png');
}
