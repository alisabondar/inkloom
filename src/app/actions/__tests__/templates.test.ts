import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  requireUser: async () => ({
    user: { id: 'u1' },
    supabase: { from: () => ({ update: (values: unknown) => { db.update(values); return { eq: async () => ({ error: null }) }; } }) },
  }),
}));

import { updateWorkspaceSettingsAction } from '../templates';

const input = {
  id: '11111111-1111-1111-1111-111111111111',
  detail: 0.8, weight: 1, valueSteps: 5, paletteSize: 10, gridSize: 0,
  layers: JSON.stringify({ lines: true }),
};

describe('updateWorkspaceSettingsAction', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('saves the starting point as the template difficulty, not inside settings', async () => {
    expect(await updateWorkspaceSettingsAction({ ...input, difficulty: 'advanced' })).toEqual({ ok: true });
    const [saved] = db.update.mock.calls[0];
    expect(saved.difficulty).toBe('advanced');
    expect(saved.settings).not.toHaveProperty('difficulty');
  });

  it('leaves the difficulty alone when a page opened before this change saves without one', async () => {
    expect(await updateWorkspaceSettingsAction(input)).toEqual({ ok: true });
    expect(db.update.mock.calls[0][0]).not.toHaveProperty('difficulty');
  });

  it('rejects an unknown difficulty', async () => {
    const result = await updateWorkspaceSettingsAction({ ...input, difficulty: 'expert' });
    expect(result.fieldErrors).toHaveProperty('difficulty');
    expect(db.update).not.toHaveBeenCalled();
  });
});
