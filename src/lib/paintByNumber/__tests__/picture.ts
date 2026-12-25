import path from 'node:path';
import sharp from 'sharp';
import { createRaster, type RasterImage } from '@/lib/processing';

/** Splitting a full-size picture takes up to a second, and longer on a busy computer. */
export const PICTURE_TIMEOUT = 20_000;

export const PICTURES = ['lemons', 'lighthouse', 'landscape'] as const;

/** A saved test picture, 1024 pixels on its longest side. */
export async function readPicture(name: (typeof PICTURES)[number]): Promise<RasterImage> {
  const file = path.join(process.cwd(), 'src/lib/paintByNumber/__tests__/pictures', `${name}.jpg`);
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
}

type Rgb = [number, number, number];

/** A made-up picture, colored pixel by pixel. */
export function drawPicture(width: number, height: number, colorAt: (x: number, y: number) => Rgb): RasterImage {
  const picture = createRaster(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) picture.data.set([...colorAt(x, y), 255], (y * width + x) * 4);
  }
  return picture;
}
