import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanSource } from '../check-studio.mjs';

const count = (path, source, rule) => scanSource(path, source).findings.filter((f) => f.rule === rule).length;

describe('scanSource', () => {
  it('counts hex, rgb and hsl colors but not tokens', () => {
    const css = '.a { color: #fff; background: rgba(1, 2, 3, .5); border-color: hsl(10 20% 30%); fill: var(--studio-ink); }';
    expect(count('src/app/a.module.css', css, 'colors')).toBe(3);
  });

  it('ignores HTML entities, computed colors and comments', () => {
    expect(count('src/app/a.tsx', '<p>it&#8217;s</p>', 'colors')).toBe(0);
    expect(count('src/app/a.tsx', 'const c = `rgb(${v}, ${v}, ${v})`;', 'colors')).toBe(0);
    expect(count('src/app/a.module.css', '/* was #12776f */\n.a { color: var(--studio-teal); }', 'colors')).toBe(0);
  });

  it('counts fixed font sizes, including clamp and the font shorthand', () => {
    const css = '.a { font-size: 13px; } .b { font: 600 12.5px var(--studio-font-body); } .c { font-size: clamp(30px, 5vw, 46px); }';
    expect(count('src/app/a.module.css', css, 'fontSizes')).toBe(3);
    expect(count('src/app/a.tsx', '<p style={{ fontSize: 13 }} />', 'fontSizes')).toBe(1);
  });

  it('accepts font sizes that use tokens', () => {
    const css = '.a { font-size: var(--studio-text-sm); } .b { font: 600 var(--studio-text-sm) var(--studio-font-body); } .c { font: inherit; }';
    expect(count('src/app/a.module.css', css, 'fontSizes')).toBe(0);
  });

  it('counts raw controls across lines, but not hidden inputs or studio components', () => {
    expect(count('src/app/a.tsx', '<button\n  type="button"\n  onClick={() => go()}\n>', 'rawControls')).toBe(1);
    expect(count('src/app/a.tsx', '<input\n  name="next"\n  type="hidden"\n/>', 'rawControls')).toBe(0);
    expect(count('src/components/studio/Button.tsx', '<button type="button">', 'rawControls')).toBe(0);
  });

  it('reports the line of a finding that follows a comment', () => {
    const [finding] = scanSource('src/app/a.module.css', '/* one\n two */\n.a { color: #fff; }').findings;
    expect(finding.line).toBe(3);
  });

  it('skips a line marked with a reason, and records the reason', () => {
    const result = scanSource('src/app/a.module.css', '/* studio-allow: metal clip artwork */\n.clip { color: #8a8f99; }\n.b { color: #000; }');
    expect(result.findings.map((f) => f.line)).toEqual([3]);
    expect(result.exceptions).toEqual([{ path: 'src/app/a.module.css', line: 1, reason: 'metal clip artwork' }]);
  });

  it('skips a marked block', () => {
    const css = '/* studio-allow-start: ink on white paper */\n.a { color: #000; }\n.b { color: #ccc; }\n/* studio-allow-end */\n.c { color: #000; }';
    expect(scanSource('src/app/a.module.css', css).findings.map((f) => f.line)).toEqual([5]);
  });

  it('rejects an exception with no reason and a block that never ends', () => {
    expect(scanSource('src/app/a.module.css', '/* studio-allow: */\n.a { color: #000; }').errors).toHaveLength(1);
    expect(scanSource('src/app/a.module.css', '/* studio-allow-start: print */\n.a { color: #000; }').errors).toHaveLength(1);
  });
});

describe('review edge cases', () => {
  it('ends a reason where its comment ends', () => {
    expect(scanSource('src/app/a.tsx', '{/* studio-allow: file picker */}\n<input type="file" />').exceptions[0].reason).toBe('file picker');
    expect(scanSource('src/app/a.tsx', '{/* studio-allow: */}\n<input type="file" />').errors).toHaveLength(1);
  });

  it('finds hidden past an arrow function and does not borrow it from the next tag', () => {
    expect(count('src/app/a.tsx', '<input onChange={() => x()} type="hidden" />', 'rawControls')).toBe(0);
    expect(count('src/app/a.tsx', '<input name="a" />\n<input type="hidden" />', 'rawControls')).toBe(1);
  });

  it('does not mistake image/* in a string for the start of a comment', () => {
    expect(count('src/app/a.tsx', 'const a = "image/*"; const c = "#fff"; /* end */', 'colors')).toBe(1);
  });
});

