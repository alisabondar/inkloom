// Browser-only: these need a real canvas, so they aren't exported from ./index.
import type { RasterImage } from './raster';

const MAX_SIDE = 1024;

export function rasterToCanvas(img: RasterImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx?.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  return canvas;
}

export const rasterToUrl = (img: RasterImage) => rasterToCanvas(img).toDataURL('image/png');

/** Draws the lines between `cells` by `cells` squares, see-through so the drawing shows under them. */
export function drawGrid(ctx: CanvasRenderingContext2D, { width, height, cells, color }: { width: number; height: number; cells: number; color: string }) {
  const opacity = ctx.globalAlpha;
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, width / 600);
  ctx.beginPath();
  for (let i = 1; i < cells; i++) {
    const x = (width * i) / cells;
    const y = (height * i) / cells;
    ctx.moveTo(x, 0); ctx.lineTo(x, height);
    ctx.moveTo(0, y); ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.globalAlpha = opacity;
}

/**
 * Draws an image to a canvas, no larger than 1024px on its longest side, and reads its pixels.
 * `enlarge` also scales smaller pictures up to that size, and puts them on white so that
 * see-through parts aren't read as black.
 */
export function loadRaster(src: string, { enlarge = false } = {}): Promise<{ raster: RasterImage; url: string }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      const toFit = MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight);
      const scale = enlarge ? toFit : Math.min(1, toFit);
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas unavailable'));
      if (enlarge) {
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(image, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);
      resolve({ raster: { width, height, data }, url: canvas.toDataURL('image/png') });
    };
    image.onerror = () => reject(new Error('Could not load the concept image'));
    image.src = src;
  });
}
