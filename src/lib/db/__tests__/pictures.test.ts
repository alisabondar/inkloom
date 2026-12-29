import { expect, it } from 'vitest';
import { isAiPicture } from '../pictures';

it('tells AI pictures from people’s own photos by where they are stored', () => {
  expect(isAiPicture('user-1/concepts/7c0f2c0e-0000-4000-8000-000000000000.jpg')).toBe(true);
  expect(isAiPicture('user-1/concepts/upload-0123456789abcdef0123456789abcdef.jpg')).toBe(false);
});
