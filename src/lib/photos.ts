import sharp from 'sharp';

// Photos carry details people can't see, such as where and when they were taken. Anyone can open a
// public template's picture, so those details are removed before a photo is stored.

const FORMATS = {
  jpeg: { type: 'image/jpeg', extension: 'jpg' },
  png: { type: 'image/png', extension: 'png' },
  webp: { type: 'image/webp', extension: 'webp' },
  gif: { type: 'image/gif', extension: 'gif' },
} as const;

export interface CleanPhoto {
  bytes: Uint8Array<ArrayBuffer>;
  type: string;
  extension: string;
}

/**
 * Redraws a photo from its pixels, so only the picture is left: no place, time, camera, thumbnail or
 * anything added after the end. Returns null if it isn't a JPG, PNG, WebP or GIF we can read.
 */
export async function cleanPhoto(bytes: Uint8Array): Promise<CleanPhoto | null> {
  try {
    const { format } = await sharp(bytes).metadata();
    if (!(format in FORMATS)) return null;
    const { type, extension } = FORMATS[format as keyof typeof FORMATS];
    // autoOrient turns a sideways photo upright, because the note saying "turn me" is dropped too.
    const picture = sharp(bytes, { animated: true, failOn: 'error' }).autoOrient();
    const cleaned = await picture.toFormat(format as keyof typeof FORMATS, format === 'jpeg' || format === 'webp' ? { quality: 92 } : {}).toBuffer();
    return { bytes: new Uint8Array(cleaned), type, extension };
  } catch {
    return null;
  }
}

// How each kind of hidden detail starts inside a file: camera details, editing notes, extra pictures.
const MARKERS = ['Exif\0\0', 'eXIf', 'EXIF', 'http://ns.adobe.com/x', 'XML:com.adobe.xmp', 'Photoshop 3.0', 'MPF\0', 'ftypmp42', 'ftypisom'];

/** Whether a stored photo still carries hidden details. Looks through the whole file, past the first picture. */
export async function hasHiddenDetails(bytes: Uint8Array): Promise<boolean> {
  const { exif, xmp, iptc, tifftagPhotoshop, comments } = await sharp(bytes).metadata();
  if (exif || xmp || iptc || tifftagPhotoshop || comments?.length) return true;
  const file = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return MARKERS.some((marker) => file.includes(marker, 0, 'latin1'));
}
