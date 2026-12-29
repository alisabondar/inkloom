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

const useNumberedPicture = vi.hoisted(() => vi.fn());
vi.mock('../useNumberedPicture', () => ({ useNumberedPicture }));
const drawNumbered = vi.hoisted(() => vi.fn(async (_picture: unknown, _options: Record<string, unknown>) => ''));
vi.mock('../numberedArt', async (original) => ({ ...(await original<object>()), drawNumbered }));
const NOTHING_DRAWN = { picture: null, paintedUrl: '', busy: false, failed: false, levels: {}, failedLevels: [] };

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
  beforeEach(() => { vi.clearAllMocks(); useNumberedPicture.mockReturnValue(NOTHING_DRAWN); });

  it('merges saved settings over the difficulty preset', () => {
    const s = initialSettings({ difficulty: 'advanced', settings: { valueSteps: 4, layers: { values: true } } });
    expect(s).toMatchObject({ detail: 0.8, valueSteps: 4, gridSize: 0, layers: { lines: true, values: true, grid: false } });
  });

  it('says when the picture is AI-generated, and not for their own photo', () => {
    const { rerender } = render(<Workspace template={template} isOwner />);
    expect(screen.getByText(/AI-generated/)).toBeInTheDocument();
    rerender(<Workspace template={{ ...template, concept_path: 'u/concepts/upload-1.png' }} isOwner />);
    expect(screen.queryByText(/AI-generated/)).toBeNull();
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

describe('Workspace, paint by number', () => {
  const colors = Array.from({ length: 16 }, (_, i) => {
    const value = 250 - i * 15;
    return { number: i + 1, hex: `#${value.toString(16).padStart(2, '0').repeat(3)}`, rgb: [value, value, value] as [number, number, number], share: 1 / 16 };
  });
  const picture = {
    width: 1024, height: 1024, ids: new Int32Array(1024 * 1024), painted: { width: 1, height: 1, data: new Uint8ClampedArray(4) },
    areas: Array.from({ length: 188 }, (_, i) => ({ number: (i % 16) + 1, pixels: 100, x: 500, y: 300, room: 20 })),
    colors, borders: [{ d: 'M0 0L9 9', left: 0, top: 0, right: 9, bottom: 9 }],
  };
  const drawn = {
    picture, paintedUrl: 'data:image/png;base64,painted', busy: false, failed: false, failedLevels: [],
    levels: { beginner: { areas: 60, closeUp: 'a.png' }, intermediate: { areas: 188, closeUp: 'b.png' }, advanced: { areas: 375, closeUp: 'c.png' } },
  };
  const numbered: TemplateCard = { ...template, medium: 'paint-by-number', difficulty: 'intermediate' };
  const layer = (name: string) => screen.getByRole('button', { name });
  const detail = () => within(screen.getByRole('group', { name: 'How much detail' }));

  beforeEach(() => { vi.clearAllMocks(); useNumberedPicture.mockReturnValue(drawn); });

  it('shows the numbers first, with the finished look, grid and original to turn on', () => {
    render(<Workspace template={numbered} isOwner />);
    const layers = within(screen.getByRole('complementary', { name: 'Layers and palette' })).getAllByRole('button', { pressed: false });
    expect(layer('Numbers')).toHaveAttribute('aria-pressed', 'true');
    expect(layers.map((button) => button.textContent)).toEqual(['Finished look', 'Grid', 'Original']);
    expect(screen.getByRole('img', { name: '188 numbered areas in 16 colors' })).toBeInTheDocument();
  });

  it('chooses how much detail, and saves it', async () => {
    vi.useFakeTimers();
    render(<Workspace template={numbered} isOwner />);
    expect(detail().getAllByRole('button').map((button) => button.textContent)).toEqual(['Fewer areas60 areas', '✓Balanced188 areas', 'More areas375 areas']);
    fireEvent.click(detail().getByRole('button', { name: /more areas/i }));
    expect(useNumberedPicture).toHaveBeenLastCalledWith(null, { paletteSize: 24, smallestArea: 0.13, size: 16 });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(actions.updateWorkspaceSettingsAction).toHaveBeenCalledWith(expect.objectContaining({ paletteSize: 24, smallestArea: 0.13, difficulty: 'advanced', size: 16 }));
    vi.useRealTimers();
  });

  it('says so when a level could not be counted', () => {
    useNumberedPicture.mockReturnValue({ ...drawn, levels: { intermediate: { areas: 188, closeUp: '' } }, failedLevels: ['beginner'] });
    render(<Workspace template={numbered} isOwner />);
    expect(detail().getAllByRole('button').map((button) => button.textContent)).toEqual(['Fewer areascouldn’t count', '✓Balanced188 areas', 'More areascounting…']);
  });

  it('fine-tunes colors, smallest area and grid, and says when that makes it custom', () => {
    render(<Workspace template={numbered} isOwner />);
    openFineTune();
    expect(stepperValue('Colors')).toBe('up to 16');
    expect(stepperValue('Smallest area')).toBe('Medium');
    expect(stepperValue('Grid')).toBe('Off');
    expect(screen.queryByText('Line detail')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Shading' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Decrease colors' }));
    expect(stepperValue('Colors')).toBe('up to 12');
    expect(screen.getByText(/· custom$/)).toBeInTheDocument();
  });

  it('opens a project from the old paint by number with its numbers on', () => {
    const old = initialSettings({ medium: 'paint-by-number', difficulty: 'beginner', settings: { paletteSize: 5, size: 20, gridSize: 4, layers: { lines: true, color: true, grid: true } } });
    expect(old).toMatchObject({ paletteSize: 10, smallestArea: 0.32, size: 20, gridSize: 4, layers: { numbers: true, values: false, color: false, lines: false, grid: true } });
    const saved = initialSettings({ medium: 'paint-by-number', difficulty: 'beginner', settings: { paletteSize: 12, smallestArea: 0.2, layers: { numbers: false, values: true } } });
    expect(saved).toMatchObject({ paletteSize: 12, smallestArea: 0.2, layers: { numbers: false, values: true } });
  });

  it('keys every number to a mix, and copies the tubes to buy', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    render(<Workspace template={numbered} isOwner />);
    const key = within(screen.getByRole('list', { name: 'Paint key' })).getAllByRole('listitem');
    expect(key).toHaveLength(16);
    expect(key[0]).toHaveTextContent(/^1Titanium white.*6%$/);
    expect(screen.getByText(/^16 colors · \d+ tubes$/)).toBeInTheDocument();
    expect(within(screen.getByRole('complementary', { name: 'Layers and palette' })).getByText(/Mixes are a starting point/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /copy shopping list/i }));
    await act(async () => undefined);
    const [list] = writeText.mock.calls[0] as unknown as [string];
    expect(list).toContain('- [ ] Titanium white (PW6)');
    expect(list).not.toContain('touch of');
    vi.unstubAllGlobals();
  });

  it('says when a picture has little to paint, and only then', () => {
    const note = () => screen.queryByText(/Most of this picture is one color/);
    const { unmount } = render(<Workspace template={numbered} isOwner />);
    expect(note()).toBeNull();
    unmount();
    useNumberedPicture.mockReturnValue({ ...drawn, picture: { ...picture, colors: [{ ...colors[0], share: 0.94 }, { ...colors[1], share: 0.06 }] } });
    render(<Workspace template={numbered} isOwner />);
    expect(note()).toBeVisible();
  });

  it('says "1 area" and "1 color", not "1 areas"', () => {
    useNumberedPicture.mockReturnValue({ ...drawn, levels: { beginner: { areas: 1, closeUp: '' } }, picture: { ...picture, areas: [picture.areas[0]], colors: [{ ...colors[0], share: 1 }] } });
    render(<Workspace template={numbered} isOwner />);
    expect(screen.getByRole('img', { name: '1 numbered area in 1 color' })).toBeInTheDocument();
    expect(detail().getByRole('button', { name: /fewer areas/i })).toHaveTextContent(/1 area$/);
    expect(screen.getByTestId('number-key')).toHaveTextContent('1 color · 1 area · 16″ canvas');
  });

  it('saves nothing for a visitor', async () => {
    vi.useFakeTimers();
    render(<Workspace template={{ ...numbered, is_public: true }} isOwner={false} />);
    fireEvent.click(detail().getByRole('button', { name: /fewer areas/i }));
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(actions.updateWorkspaceSettingsAction).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('plans with the numbers in the key, and names the time painting', async () => {
    render(<Workspace template={numbered} isOwner />);
    expect(screen.getByText(/^About/)).toHaveTextContent('About 6 h of painting');
    await userEvent.click(screen.getByRole('tab', { name: 'Plan' }));
    const plan = within(screen.getByRole('tabpanel', { name: 'Plan' }));
    expect(plan.getByText('Paint the light colors')).toBeInTheDocument();
    expect(plan.getByLabelText('Titanium white')).toBeInTheDocument();
  });

  it('keeps Print and Download waiting while the areas are redrawn', () => {
    useNumberedPicture.mockReturnValue({ ...drawn, busy: true });
    render(<Workspace template={numbered} isOwner />);
    expect(screen.getByRole('button', { name: 'Print pack' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Download PNG' })).toBeDisabled();
    expect(screen.getByText('redrawing…')).toBeInTheDocument();
  });

  describe('printing', () => {
    const layersOn = () => screen.getAllByTestId('sheet').map((sheet) => sheet.innerHTML);

    it('starts at real size, with a note if one page would make the numbers tiny', () => {
      const small = { ...picture, areas: picture.areas.map((area) => ({ ...area, room: 4 })) };
      useNumberedPicture.mockReturnValue({ ...drawn, picture: small });
      const { unmount } = render(<Workspace template={numbered} isOwner />);
      const note = () => screen.queryByText('The numbers will be very small on one page. Real size is easier to paint from.');
      expect(screen.getByRole('radio', { name: /real size/i })).toBeChecked();
      expect(note()).toBeNull();
      fireEvent.click(screen.getByRole('radio', { name: /one page/i }));
      expect(note()).toBeVisible();
      unmount();
      useNumberedPicture.mockReturnValue(drawn);
      render(<Workspace template={numbered} isOwner />);
      fireEvent.click(screen.getByRole('radio', { name: /one page/i }));
      expect(note()).toBeNull();
    });

    it('prints the same sheets whichever layers are on, plus the grid if it is', () => {
      render(<Workspace template={numbered} isOwner />);
      const before = layersOn();
      expect(before).toHaveLength(6);
      expect(before.join('')).toContain('<text');
      fireEvent.click(layer('Numbers'));
      fireEvent.click(layer('Finished look'));
      expect(layersOn()).toEqual(before);
      expect(document.querySelectorAll('[data-testid=sheet] line')).toHaveLength(0);
      fireEvent.click(layer('Grid'));
      expect(document.querySelectorAll('[data-testid=sheet] line').length).toBeGreaterThan(0);
    });

    it('does not print a picture without numbers while redrawing, loading or after a failure', () => {
      for (const state of [{ ...drawn, busy: true }, NOTHING_DRAWN]) {
        useNumberedPicture.mockReturnValue(state);
        const { container, unmount } = render(<Workspace template={{ ...numbered, conceptUrl: 'https://test.supabase.co/x.png' }} isOwner />);
        const pack = container.querySelector('[data-testid=print-pack]')!;
        expect(pack).toHaveTextContent('The numbers are still being drawn. Wait a moment, then print again.');
        expect(pack.querySelectorAll('img, table, section')).toHaveLength(0);
        unmount();
      }
      useNumberedPicture.mockReturnValue({ ...NOTHING_DRAWN, failed: true });
      const { container } = render(<Workspace template={{ ...numbered, conceptUrl: 'https://test.supabase.co/x.png' }} isOwner />);
      expect(container.querySelector('[data-testid=print-pack]')).toHaveTextContent('Could not split this picture into areas');
    });

    it('matches the key and the plan to one page or real size', () => {
      render(<Workspace template={numbered} isOwner />);
      const pack = document.querySelector('[data-testid=print-pack]')!;
      expect(pack).toHaveTextContent('Check the 2-inch line');
      expect(pack).toHaveTextContent('Print and tape the sheets');
      fireEvent.click(screen.getByRole('radio', { name: /one page/i }));
      expect(pack).not.toHaveTextContent(/2-inch|tape the sheets/);
      expect(screen.getByTestId('number-key')).toHaveTextContent('Template printed to fit one page, smaller than the 16″ canvas');
    });

    it('prints the key first, with the numbers and mixes on screen', () => {
      render(<Workspace template={numbered} isOwner />);
      const mixes = (rows: Element[]) => rows.map((row) => row.textContent);
      const onScreen = within(screen.getByRole('list', { name: 'Paint key' })).getAllByRole('listitem');
      expect(mixes([...screen.getByTestId('number-key').querySelectorAll('tbody tr')])).toEqual(mixes(onScreen));
    });

    it('downloads the layers that are on, at three times the size', async () => {
      render(<Workspace template={numbered} isOwner />);
      fireEvent.click(layer('Numbers'));
      fireEvent.click(layer('Finished look'));
      fireEvent.click(screen.getByRole('button', { name: 'Download PNG' }));
      await act(async () => undefined);
      expect(drawNumbered).toHaveBeenCalledWith(picture, { scale: 3, maxFont: 8, numbers: false, pictures: ['data:image/png;base64,painted'], grid: 0 });
    });
  });
});
