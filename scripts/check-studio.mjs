// The Studio Table check: counts styling that bypasses the design system (hard-coded colors, fixed
// font sizes, and raw form controls outside src/components/studio) and fails when a count rises
// above scripts/studio-baseline.json. It compares totals, so it can't see one hard-coded value being
// swapped for another, and it doesn't look at Tailwind classes, which this project doesn't use.
//
//   npm run check:studio                        # check the counts
//   npm run check:studio -- --list              # show every finding
//   npm run check:studio -- --write-baseline    # save lower limits after a cleanup
//
// Exceptions need a reason. "studio-allow: <reason>" in a comment covers its own line and the next;
// "studio-allow-start: <reason>" to "studio-allow-end" covers a block.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const LABELS = { colors: "colors", fontSizes: "font sizes", rawControls: "raw controls" };
const RULES = Object.keys(LABELS);

// Hex colors (but not HTML entities like &#8217;, link anchors or url(#id)) and color functions given
// numbers. color-mix() isn't listed, because mixing two tokens is fine.
const COLOR = /(?<![&\w])(?<!href=["'{]*)(?<!url\(["']?)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[\d.]|\bcolor\(\s*[a-z]/gi;
const CSS_DECLARATION = /(?<![-\w])([-a-z]+)\s*:\s*([^;{}]+)/gi;
const NAMED_COLOR = /(?<![-\w#.])(?:black|white|gr[ae]y|silver|red|maroon|orange|gold|yellow|green|lime|olive|teal|cyan|aqua|blue|navy|purple|magenta|fuchsia|pink|brown|beige|ivory|tan|coral|crimson|tomato|salmon|indigo|violet|turquoise)(?![-\w])/gi;
const FIXED_LENGTH = /(?<![-\w])[\d.]+(?:px|r?em|pt|v[wh]|%)/;
const SIZE_KEYWORD = /^(?:(?:xx?|xxx)-(?:small|large)|small|medium|large|smaller|larger)\b/;
const JSX_FONT_SIZE = /\bfontSize\s*[:=]\s*([^,}\n]+)/g;
const JSX_FONT = /\bfont\s*:\s*(["'`][^"'`\n]*)/g;
const CONTROL = /<(button|input|select|textarea)\b/g;
const HIDDEN = /(?<![-\w])type=(?:"hidden"|'hidden'|\{\s*["'`]hidden["'`]\s*\})/;
// The lookbehinds keep "image/*", "*/*" and "https://" in strings from opening a comment.
const BLOCK_COMMENT = /(?<![\w*])\/\*[\s\S]*?\*\//g;
const LINE_COMMENT = /(?<![:\w"'`/])\/\/[^\n]*/g;
const MARKER = /studio-allow(-start|-end)?\b:?(.*)$/;

/** Reads the studio-allow markers: which lines they cover, and any that are malformed. */
function readExceptions(path, lines) {
  const allowed = new Set();
  const exceptions = [];
  const errors = [];
  let open = null;

  lines.forEach((text, index) => {
    const line = index + 1;
    const [, kind, rest] = text.match(MARKER) ?? [];
    if (open) allowed.add(line);
    if (rest === undefined) return;
    if (kind === "-end") {
      if (!open) errors.push(`${path}:${line} studio-allow-end has no start`);
      open = null;
      return;
    }
    const reason = rest.replace(/\*\/.*$/, "").trim();
    if (!reason) errors.push(`${path}:${line} studio-allow needs a reason`);
    else exceptions.push({ path, line, reason });
    allowed.add(line);
    if (kind === "-start") open = line;
    else allowed.add(line + 1);
  });

  if (open) errors.push(`${path}:${open} studio-allow-start has no studio-allow-end`);
  return { allowed, exceptions, errors };
}

/** The text of the JSX tag that starts at `start`: up to the first ">" that isn't part of "=>". */
function tagAt(source, start) {
  const end = source.slice(start).search(/(?<!=)>/);
  return end < 0 ? source.slice(start) : source.slice(start, start + end);
}

export function scanSource(path, source) {
  const { allowed, exceptions, errors } = readExceptions(path, source.split("\n"));
  // Blank the comments but keep their newlines, so line numbers stay right.
  const blank = (comment) => comment.replace(/[^\n]/g, " ");
  const isCss = path.endsWith(".css");
  const withoutBlocks = source.replace(BLOCK_COMMENT, blank);
  const code = isCss ? withoutBlocks : withoutBlocks.replace(LINE_COMMENT, blank);
  const findings = [];
  const add = (rule, index, text) => {
    const line = code.slice(0, index).split("\n").length;
    if (!allowed.has(line)) findings.push({ rule, path, line, text: text.trim() });
  };

  for (const match of code.matchAll(COLOR)) add("colors", match.index, match[0]);
  if (isCss) {
    for (const match of code.matchAll(CSS_DECLARATION)) {
      const [text, property, value] = match;
      for (const name of value.matchAll(NAMED_COLOR)) add("colors", match.index + text.indexOf(value) + name.index, name[0]);
      const fixed = FIXED_LENGTH.test(value) || (property === "font-size" && SIZE_KEYWORD.test(value));
      if ((property === "font" || property === "font-size") && fixed) add("fontSizes", match.index, text);
    }
  } else {
    // A digit that isn't part of a token's name, such as --studio-washi-1.
    for (const match of code.matchAll(JSX_FONT_SIZE)) if (/(?<![-\w])[\d.]*\d/.test(match[1])) add("fontSizes", match.index, match[0]);
    for (const match of code.matchAll(JSX_FONT)) if (FIXED_LENGTH.test(match[1])) add("fontSizes", match.index, match[0]);
  }
  if (path.endsWith(".tsx") && !path.startsWith("src/components/studio/")) {
    for (const match of code.matchAll(CONTROL)) {
      const hidden = match[1] === "input" && HIDDEN.test(tagAt(code, match.index));
      if (!hidden) add("rawControls", match.index, match[0]);
    }
  }
  return { findings, exceptions, errors };
}

export function compareCounts(counts, baseline) {
  return {
    risen: RULES.filter((rule) => counts[rule] > (baseline[rule] ?? 0)),
    fallen: RULES.filter((rule) => counts[rule] < baseline[rule]),
  };
}

/** The limits to save after a cleanup: they go down with the counts, and never up. */
export function nextBaseline(counts, baseline) {
  return Object.fromEntries(RULES.map((rule) => [rule, Math.min(counts[rule], baseline[rule] ?? 0)]));
}

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(path);
    return /\.(css|tsx?)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

function main(args) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const baselinePath = join(root, "scripts/studio-baseline.json");
  const results = ["src/app", "src/components"]
    .flatMap((dir) => sourceFiles(join(root, dir)))
    .map((file) => scanSource(relative(root, file).split(sep).join("/"), readFileSync(file, "utf8")));
  const findings = results.flatMap((result) => result.findings);
  const exceptions = results.flatMap((result) => result.exceptions);
  const errors = results.flatMap((result) => result.errors);
  const counts = Object.fromEntries(RULES.map((rule) => [rule, findings.filter((finding) => finding.rule === rule).length]));

  if (args.includes("--list")) {
    for (const { rule, path, line, text } of findings) console.log(`${LABELS[rule].padEnd(13)} ${path}:${line}  ${text}`);
    for (const { path, line, reason } of exceptions) console.log(`${"exception".padEnd(13)} ${path}:${line}  ${reason}`);
    console.log("");
  }
  let baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
  if (args.includes("--write-baseline")) {
    baseline = nextBaseline(counts, baseline);
    writeFileSync(baselinePath, `${JSON.stringify(baseline, null, 2)}\n`);
  }
  console.log("Studio check");
  for (const rule of RULES) console.log(`  ${LABELS[rule].padEnd(13)} ${counts[rule]} (limit ${baseline[rule] ?? 0})`);
  console.log(`  ${"exceptions".padEnd(13)} ${exceptions.length}`);

  const { risen, fallen } = compareCounts(counts, baseline);
  errors.forEach((error) => console.error(error));
  if (risen.length) console.error(`Too many: ${risen.map((rule) => LABELS[rule]).join(", ")}. Use a --studio- token or a studio component instead.`);
  if (risen.length || errors.length) {
    console.error("Run npm run check:studio -- --list to see where.");
    process.exitCode = 1;
  } else if (fallen.length) {
    console.log("Lower the limit: npm run check:studio -- --write-baseline");
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