describe('ordinary styling that could slip past', () => {
  it('counts named colors and newer color functions in CSS', () => {
    const css = '.a { color: red; background: oklch(60% 0.2 30); border: 1px solid white; fill: color(display-p3 1 0 0); }';
    expect(count('src/app/a.module.css', css, 'colors')).toBe(4);
  });

  it('leaves tokens, keywords and look-alike names alone', () => {
    const css = '.red { white-space: nowrap; color: currentColor; background: transparent; fill: var(--studio-black); }';
    expect(count('src/app/a.module.css', css, 'colors')).toBe(0);
  });

  it('counts font sizes given as keywords or percentages', () => {
    const css = '.a { font-size: large; } .b { font-size: 120%; } .c { font-size: smaller; } .d { font-size: inherit; }';
    expect(count('src/app/a.module.css', css, 'fontSizes')).toBe(3);
  });

  it.each([
    'style={{ fontSize: big ? 13 : 12 }}',
    'style={{ fontSize: `13px` }}',
    "style={{ font: '600 13px Arial' }}",
    '<text fontSize={13}>',
  ])('counts the inline font size in %s', (source) => {
    expect(count('src/app/a.tsx', source, 'fontSizes')).toBe(1);
  });

  it('accepts inline font sizes that use tokens', () => {
    expect(count('src/app/a.tsx', "style={{ fontSize: 'var(--studio-text-sm)', font: 'inherit' }}", 'fontSizes')).toBe(0);
  });
});

describe('false alarms', () => {
  it.each(['// see issue #123', '<a href="#add">', '<rect fill="url(#fade)" />', 'const u = "https://x.test/a"; // #abc'])('does not count a color in %s', (source) => {
    expect(count('src/app/a.tsx', source, 'colors')).toBe(0);
  });

  it('still counts a color after a web address on the same line', () => {
    expect(count('src/app/a.tsx', 'const u = "https://x.test"; const c = "#fff";', 'colors')).toBe(1);
  });

  it('does not mistake */* in a string for a comment', () => {
    expect(count('src/app/a.tsx', 'const a = "*/*"; const c = "#fff"; /* end */', 'colors')).toBe(1);
  });

  it('recognises hidden inputs however the type is quoted, and only inputs', () => {
    expect(count('src/app/a.tsx', `<input type='hidden' /><input type={"hidden"} />`, 'rawControls')).toBe(0);
    expect(count('src/app/a.tsx', '<input data-type="hidden" /><button type="hidden">', 'rawControls')).toBe(2);
  });
});

describe('gaps found in review', () => {
  it('counts named colors given to color props and styles in components', () => {
    expect(count('src/app/a.tsx', `<p style={{ color: 'red' }} /><path fill="white" stroke={on ? 'black' : 'none'} />`, 'colors')).toBe(3);
    expect(count('src/app/a.tsx', `<p style={{ backgroundColor: 'rebeccapurple', border: '1px solid darkred' }} />`, 'colors')).toBe(2);
  });

  it('leaves tokens, names and prose in components alone', () => {
    expect(count('src/app/a.tsx', `<Tape color="var(--studio-teal)" /><Image fill alt="a red barn" />; const c = { name: 'teal', use: 'Links' };`, 'colors')).toBe(0);
    expect(count('src/app/a.tsx', `drawGrid({ color: studioToken('teal') }); const props = { color: { type: 'string', note: 'Teal by default' } };`, 'colors')).toBe(0);
  });

  it('knows every CSS color name and length unit', () => {
    expect(count('src/app/a.css', '.a { color: darkred; background: rebeccapurple; }', 'colors')).toBe(2);
    expect(count('src/app/a.css', '.a { font-size: 2ch; } .b { font-size: 3cqw; } .c { font-size: 4vmin; }', 'fontSizes')).toBe(3);
  });

  it('rejects a misspelled marker instead of reading it as a reason', () => {
    const { findings, errors } = scanSource('src/app/a.css', '/* studio-allow-begin: art */\n.a { color: #fff; }');
    expect(findings).toHaveLength(1);
    expect(errors).toEqual(['src/app/a.css:1 studio-allow-begin is not a marker']);
  });
});

describe('the command', () => {
  const script = resolve('scripts/check-studio.mjs');
  const run = (css, ...args) => {
    const root = mkdtempSync(join(tmpdir(), 'check-studio-'));
    mkdirSync(join(root, 'src/app'), { recursive: true });
    mkdirSync(join(root, 'src/components'), { recursive: true });
    writeFileSync(join(root, 'src/app/a.css'), css);
    const { status, stdout, stderr } = spawnSync(process.execPath, [script, '--root', root, ...args], { encoding: 'utf8' });
    rmSync(root, { recursive: true });
    return { status, output: stdout + stderr };
  };

  it('fails on a single hard-coded value and says where it is', () => {
    const { status, output } = run('.a { color: #fff; }');
    expect(status).toBe(1);
    expect(output).toContain('src/app/a.css:1');
  });

  it('passes when the only one is marked with a reason, and counts it', () => {
    const { status, output } = run('/* studio-allow: artwork */\n.a { color: #fff; }');
    expect(status).toBe(0);
    expect(output).toMatch(/exceptions\s+1\n/);
  });

  it('fails when an exception has no reason', () => {
    const { status, output } = run('/* studio-allow */\n.a { color: #fff; }');
    expect(status).toBe(1);
    expect(output).toContain('src/app/a.css:1 studio-allow needs a reason');
  });
});
