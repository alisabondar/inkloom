import { colorDistance } from './colors';

/** Neighbors joined by a corner are this much farther away than neighbors joined by an edge. */
const DIAGONAL = Math.SQRT2;
/** How different two colors can look before an area is much less likely to join the other. */
const COLOR_REACH = 18;

/** Connected pixels with the same label. */
export interface FoundArea {
  label: number;
  pixels: number;
  /** The roomiest spot: the pixel farthest from the area's edges, and how far that is. */
  x: number;
  y: number;
  room: number;
}

export interface FoundAreas { ids: Int32Array; areas: FoundArea[] }

/**
 * Gives every pixel the label that's most common around it, which rounds off ragged edges.
 * Each label is blurred on its own, and the strongest one wins.
 */
export function smoothLabels(labels: Uint8Array, width: number, height: number, count: number, radius: number): Uint8Array {
  const total = width * height;
  const strongest = new Float32Array(total).fill(-1);
  const out = new Uint8Array(total);
  const field = new Float32Array(total);
  const rows = new Float32Array(total);
  for (let label = 0; label < count; label++) {
    for (let i = 0; i < total; i++) field[i] = labels[i] === label ? 1 : 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < height; y++) blurLine(field, rows, y * width, 1, width, radius);
      for (let x = 0; x < width; x++) blurLine(rows, field, x, width, height, radius);
    }
    for (let i = 0; i < total; i++) if (field[i] > strongest[i]) { strongest[i] = field[i]; out[i] = label; }
  }
  return out;
}

/** Averages each value in one row or column with those up to `radius` away. */
function blurLine(from: Float32Array, to: Float32Array, start: number, step: number, length: number, radius: number) {
  let sum = 0;
  for (let i = -radius; i < length; i++) {
    if (i + radius < length) sum += from[start + (i + radius) * step];
    if (i - radius - 1 >= 0) sum -= from[start + (i - radius - 1) * step];
    if (i >= 0) to[start + i * step] = sum / (Math.min(length, i + radius + 1) - Math.max(0, i - radius));
  }
}

/** Finds the areas in a picture of labels, and the roomiest spot in each. The picture's sides count as edges. */
export function findAreas(labels: ArrayLike<number>, width: number, height: number): FoundAreas {
  const total = width * height;
  const ids = new Int32Array(total).fill(-1);
  const stack = new Int32Array(total);
  const areas: FoundArea[] = [];
  for (let first = 0; first < total; first++) {
    if (ids[first] >= 0) continue;
    const id = areas.length;
    const label = labels[first];
    let top = 0;
    let pixels = 0;
    const visit = (i: number) => { if (ids[i] < 0 && labels[i] === label) { ids[i] = id; stack[top++] = i; } };
    visit(first);
    while (top) {
      const i = stack[--top];
      const x = i % width;
      pixels++;
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i + width < total) visit(i + width);
    }
    areas.push({ label, pixels, x: 0, y: 0, room: 0 });
  }

  // Distance to the nearest edge, spread from pixel to pixel: once from the top left, once from the bottom right.
  const distance = new Float32Array(total);
  const reach = (i: number, other: number, step: number) => (ids[other] === ids[i] ? distance[other] + step : (step + 1) / 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let d = Math.min(x, y, width - 1 - x, height - 1 - y) + 1;
      if (x > 0) d = Math.min(d, reach(i, i - 1, 1));
      if (y > 0) d = Math.min(d, reach(i, i - width, 1));
      if (y > 0 && x > 0) d = Math.min(d, reach(i, i - width - 1, DIAGONAL));
      if (y > 0 && x < width - 1) d = Math.min(d, reach(i, i - width + 1, DIAGONAL));
      distance[i] = d;
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      let d = distance[i];
      if (x < width - 1) d = Math.min(d, reach(i, i + 1, 1));
      if (y < height - 1) d = Math.min(d, reach(i, i + width, 1));
      if (y < height - 1 && x < width - 1) d = Math.min(d, reach(i, i + width + 1, DIAGONAL));
      if (y < height - 1 && x > 0) d = Math.min(d, reach(i, i + width - 1, DIAGONAL));
      distance[i] = d;
      const area = areas[ids[i]];
      if (d > area.room) { area.room = d; area.x = x; area.y = y; }
    }
  }
  return { ids, areas };
}

/** For each small area, how many pixels of border it shares with each neighbor. */
function sharedBorders({ ids }: FoundAreas, isSmall: (id: number) => boolean, width: number, height: number) {
  const borders = new Map<number, Map<number, number>>();
  const add = (id: number, other: number) => {
    if (!isSmall(id)) return;
    let shared = borders.get(id);
    if (!shared) borders.set(id, (shared = new Map()));
    shared.set(other, (shared.get(other) ?? 0) + 1);
  };
  const compare = (i: number, j: number) => {
    if (ids[i] === ids[j]) return;
    add(ids[i], ids[j]);
    add(ids[j], ids[i]);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (x < width - 1) compare(i, i + 1);
      if (y < height - 1) compare(i, i + width);
    }
  }
  return borders;
}

/**
 * Paints over areas with less than `room` at their widest spot, changing `labels` in place. Each takes
 * the color of the neighbor that shares the most border and looks the most alike. `labs` holds each label's color.
 */
export function mergeSmallAreas(labels: Uint8Array, width: number, height: number, labs: readonly (readonly number[])[], room: number): FoundAreas {
  for (;;) {
    const found = findAreas(labels, width, height);
    const { ids, areas } = found;
    const small = areas.flatMap((area, id) => (area.room < room ? [id] : [])).sort((a, b) => areas[a].pixels - areas[b].pixels || a - b);
    if (!small.length || areas.length === 1) return found;
    const borders = sharedBorders(found, (id) => areas[id].room < room, width, height);
    const newLabel = new Map<number, number>();
    // An area that another one joined stays as it is until the next round, so every round leaves fewer areas.
    const joined = new Set<number>();
    for (const id of small) {
      if (joined.has(id)) continue;
      let best = -1;
      let bestScore = -1;
      for (const [other, length] of borders.get(id) ?? []) {
        if (newLabel.has(other)) continue;
        const score = length / (1 + (colorDistance(labs[areas[id].label], labs[areas[other].label]) / COLOR_REACH) ** 2);
        if (score > bestScore) { bestScore = score; best = other; }
      }
      if (best < 0) continue;
      newLabel.set(id, areas[best].label);
      joined.add(best);
    }
    for (let i = 0; i < labels.length; i++) labels[i] = newLabel.get(ids[i]) ?? labels[i];
  }
}
