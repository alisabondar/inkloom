import { expect, it, vi } from 'vitest';
import { drawGrid } from '../canvas';

it('draws the lines between cells in the color it is given, then restores the opacity', () => {
  let opacityWhenStroked = 0;
  const ctx = {
    globalAlpha: 1,
    strokeStyle: '',
    lineWidth: 0,
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(() => { opacityWhenStroked = ctx.globalAlpha; }),
  };
  drawGrid(ctx as unknown as CanvasRenderingContext2D, { width: 900, height: 600, cells: 3, color: '#106f68' });
  expect(ctx.strokeStyle).toBe('#106f68');
  expect(ctx.moveTo.mock.calls).toEqual([[300, 0], [0, 200], [600, 0], [0, 400]]);
  expect(ctx.lineTo.mock.calls).toEqual([[300, 600], [900, 200], [600, 600], [900, 400]]);
  expect(opacityWhenStroked).toBe(0.55);
  expect(ctx.globalAlpha).toBe(1);
});
