// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { cleanPhoto, hasHiddenDetails } from '../photos';

const drawing = (width = 40, height = 20) => sharp({ create: { width, height, channels: 3, background: '#c04020' } });

/** A photo as a phone saves it: stored sideways, with the place, time and camera inside. */
const phonePhoto = (orientation = 6) => drawing()
  .withMetadata({ orientation })
  .withExifMerge({
    IFD0: { Make: 'TestCam' },
    IFD2: { DateTimeOriginal: '2026:12:01 09:30:00' },
    IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '51/1 30/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '0/1 7/1 0/1' },
  })
  .withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/"><secret>home</secret></x:xmpmeta>');

describe('cleanPhoto', () => {
  it('removes the place, time and camera from a photo', async () => {
    const original = await phonePhoto().jpeg().toBuffer();
    const before = await sharp(original).metadata();
    expect(before.exif).toBeDefined();
    expect(before.xmp).toBeDefined();

    const cleaned = (await cleanPhoto(original))!;
    const after = await sharp(cleaned.bytes).metadata();
    expect(after.exif).toBeUndefined();
    expect(after.xmp).toBeUndefined();
    expect(Buffer.from(cleaned.bytes).toString('latin1')).not.toMatch(/TestCam|2026:12:01|home/);
  });

  it('turns a sideways photo upright before dropping its rotation note', async () => {
    const original = await phonePhoto(6).jpeg().toBuffer();
    expect(await sharp(original).metadata()).toMatchObject({ width: 40, height: 20, orientation: 6 });
    const cleaned = (await cleanPhoto(original))!;
    expect(await sharp(cleaned.bytes).metadata()).toMatchObject({ width: 20, height: 40 });
  });

  it('drops anything added after the end of the picture', async () => {
    const original = Buffer.concat([await drawing().jpeg().toBuffer(), Buffer.from('hidden-video-data')]);
    const cleaned = (await cleanPhoto(original))!;
    expect(Buffer.from(cleaned.bytes).toString('latin1')).not.toContain('hidden-video-data');
  });

  it.each([['jpeg', 'jpg'], ['png', 'png'], ['webp', 'webp'], ['gif', 'gif']] as const)('keeps a %s in its own format', async (format, extension) => {
    const cleaned = (await cleanPhoto(await phonePhoto(1).toFormat(format).toBuffer()))!;
    expect(cleaned).toMatchObject({ type: `image/${format}`, extension });
    expect((await sharp(cleaned.bytes).metadata()).format).toBe(format);
    expect(await hasHiddenDetails(cleaned.bytes)).toBe(false);
  });

  it('keeps every frame of an animated GIF', async () => {
    const frames = [await drawing().png().toBuffer(), await sharp({ create: { width: 40, height: 20, channels: 3, background: '#2040c0' } }).png().toBuffer()];
    const animated = await sharp(frames, { join: { animated: true } }).gif().toBuffer();
    expect((await sharp(animated).metadata()).pages).toBe(2);
    const cleaned = (await cleanPhoto(animated))!;
    expect((await sharp(cleaned.bytes).metadata()).pages).toBe(2);
  });

  it('gives the same file for the same photo, so a repeat upload is stored once', async () => {
    const original = await phonePhoto().jpeg().toBuffer();
    const [first, second] = [(await cleanPhoto(original))!, (await cleanPhoto(original))!];
    expect(Buffer.compare(Buffer.from(first.bytes), Buffer.from(second.bytes))).toBe(0);
  });

  it('refuses anything it cannot clean', async () => {
    expect(await cleanPhoto(Buffer.from('not a picture'))).toBeNull();
    expect(await cleanPhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'))).toBeNull();
    const whole = await phonePhoto().jpeg().toBuffer();
    expect(await cleanPhoto(whole.subarray(0, 60))).toBeNull();
  });
});

describe('hasHiddenDetails', () => {
  it.each(['jpeg', 'png', 'webp'] as const)('finds camera details in a %s', async (format) => {
    expect(await hasHiddenDetails(await phonePhoto(1).toFormat(format).toBuffer())).toBe(true);
  });

  it('finds camera details in a second picture tucked behind the first', async () => {
    const original = Buffer.concat([await drawing().jpeg().toBuffer(), await phonePhoto().jpeg().toBuffer()]);
    expect((await sharp(original).metadata()).exif).toBeUndefined();
    expect(await hasHiddenDetails(original)).toBe(true);
  });

  it('passes a plain picture', async () => {
    expect(await hasHiddenDetails(await drawing().jpeg().toBuffer())).toBe(false);
  });
});
