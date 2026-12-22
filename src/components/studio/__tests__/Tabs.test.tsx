import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TabPanel, Tabs } from '@/components/studio';

const TABS = [{ id: 'sheet', label: 'Sheet' }, { id: 'plan', label: 'Plan' }, { id: 'notes', label: 'Notes' }];

/** The panels sit in a different part of the page, as they do in the workspace. */
function Harness({ id = 'view', label = 'Workspace view' }) {
  const [value, setValue] = useState('sheet');
  return (
    <>
      <header><Tabs id={id} label={label} tabs={TABS} value={value} onChange={setValue} /></header>
      <section>
        {TABS.map((tab) => <TabPanel key={tab.id} tabs={id} id={tab.id} value={value}>{tab.label} content</TabPanel>)}
      </section>
    </>
  );
}

const selected = () => screen.getByRole('tab', { selected: true });

describe('Tabs', () => {
  it('is a tab list with one selected tab, not a set of toggles', () => {
    const { container } = render(<Harness />);
    expect(screen.getByRole('tablist', { name: 'Workspace view' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab', { selected: true })).toHaveLength(1);
    expect(container.querySelector('[aria-pressed]')).toBeNull();
  });

  it('links every tab to its panel and back', () => {
    render(<Harness />);
    for (const tab of screen.getAllByRole('tab')) {
      const panel = document.getElementById(tab.getAttribute('aria-controls')!);
      expect(panel).toHaveAttribute('role', 'tabpanel');
      expect(panel).toHaveAttribute('aria-labelledby', tab.id);
    }
  });

  it('keeps closed panels empty and hidden', () => {
    render(<Harness />);
    expect(screen.getByRole('tabpanel', { name: 'Sheet' })).toHaveTextContent('Sheet content');
    expect(screen.queryByText('Plan content')).toBeNull();
    expect(screen.getAllByRole('tabpanel', { hidden: true })).toHaveLength(3);
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
  });

  it('moves with the arrow keys, Home and End', () => {
    render(<Harness />);
    selected().focus();
    for (const [key, name] of [['ArrowRight', 'Plan'], ['End', 'Notes'], ['ArrowRight', 'Sheet'], ['ArrowLeft', 'Notes'], ['Home', 'Sheet']]) {
      fireEvent.keyDown(selected(), { key });
      expect(selected()).toHaveAccessibleName(name);
      expect(selected()).toHaveFocus();
    }
  });

  it('has one tab stop, and an open panel the keyboard can scroll', () => {
    render(<Harness />);
    expect(screen.getAllByRole('tab').map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    expect(screen.getByRole('tabpanel').tabIndex).toBe(0);
  });

  it('keeps two sets on one page apart', () => {
    const { container } = render(<><Harness id="a" label="A" /><Harness id="b" label="B" /></>);
    const ids = [...container.querySelectorAll('[id]')].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('can be reached with Tab when the value matches no tab', () => {
    render(<Tabs id="view" label="Workspace view" tabs={TABS} value="gone" onChange={() => {}} />);
    expect(screen.getAllByRole('tab').map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
  });

  it.each(['altKey', 'ctrlKey', 'metaKey'])('leaves arrows with %s to the browser', (key) => {
    render(<Harness />);
    fireEvent.keyDown(selected(), { key: 'ArrowRight', [key]: true });
    expect(selected()).toHaveTextContent('Sheet');
  });
});
