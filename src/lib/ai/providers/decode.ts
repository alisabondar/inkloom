import type { GeneratedImage } from './types';

const MIN_IMAGE_BYTES = 1000;

export function decodeBase64Image(value: string): GeneratedImage {
  const match = value.match(/^data:(image\/[\w+.-]+);base64,(.*)$/);
  const contentType = match?.[1] ?? 'image/png';
  const bytes = Uint8Array.from(Buffer.from(match?.[2] ?? value, 'base64'));
  if (bytes.byteLength < MIN_IMAGE_BYTES) throw new Error(`Image data too small (${bytes.byteLength} bytes)`);
  return { bytes, contentType };
}
