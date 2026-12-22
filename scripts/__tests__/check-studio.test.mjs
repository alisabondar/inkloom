import { describe, expect, it } from 'vitest';
import { compareCounts, scanSource } from '../check-studio.mjs';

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

describe('compareCounts', () => {
  it('names the rules that rose and fell', () => {
    const result = compareCounts({ colors: 88, fontSizes: 80, rawControls: 16 }, { colors: 87, fontSizes: 89, rawControls: 16 });
    expect(result).toEqual({ risen: ['colors'], fallen: ['fontSizes'] });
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
