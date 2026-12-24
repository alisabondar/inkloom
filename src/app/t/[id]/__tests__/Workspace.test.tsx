import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TemplateCard } from '@/lib/db/queries';
import { DIFFICULTY_PRESETS } from '@/lib/processing';

const actions = vi.hoisted(() => ({
  updateWorkspaceSettingsAction: vi.fn(async () => ({ ok: true })),
  setVisibilityAction: vi.fn(async () => ({ ok: true })),
  deleteTemplateAction: vi.fn(),
}));
vi.mock('@/app/actions/templates', () => actions);
vi.mock('@/app/actions/auth', () => ({ signOutAction: vi.fn() }));

import { Workspace, initialSettings } from '../Workspace';

const template: TemplateCard = {
  id: '11111111-1111-1111-1111-111111111111',
  owner_id: 'owner',
  generation_id: null,
  title: 'Mountain valley',
  medium: 'watercolor',
  difficulty: 'beginner',
  prompt: null,
  concept_path: 'x.png',
  settings: {},
  is_public: false,
  created_at: '',
  updated_at: '',
  conceptUrl: null, // skips image loading in jsdom
  makerUsername: 'maker',
};

const stepperValue = (label: string) => screen.getByRole('group', { name: label }).querySelector('output')?.textContent;
const openFineTune = () => fireEvent.click(screen.getByRole('button', { name: /fine-tune/i }));

