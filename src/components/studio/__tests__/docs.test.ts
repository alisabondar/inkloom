import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEMOS } from '@/app/studio/Demos';
import * as studio from '@/components/studio';
import { DOCS } from '@/components/studio/docs';
import { STUDIO_VERSION } from '@/components/studio/version';

const components = Object.entries(studio)
  .filter(([name, value]) => typeof value === 'function' && /^[A-Z]/.test(name))
  .map(([name]) => name);

describe('component docs', () => {
  it('has an entry for every exported component, and none for anything else', () => {
    expect(Object.keys(DOCS).sort()).toEqual(components.sort());
  });

  it('has a live demo for every entry', () => {
    expect(Object.keys(DEMOS).sort()).toEqual(Object.keys(DOCS).sort());
  });

  it.each(Object.entries(DOCS))('%s says when to use it, when not to, and how it works without a mouse', (name, doc) => {
    for (const text of [doc.useFor, doc.notFor, doc.access]) expect(text.length).toBeGreaterThan(10);
    expect(doc.example).toContain(`<${name}`);
  });

  it('has a changelog entry for the current version', () => {
    expect(readFileSync('src/components/studio/CHANGELOG.md', 'utf8')).toContain(`## ${STUDIO_VERSION}\n`);
  });
});
