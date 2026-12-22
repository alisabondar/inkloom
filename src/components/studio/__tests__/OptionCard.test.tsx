import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { OptionCard, OptionGroup } from '@/components/studio';

const OPTIONS = [
  { id: 'pencil', title: 'Pencil', description: 'Light sketch lines' },
  { id: 'watercolor', title: 'Watercolor' },
  { id: 'embroidery', title: 'Embroidery' },
];

function Harness({ kind, start = null, onChange }: { kind: 'radio' | 'toggle'; start?: string | null; onChange?: (id: string) => void }) {
  const [value, setValue] = useState(start);
  return <OptionGroup label="Medium" kind={kind} options={OPTIONS} value={value} onChange={(id) => { onChange?.(id); setValue(id); }} />;
}

const tabStops = (role: string) => screen.getAllByRole(role).map((card) => card.tabIndex);

describe('OptionGroup, radio', () => {
  it('can be reached with Tab before anything is chosen', () => {
    render(<Harness kind="radio" />);
    expect(screen.getByRole('radiogroup', { name: 'Medium' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { checked: true })).toBeNull();
    expect(tabStops('radio')).toEqual([0, -1, -1]);
  });

  it('makes the chosen card the only tab stop', () => {
    render(<Harness kind="radio" start="watercolor" />);
    expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(/Watercolor/);
    expect(tabStops('radio')).toEqual([-1, 0, -1]);
  });

  it('can be reached when the value is not one of the options', () => {
    render(<Harness kind="radio" start="oil" />);
    expect(tabStops('radio')).toEqual([0, -1, -1]);
  });

  it.each([
    ['ArrowRight', 'pencil', /Watercolor/],
    ['ArrowDown', 'pencil', /Watercolor/],
    ['ArrowLeft', 'watercolor', /Pencil/],
    ['ArrowUp', 'watercolor', /Pencil/],
    ['ArrowRight', 'embroidery', /Pencil/],
    ['ArrowLeft', 'pencil', /Embroidery/],
  ])('%s from %s chooses and focuses the next card', (key, start, expected) => {
    render(<Harness kind="radio" start={start} />);
    const from = screen.getByRole('radio', { checked: true });
    from.focus();
    fireEvent.keyDown(from, { key });
    expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(expected);
    expect(screen.getByRole('radio', { checked: true })).toHaveFocus();
  });
});

describe('OptionGroup, toggle', () => {
  it('ignores arrow keys, because choosing can overwrite settings', () => {
    const onChange = vi.fn();
    render(<Harness kind="toggle" start="pencil" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Medium' })).toBeInTheDocument();
    const pencil = screen.getByRole('button', { name: /Pencil/ });
    expect(pencil).toHaveAttribute('aria-pressed', 'true');
    pencil.focus();
    fireEvent.keyDown(pencil, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
    expect(pencil).toHaveFocus();
    expect(tabStops('button')).toEqual([0, 0, 0]);
  });

  it('reports a second click on the chosen card, so a starting point can be applied again', () => {
    const onChange = vi.fn();
    render(<Harness kind="toggle" start="pencil" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Pencil/ }));
    expect(onChange).toHaveBeenCalledWith('pencil');
  });
});

describe('OptionCard on its own', () => {
  it('is a toggle button that can be given its own name', () => {
    const onSelect = vi.fn();
    render(<OptionCard title="Concept 1" layout="picture" selected aria-label="Concept 1 (selected)" onSelect={onSelect} image={<i />} />);
    const card = screen.getByRole('button', { name: 'Concept 1 (selected)' });
    expect(card).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(card);
    expect(onSelect).toHaveBeenCalledOnce();
  });
});

it.each(['text', 'compact', 'picture'] as const)('shows a tick, not only a color, on the chosen %s card', (layout) => {
  const { rerender } = render(<OptionCard title="Pencil" layout={layout} selected onSelect={() => {}} />);
  expect(screen.getByRole('button', { name: 'Pencil' })).toHaveTextContent('✓');
  rerender(<OptionCard title="Pencil" layout={layout} selected={false} onSelect={() => {}} />);
  expect(screen.getByRole('button', { name: 'Pencil' })).not.toHaveTextContent('✓');
});
