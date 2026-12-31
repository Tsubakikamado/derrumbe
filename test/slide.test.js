const test = require('node:test'), assert = require('node:assert/strict');
const { Slide } = require('../src/slide.js');
test('a column of sand falls into a heap, loses no grains and comes to rest', () => {
  const grains = []; for (let x = 24.125; x < 32; x += 0.25) for (let y = 3.125; y < 11; y += 0.25) grains.push({ x, y, kind: 0 });
  const s = new Slide({ width: 60, height: 30, floor: () => 3, grains, kinds: [{ phi: 30, c: 0 }] });
  while (s.time < 4) s.step();
  for (let i = 0; i < s.n; i++) assert.ok(s.x[i] > 1 && s.x[i] < 59 && s.y[i] > 2.4 && s.y[i] < 12, `${s.x[i]}, ${s.y[i]}`);
  const top = s.surface(60), high = Math.max(...top); assert.ok(high < 9.5 && high > 4.5, String(high)); assert.ok(s.speed < 0.4, String(s.speed));
  let area = 0; for (const t of top) area += t - 3; assert.ok(Math.abs(area / (8 * 8) - 1) < 0.2, String(area));
});
