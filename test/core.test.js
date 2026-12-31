const test = require('node:test'), assert = require('node:assert/strict');
const { Core } = require('../src/core.js');
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} should be ${b}`);
const slope = [[0, 5], [10, 5], [30, 15], [50, 15]];
const site = (soils, more = {}) => Core.section({ width: more.width || 50, ground: slope, lines: [], soils, load: null, ...more }, 600);
const cut = (deg, H, y = 12) => [[0, y], [30, y], [30 + H / Math.tan(deg * Math.PI / 180), y + H], [80, y + H]];

test('ACADS 1(a), simple slope: published Bishop result 0.987', () => near(Core.weakest(site([{ c: 3, phi: 19.6, gamma: 20 }])).F, 0.987, 0.01));
test('ACADS 1(c), three soils: published Bishop result 1.405', () => {
  const lines = [[[0, 5], [10, 5], [20, 7], [30, 9], [34, 11], [50, 11]], [[0, 5], [10, 5], [20, 7], [32, 4], [50, 4]]];
  near(Core.weakest(site([{ c: 0, phi: 38, gamma: 19.5 }, { c: 5.3, phi: 23, gamma: 19.5 }, { c: 7.2, phi: 20, gamma: 19.5 }], { lines })).F, 1.405, 0.015);
});
test('undrained clay: stability numbers of Taylor', () => {
  for (const [deg, N] of [[60, 0.191], [75, 0.219]]) near(Core.weakest(site([{ c: 30, phi: 0, gamma: 18 }], { ground: cut(deg, 10), width: 80 })).F, 30 / (N * 18 * 10), 0.01, `${deg}°`);
});
test('dry sand: tan φ over tan β', () => near(Core.weakest(site([{ c: 0, phi: 33, gamma: 18 }]), { minThick: 0.2 }).F, Math.tan(33 * Math.PI / 180) / 0.5, 0.01));
test('against PySlope 1.4: same circle within 1.5 %, and never a much worse minimum', () => {
  // height, angle, c, φ, γ, load on the crest, crest x, toe x, centre x, centre y, radius, F given by PySlope (dry slopes)
  const cases = [[10, 35, 35, 0, 19, 30, 53.563, 67.844, 60.913, 22.446, 14.558, 0.992],
    [5, 27, 2, 20, 19, 0, 44.626, 54.439, 54.88, 25.018, 15.018, 1.063],
    [5, 55, 20, 0, 21, 0, 33.249, 36.751, 35.746, 17.031, 7.113, 1.045],
    [10, 27, 20, 12, 17, 30, 64.252, 83.878, 77.561, 33.053, 24.143, 1.328],
    [8, 27, 10, 20, 17, 0, 56.402, 72.103, 68.562, 27.232, 17.742, 1.57],
    [10, 27, 20, 28, 21, 0, 64.252, 83.878, 79.453, 31.54, 22.178, 2.192]];
  for (const [H, deg, c, phi, gamma, q, crest, toe, cx, cy, r, F] of cases) {
    const ground = [[0, 10 + H], [crest, 10 + H], [toe, 10], [100, 10]], s = Core.section({ width: 100, ground, lines: [], soils: [{ c, phi, gamma }], load: q ? { x: crest - 4, width: 6, q } : null }, 2000);
    const gap = (x) => Core.heightAt(ground, x) - (cy - Math.sqrt(Math.max(0, r * r - (x - cx) ** 2))), ends = [];
    for (let x = cx - r + 1e-6; x < cx + r; x += 0.002) if (gap(x) * gap(x + 0.002) <= 0) ends.push(x);
    near(Core.bishop(s, { cx, cy, r }, ends[0], ends[ends.length - 1], 60).F / F, 1, 0.015, `H ${H}, ${deg}°`);
    near(Core.weakest(s, { minThick: 0.3 }).F / F, 1, 0.02, `minimum, H ${H}, ${deg}°`);
  }
});
test('a slope and its mirror image are equally safe', () => {
  const soils = [{ c: 3, phi: 19.6, gamma: 20 }];
  near(Core.weakest(site(soils)).F, Core.weakest(site(soils, { ground: slope.map(([x, y]) => [50 - x, y]).reverse() })).F, 0.002);
});
test('water table between two levels, with rain: Dupuit', () => {
  const s = Core.section({ width: 60, ground: [[0, 30], [60, 30]], lines: [], soils: [{ c: 1, phi: 1, gamma: 1 }], load: null });
  near(Core.water(s, { left: 10, right: 4, rain: 0.05 })[240], Math.sqrt(100 - 84 / 2 + 0.05 * 30 * 30), 0.01);
});
test('rain weakens it, a drain helps, a building on top does not', () => {
  const at = (rain, drain, load) => { const s = site([{ c: 8, phi: 28, gamma: 19 }], { ground: [[0, 5], [10, 5], [30, 15], [60, 15]], width: 60, load }); s.h = Core.water(s, { left: 4, right: 7, rain, drain }); return Core.weakest(s).F; };
  const list = [0, 0.05, 0.1, 0.2, 0.4].map((r) => at(r));
  for (let i = 1; i < list.length; i++) assert.ok(list[i] < list[i - 1], list.join());
  assert.ok(at(0.2, [[14, 7], [34, 8.5]]) > at(0.2) + 0.1);
  assert.ok(at(0, null, { x: 33, width: 8, q: 60 }) < at(0) - 0.1);
});
test('water never stands above the ground', () => {
  const s = site([{ c: 8, phi: 28, gamma: 19 }]); s.h = Core.water(s, { left: 9, right: 40, rain: 3 });
  s.h.forEach((h, i) => assert.ok(h <= s.g[i] + 1e-9 && h >= 0));
});
test('flat ground has nothing to slide', () => assert.equal(Core.weakest(site([{ c: 1, phi: 20, gamma: 18 }], { ground: [[0, 10], [50, 10.2]] })), null));
test('fewer points for a drawn line, close to it', () => {
  const p = []; for (let x = 0; x <= 60; x += 0.25) p.push([x, x < 20 ? 5 : x < 35 ? 5 + (x - 20) * 0.8 : 17]);
  const q = Core.simplify(p); assert.ok(q.length < 8, String(q.length));
  for (const [x, y] of p) near(Core.heightAt(q, x), y, 0.2);
});
test('a steep scar left by a slide, with the ground soaked, still gives a result', () => {
  const ground = [[0, 6.9], [1.5, 8.1], [5.5, 8.8], [31.5, 12], [34, 14.9], [36, 18.4], [37, 19.1], [60, 20.4]], s = Core.section({ width: 60, ground, soils: [{ c: 10, phi: 28, gamma: 18.5 }, { c: 13, phi: 24, gamma: 20 }], lines: [[[0, 10], [60, 12]]], load: null });
  s.h = Core.water(s, { left: 10, right: 16, rain: 0.42 }); const w = Core.weakest(s); assert.ok(w && w.F > 0.2 && w.F < 1.2, String(w?.F));
});
