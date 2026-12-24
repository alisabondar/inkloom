import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CurrentProfile } from '@/lib/db/queries';

const actions = vi.hoisted(() => ({
  changePasswordAction: vi.fn(), deleteAccountAction: vi.fn(), exportDataAction: vi.fn(), updateProfileAction: vi.fn(), uploadAvatarAction: vi.fn(),
}));
vi.mock('@/app/actions/profile', () => actions);

import { DataControls, ProfileForm } from '../SettingsForms';

const profile = { first_name: 'Ada', username: 'ada', email: 'ada@example.com', favorite_medium: 'pencil' } as CurrentProfile;

afterEach(() => { vi.restoreAllMocks(); });

describe('settings', () => {
  // React resets a form after its action runs, which would put the saved medium back.
  it('keeps the medium you picked when saving fails', async () => {
    actions.updateProfileAction.mockResolvedValue({ error: 'Could not save' });
    render(<ProfileForm profile={profile} />);
    await userEvent.selectOptions(screen.getByLabelText('Favorite medium'), 'acrylic');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save');
    expect(screen.getByLabelText('Favorite medium')).toHaveValue('acrylic');
  });

  it('says when the account could not be deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    actions.deleteAccountAction.mockResolvedValue({ error: 'Try again' });
    render(<DataControls />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again');
  });
});
