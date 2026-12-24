import type { RasterImage } from './raster';

type Point = [number, number];

/** One line as an SVG path, with the box around it, in picture pixels. */
export interface TracedLine {
  d: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const SMOOTHING_PASSES = 3;
/** How far, in pixels, a point can be from the simplified line before it's kept. */
const TOLERANCE = 0.3;
/** How far, in pixels, a rounded corner may stray from the real one. */
const CORNER = 0.5;

/**
 * Follows 1px black lines from pixel to pixel. Lines run between ends and crossings; a loop with
 * neither starts and ends on the same pixel.
 */
function followLines({ width, height, data }: RasterImage): number[][] {
  const isBlack = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4] < 128;
  const neighbors = (pixel: number) => {
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    const found: number[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || !isBlack(x + dx, y + dy)) continue;
        // Go around a corner, not across it, or every corner becomes a tiny triangle.
        if (dx && dy && (isBlack(x + dx, y) || isBlack(x, y + dy))) continue;
        found.push(pixel + dy * width + dx);
      }
    }
    return found;
  };

  const total = width * height;
  const used = new Set<number>();
  const join = (a: number, b: number) => Math.min(a, b) * total + Math.max(a, b);
  const follow = (from: number, to: number) => {
    const line = [from, to];
    used.add(join(from, to));
    for (let pixel = to; ;) {
      const next = neighbors(pixel);
      const onward = next.length === 2 ? next.find((other) => !used.has(join(pixel, other))) : undefined;
      if (onward === undefined) return line;
      used.add(join(pixel, onward));
      line.push(onward);
      pixel = onward;
    }
  };

  const lines: number[][] = [];
  const loops: number[] = [];
  for (let pixel = 0; pixel < total; pixel++) {
    if (data[pixel * 4] >= 128) continue;
    const next = neighbors(pixel);
    if (next.length === 2) loops.push(pixel);
    else for (const other of next) if (!used.has(join(pixel, other))) lines.push(follow(pixel, other));
  }
  // Anything not reached from an end or a crossing is a loop.
  for (const pixel of loops) {
    for (const other of neighbors(pixel)) if (!used.has(join(pixel, other))) lines.push(follow(pixel, other));
  }
  return lines;
}

const samePlace = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** Averages each point with its neighbors. The ends stay put; a loop has no ends, so it wraps around. */
function smooth(points: Point[]): Point[] {
  const last = points.length - 1;
  const isLoop = samePlace(points[0], points[last]);
  let current = points;
  for (let pass = 0; pass < SMOOTHING_PASSES; pass++) {
    const previous = current;
    current = previous.map((point, i) => {
      const before = previous[i - 1] ?? (isLoop ? previous[last - 1] : undefined);
      const after = previous[i + 1] ?? (isLoop ? previous[1] : undefined);
      if (!before || !after) return point;
      return [(before[0] + 2 * point[0] + after[0]) / 4, (before[1] + 2 * point[1] + after[1]) / 4];
    });
  }
  return current;
}

function distanceToLine(point: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return Math.hypot(point[0] - a[0], point[1] - a[1]);
  return Math.abs(dx * (a[1] - point[1]) - (a[0] - point[0]) * dy) / length;
}

/** Drops points that barely change the line (Ramer–Douglas–Peucker). A stack, as lines can be thousands of points long. */
function simplify(points: Point[]): Point[] {
  const keep = new Set([0, points.length - 1]);
  const spans: [number, number][] = [[0, points.length - 1]];
  while (spans.length) {
    const [start, end] = spans.pop()!;
    let farthest = 0;
    let distance = TOLERANCE;
    for (let i = start + 1; i < end; i++) {
      const d = distanceToLine(points[i], points[start], points[end]);
      if (d > distance) { distance = d; farthest = i; }
    }
    if (!farthest) continue;
    keep.add(farthest);
    spans.push([start, farthest], [farthest, end]);
  }
  return points.filter((_, i) => keep.has(i));
}

const at = ([x, y]: Point) => `${Number(x.toFixed(1))} ${Number(y.toFixed(1))}`;

/** The place on the way from one point to another, `distance` pixels along. */
function towards(from: Point, to: Point, distance: number): Point {
  const share = distance / Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
}

/**
 * Rounds each point into a curve that starts and ends at most halfway to its neighbors. Where long
 * straight edges meet it starts closer, so the line never strays from the corner by more than CORNER.
 */
function toPath(points: Point[]): string {
  let d = `M${at(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [before, point, next] = [points[i - 1], points[i], points[i + 1]];
    const into = Math.hypot(point[0] - before[0], point[1] - before[1]);
    const out = Math.hypot(next[0] - point[0], next[1] - point[1]);
    if (into < 1e-6 || out < 1e-6) continue;
    // Half the length of the two unit steps added up: 0 when the line goes straight on, 1 when it turns back.
    const [a, b] = [towards(point, before, 1), towards(point, next, 1)];
    const turn = Math.hypot(a[0] + b[0] - 2 * point[0], a[1] + b[1] - 2 * point[1]) / 2;
    const reach = turn > 0 ? (2 * CORNER) / turn : Infinity;
    const start = at(towards(point, before, Math.min(into / 2, reach)));
    if (!d.endsWith(` ${start}`) && d !== `M${start}`) d += `L${start}`;
    d += `Q${at(point)} ${at(towards(point, next, Math.min(out / 2, reach)))}`;
  }
  return `${d}L${at(points[points.length - 1])}`;
}

/** Smooths a line of neighboring points into an SVG path. Its ends don't move, so lines that meet still do. */
export function tracePoints(line: [number, number][]): TracedLine {
  const points = simplify(smooth(line));
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const [x, y] of points) {
    box.left = Math.min(box.left, x);
    box.top = Math.min(box.top, y);
    box.right = Math.max(box.right, x);
    box.bottom = Math.max(box.bottom, y);
  }
  return { d: toPath(points), ...box };
}

/** Turns 1px black lines on white into smooth SVG paths, which stay sharp at any printed size. */
export function traceLines(img: RasterImage): TracedLine[] {
  return followLines(img).map((pixels) =>
    tracePoints(pixels.map((pixel): Point => [(pixel % img.width) + 0.5, Math.floor(pixel / img.width) + 0.5])));
}