describe('Workspace', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('merges saved settings over the difficulty preset', () => {
    const s = initialSettings({ difficulty: 'advanced', settings: { valueSteps: 4, layers: { values: true } } });
    expect(s).toMatchObject({ detail: 0.8, valueSteps: 4, gridSize: 0, layers: { lines: true, values: true, grid: false } });
  });

  it('toggles layers and shows the grid overlay', () => {
    render(<Workspace template={template} isOwner />);
    const lines = screen.getByRole('button', { name: /line art/i });
    expect(lines).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(lines);
    expect(lines).toHaveAttribute('aria-pressed', 'false');

    expect(screen.queryByTestId('grid-overlay')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^grid$/i }));
    expect(screen.getByTestId('grid-overlay')).toBeInTheDocument();
    openFineTune();
    expect(stepperValue('Grid')).toBe('4×4');
  });

  it('keeps fine-tune collapsed until opened', () => {
    render(<Workspace template={template} isOwner />);
    const toggle = screen.getByRole('button', { name: /fine-tune/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Line detail')).toBeNull();
    openFineTune();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Line detail')).toBeInTheDocument();
  });

  it('preset cards set every setting, fine-tuning marks it custom, and owner changes are saved', async () => {
    vi.useFakeTimers();
    render(<Workspace template={template} isOwner />);
    expect(screen.getByRole('button', { name: /simple/i })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /detailed/i }));
    expect(screen.getByRole('button', { name: /detailed/i })).toHaveAttribute('aria-pressed', 'true');
    openFineTune();
    expect(stepperValue('Shading')).toBe(`${DIFFICULTY_PRESETS.advanced.valueSteps} tones`);
    expect(stepperValue('Paints')).toBe(`up to ${DIFFICULTY_PRESETS.advanced.paletteSize}`);

    fireEvent.click(screen.getByRole('button', { name: 'Increase shading' }));
    expect(stepperValue('Shading')).toBe(`${DIFFICULTY_PRESETS.advanced.valueSteps + 1} tones`);
    expect(screen.getByText(/· custom$/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /detailed/i })).toHaveAttribute('aria-pressed', 'false');

    await act(async () => { vi.advanceTimersByTime(900); });
    expect(actions.updateWorkspaceSettingsAction).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: template.id, valueSteps: DIFFICULTY_PRESETS.advanced.valueSteps + 1, layers: expect.any(String) }),
    );
    vi.useRealTimers();
  });

  it('saves the chosen starting point, so it is still selected after a reload', async () => {
    vi.useFakeTimers();
    render(<Workspace template={template} isOwner />);
    fireEvent.click(screen.getByRole('button', { name: /detailed/i }));
    await act(async () => { vi.advanceTimersByTime(900); });
    expect(actions.updateWorkspaceSettingsAction).toHaveBeenLastCalledWith(expect.objectContaining({ difficulty: 'advanced' }));
    vi.useRealTimers();
  });

  it('snaps line detail to its named stops', () => {
    render(<Workspace template={template} isOwner />);
    openFineTune();
    const detail = screen.getByLabelText('Line detail') as HTMLInputElement;
    fireEvent.change(detail, { target: { value: '4' } });
    expect(detail).toHaveAttribute('aria-valuetext', 'All');
  });

  it('hides the palette for single-tool mediums like pencil', () => {
    render(<Workspace template={{ ...template, medium: 'pencil' }} isOwner />);
    openFineTune();
    expect(screen.queryByRole('group', { name: 'Paints' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Paints' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Shading' })).toBeInTheDocument();
  });

  it('non-owners get a read-only view without owner controls or saves', async () => {
    vi.useFakeTimers();
    render(<Workspace template={template} isOwner={false} />);
    expect(screen.queryByTestId('owner-controls')).toBeNull();
    expect(screen.queryByRole('button', { name: /delete/i })).toBeNull();
    expect(screen.getByText(/@maker/)).toBeInTheDocument();
    openFineTune();
    fireEvent.click(screen.getByRole('button', { name: 'Increase shading' }));
    await act(async () => { vi.advanceTimersByTime(900); });
    expect(actions.updateWorkspaceSettingsAction).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('owners see visibility and delete controls', () => {
    render(<Workspace template={template} isOwner />);
    expect(screen.getByTestId('owner-controls')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /make public/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
  });

  it('guests can delete their own templates but not publish them', () => {
    render(<Workspace template={template} isOwner isGuest />);
    expect(screen.getByRole('button', { name: /delete/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /make public/i })).toBeNull();
    expect(screen.getByRole('button', { name: /create your own account/i })).toBeInTheDocument();
    expect(screen.getByTestId('guest-note')).toHaveTextContent(/won.t move/i);
  });

  it('calls the palette threads for embroidery', () => {
    render(<Workspace template={{ ...template, medium: 'embroidery' }} isOwner />);
    expect(screen.getByRole('heading', { name: 'Threads' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Paints' })).toBeNull();
  });

  it('moves between Sheet and Plan with the arrow keys', async () => {
    render(<Workspace template={template} isOwner />);
    const sheet = screen.getByRole('tab', { name: 'Sheet' });
    expect(sheet).not.toHaveAttribute('aria-pressed');
    expect(screen.getByRole('tabpanel', { name: 'Sheet' })).toBeInTheDocument();
    sheet.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Plan' })).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Plan' })).toHaveTextContent('Materials');
  });

  it('has no main of its own, because the layout has one', () => {
    render(<Workspace template={template} isOwner />);
    expect(screen.queryByRole('main')).toBeNull();
  });

  it('does not apply a starting point when you press an arrow key', async () => {
    render(<Workspace template={template} isOwner />);
    screen.getByRole('button', { name: /simple/i }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: /simple/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('has a slot for each starting point picture before it loads', () => {
    render(<Workspace template={template} isOwner />);
    expect(screen.getAllByTestId('preset-picture')).toHaveLength(3);
  });

  // Assistive technology ignores everything inside an image.
  it('shows a load error outside the sheet image', () => {
    render(<Workspace template={template} isOwner />);
    const message = screen.getByRole('alert');
    expect(message).toHaveTextContent('This template has no concept image.');
    expect(message.closest('[role=img]')).toBeNull();
  });

  it('says why a template could not be deleted, beside the button', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    actions.deleteTemplateAction.mockResolvedValue({ error: 'Could not delete' });
    render(<Workspace template={template} isOwner />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const message = await within(screen.getByTestId('owner-controls')).findByRole('alert');
    expect(message).toHaveTextContent('Could not delete');
    expect(message.className).toMatch(/alertDanger/);
    confirm.mockRestore();
  });

  // Voice control presses a button by the words you can see on it.
  it('names the copy button with the words on it', async () => {
    render(<Workspace template={template} isOwner />);
    await userEvent.click(screen.getByRole('tab', { name: 'Plan' }));
    expect(screen.getByText('Copy plan').closest('button')).toHaveAccessibleName(/^copy plan/i);
  });

  it('prints one page unless real size is chosen', () => {
    render(<Workspace template={template} isOwner />);
    const printing = within(screen.getByRole('radiogroup', { name: 'Printing' }));
    const advice = () => screen.queryByText(/choose 100% or “Actual size”/);
    expect(advice()).toBeNull();
    expect(printing.getByRole('radio', { name: /one page/i })).toBeChecked();
    fireEvent.click(printing.getByRole('radio', { name: /real size/i }));
    expect(printing.getByRole('radio', { name: /real size/i })).toBeChecked();
    expect(printing.getByRole('radio', { name: /one page/i })).not.toBeChecked();
    expect(advice()).toBeVisible();
  });

  it.each(['embroidery', 'tattoo'] as const)('offers a mirror for %s transfers, at real size only', (medium) => {
    render(<Workspace template={{ ...template, medium }} isOwner />);
    const mirror = () => screen.queryByRole('button', { name: 'Mirror for transfer' });
    expect(mirror()).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /real size/i }));
    expect(mirror()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(mirror()!);
    expect(mirror()).toHaveAttribute('aria-pressed', 'true');
  });

  it('has no mirror for mediums that are painted or drawn', () => {
    render(<Workspace template={template} isOwner />);
    fireEvent.click(screen.getByRole('radio', { name: /real size/i }));
    expect(screen.queryByRole('button', { name: 'Mirror for transfer' })).toBeNull();
  });

  it('does not guess the number of sheets before the picture loads', () => {
    render(<Workspace template={template} isOwner />);
    const realSize = screen.getByRole('radio', { name: /real size/i });
    expect(realSize).toHaveTextContent('true inches');
    expect(realSize).not.toHaveTextContent('sheet');
    fireEvent.click(realSize);
    expect(screen.getByRole('button', { name: 'Print pack' })).toBeDisabled();
  });
});
