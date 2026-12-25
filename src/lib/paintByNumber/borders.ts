import { tracePoints, type TracedLine } from '@/lib/processing';

/**
 * Follows the edges between pixels of different areas, so neighbors share one line. A corner where
 * three or four areas meet, or where a border reaches the picture's frame, is an end, and ends stay
 * put when a line is smoothed. That's what keeps every area closed.
 *
 * `ids` holds an area id for each pixel. The picture's frame comes last, as one closed line.
 */
export function traceBorders(ids: Int32Array, width: number, height: number): TracedLine[] {
  // Corners between pixels, numbered along rows. Each owns the edge to its right and the edge below it.
  const across = width + 1;
  const corners = across * (height + 1);
  const hasRight = new Uint8Array(corners);
  const hasBelow = new Uint8Array(corners);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      const corner = y * across + x;
      if (y > 0 && ids[pixel] !== ids[pixel - width]) hasRight[corner] = 1;
      if (x > 0 && ids[pixel] !== ids[pixel - 1]) hasBelow[corner] = 1;
    }
  }
  const neighbors = (corner: number) => {
    const found: number[] = [];
    if (hasRight[corner]) found.push(corner + 1);
    if (corner > 0 && hasRight[corner - 1]) found.push(corner - 1);
    if (hasBelow[corner]) found.push(corner + across);
    if (corner >= across && hasBelow[corner - across]) found.push(corner - across);
    return found;
  };

  const usedRight = new Uint8Array(corners);
  const usedBelow = new Uint8Array(corners);
  const edge = (a: number, b: number) => ({ used: Math.abs(a - b) === 1 ? usedRight : usedBelow, at: Math.min(a, b) });
  const isUsed = (a: number, b: number) => { const { used, at } = edge(a, b); return used[at] === 1; };
  const markUsed = (a: number, b: number) => { const { used, at } = edge(a, b); used[at] = 1; };

  const lines: TracedLine[] = [];
  const follow = (from: number, to: number) => {
    const line = [from, to];
    markUsed(from, to);
    for (let corner = to; ;) {
      const next = neighbors(corner);
      const onward = next.length === 2 ? next.find((other) => !isUsed(corner, other)) : undefined;
      if (onward === undefined) break;
      markUsed(corner, onward);
      line.push(onward);
      corner = onward;
    }
    lines.push(tracePoints(line.map((corner) => [corner % across, Math.floor(corner / across)])));
  };

  const traceFrom = (isStart: (count: number) => boolean) => {
    for (let corner = 0; corner < corners; corner++) {
      const next = neighbors(corner);
      if (!isStart(next.length)) continue;
      for (const other of next) if (!isUsed(corner, other)) follow(corner, other);
    }
  };
  traceFrom((count) => count !== 2);
  // Anything not reached from an end is a loop around an area that touches one neighbor only.
  traceFrom((count) => count === 2);

  lines.push({ d: `M0 0L${width} 0L${width} ${height}L0 ${height}L0 0`, left: 0, top: 0, right: width, bottom: height });
  return lines;
}
