// @vitest-environment node
import sharp from 'sharp';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ upload: vi.fn(), insert: vi.fn(), update: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ getAdminClient: vi.fn(), signStoragePath: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  requireUser: async () => ({
    user: { id: 'u1' },
    supabase: {
      storage: { from: () => ({ upload: mocks.upload }) },
      from: () => ({
        insert: (row: unknown) => { mocks.insert(row); return { select: () => ({ single: async () => ({ data: { id: 'g1' }, error: null }) }) }; },
        update: (row: unknown) => { mocks.update(row); return { eq: async () => ({ error: null }) }; },
      }),
    },
  }),
  clearSessionCookies: vi.fn(), createAuthClient: vi.fn(), setSessionCookies: vi.fn(),
}));

import { uploadAvatarAction } from '../profile';
import { useReferencePhotoAction as sendPhoto } from '../uploads';

const phonePhoto = () => sharp({ create: { width: 40, height: 20, channels: 3, background: '#c04020' } })
  .withExif({ IFD0: { Make: 'TestCam' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '51/1 30/1 0/1' } }).jpeg().toBuffer();

const form = (field: string, bytes: BlobPart, type = 'image/jpeg') => {
  const data = new FormData();
  data.set(field, new File([bytes], 'IMG_1.jpg', { type }));
  data.set('medium', 'watercolor');
  return data;
};

const stored = () => {
  const [path, body, options] = mocks.upload.mock.calls[0] as [string, Uint8Array, { contentType: string }];
  return { path, body, options };
};

beforeEach(() => { vi.clearAllMocks(); mocks.upload.mockResolvedValue({ error: null }); });

describe.each([
  ['a concept photo', 'photo', sendPhoto],
  ['a profile picture', 'avatar', uploadAvatarAction],
] as const)('uploading %s', (_name, field, action) => {
  it('stores it without the camera and place saved inside', async () => {
    const original = await phonePhoto();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    expect(await action({}, form(field, new Uint8Array(original)))).toMatchObject({ ok: true });
    expect((await sharp(stored().body).metadata()).exif).toBeUndefined();
  });

  it('names and labels it by what it really is', async () => {
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).png().toBuffer();
    await action({}, form(field, new Uint8Array(png), 'image/jpeg'));
    expect(stored().path).toMatch(/^u1\/.+\.png$/);
    expect(stored().options.contentType).toBe('image/png');
  });

  it('stores nothing if it cannot be cleaned', async () => {
    const result = await action({}, form(field, 'not a picture'));
    expect(result.fieldErrors?.[field]).toMatch(/couldn’t read/);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
});
