'use client';
import type { ReactNode } from 'react';
import { moveFocus } from './roving';
import styles from './studio.module.css';

export interface TabsProps {
  /** Unique on the page. The panels use it to find their tabs. */
  id: string;
  label: string;
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}

const tabId = (tabs: string, tab: string) => `${tabs}-tab-${tab}`;
const panelId = (tabs: string, tab: string) => `${tabs}-panel-${tab}`;

/** The row of tabs. Give each tab a TabPanel, which can be anywhere else on the page. */
export function Tabs({ id, label, tabs, value, onChange, className }: TabsProps) {
  // With no match, the first tab keeps the set reachable from the keyboard.
  const tabStop = Math.max(0, tabs.findIndex((tab) => tab.id === value));
  return (
    <div
      role="tablist"
      aria-label={label}
      className={[styles.tabs, className].filter(Boolean).join(' ')}
      onKeyDown={(event) => {
        const next = moveFocus(event, 'tab', ['ArrowRight', 'ArrowLeft', 'Home', 'End']);
        if (next !== null) onChange(tabs[next].id);
      }}
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={tabId(id, tab.id)}
            aria-selected={selected}
            aria-controls={panelId(id, tab.id)}
            tabIndex={index === tabStop ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={[styles.chip, selected && styles.chipActive].filter(Boolean).join(' ')}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps {
  /** The `id` given to Tabs. */
  tabs: string;
  /** The tab this panel belongs to. */
  id: string;
  /** The selected tab, the same value Tabs gets. */
  value: string;
  children: ReactNode;
  className?: string;
}

/** Shows its children only while its tab is selected. */
export function TabPanel({ tabs, id, value, children, className }: TabPanelProps) {
  const open = id === value;
  return (
    <div role="tabpanel" id={panelId(tabs, id)} aria-labelledby={tabId(tabs, id)} tabIndex={open ? 0 : undefined} hidden={!open} className={open ? className : undefined}>
      {open && children}
    </div>
  );
}
