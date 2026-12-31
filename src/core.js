// Will the slope hold? Simplified Bishop method over circular surfaces, and the water inside the ground.
// Units are metres, kPa, kN/m³ and degrees. Touches no page, so it can be tested with Node.
(function (root) {
  'use strict';
  const WATER = 9.81, RAD = Math.PI / 180;

  // Height at x of a line of points sorted by x.
  function heightAt(points, x) {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) if (x <= points[i][0]) { const [a, b] = points[i - 1], [c, d] = points[i]; return c === a ? d : b + (d - b) * (x - a) / (c - a); }
    return points[points.length - 1][1];
  }

  // The section cut into thin columns, which is what everything else works with.
  // site: { width, ground: [[x,y]…], lines: [[[x,y]…]…] tops of layer 2, 3…, soils: [{ c, phi, gamma }…], load: { x, width, q } | null }
  function section(site, n = 480) {
    const dx = site.width / n, g = new Float64Array(n + 1), q = new Float64Array(n + 1), h = new Float64Array(n + 1), tops = site.soils.map(() => new Float64Array(n + 1));
    for (let i = 0; i <= n; i++) {
      const x = i * dx;
      g[i] = Math.max(0, heightAt(site.ground, x));
      let above = tops[0][i] = g[i];
      for (let k = 1; k < tops.length; k++) above = tops[k][i] = Math.max(0, Math.min(above, heightAt(site.lines[k - 1], x)));
      if (site.load && Math.abs(x - site.load.x) <= site.load.width / 2) q[i] = site.load.q;
    }
    return { n, dx, g, q, h, tops, width: site.width, soils: site.soils.map((s) => ({ c: s.c, tan: Math.tan(s.phi * RAD), gamma: s.gamma })) };
  }

  // Water table: steady flow over a watertight base (Dupuit), with rain soaking in from above. Where it would come
  // out of the ground, or into a drain, it is held at that height. rain is the inflow divided by the permeability.
  function water(sec, { left, right, rain = 0, drain = null }) {
    const m = 120, d = sec.width / m, top = new Float64Array(m + 1), H = new Float64Array(m + 1), step = sec.n / m;
    for (let i = 0; i <= m; i++) {
      let t = sec.g[Math.round(i * step)];
      const x = i * d;
      if (drain && x >= drain[0][0] && x <= drain[1][0]) t = Math.min(t, Math.max(0, heightAt(drain, x)));
      top[i] = t * t;
    }
    H[0] = Math.min(top[0], left * left); H[m] = Math.min(top[m], right * right);
    for (let i = 1; i < m; i++) H[i] = Math.min(top[i], H[0] + (H[m] - H[0]) * i / m);
    const push = 2 * rain * d * d;
    for (let k = 0; k < 900; k++) {
      let most = 0;
      for (let i = 1; i < m; i++) { const v = Math.min(top[i], Math.max(0, H[i] + 1.93 * ((H[i - 1] + H[i + 1] + push) / 2 - H[i]))), e = Math.abs(v - H[i]); H[i] = v; if (e > most) most = e; }
      if (most < 1e-4) break;
    }
    const h = new Float64Array(sec.n + 1);
    for (let i = 0; i <= sec.n; i++) { const t = i / step, a = Math.min(m - 1, Math.floor(t)); h[i] = Math.min(sec.g[i], Math.sqrt(H[a]) + (Math.sqrt(H[a + 1]) - Math.sqrt(H[a])) * (t - a)); }
    return h;
  }

  // One circle through (x1, y1) and (x2, y2) that dips `sag` below the straight line between them.
  function circle(x1, y1, x2, y2, sag) {
    const dx = x2 - x1, dy = y2 - y1, chord = Math.hypot(dx, dy), r = (chord * chord / 4 + sag * sag) / (2 * sag);
    const nx = -dy / chord, ny = dx / chord, up = ny >= 0 ? 1 : -1;
    return { cx: (x1 + x2) / 2 + up * nx * (r - sag), cy: (y1 + y2) / 2 + up * ny * (r - sag), r };
  }

  // Factor of safety of the ground above a circle between x1 and x2, or null when the circle makes no sense.
  // sec.h is the water table. detail: also give back the slices.
  const S = 100, up = new Float64Array(S), mob = new Float64Array(S), sinA = new Float64Array(S), cosA = new Float64Array(S), tanP = new Float64Array(S);
  function bishop(sec, c, x1, x2, slices = 24, detail = false) {
    const { dx, g, h, q, tops, soils, n } = sec, b = (x2 - x1) / slices, last = soils.length - 1, list = detail ? [] : null;
    let drive = 0, thick = 0, turn = Math.asin(Math.max(-1, Math.min(1, (x1 - c.cx) / c.r)));
    for (let i = 0; i < slices; i++) {
      const x = x1 + (i + 0.5) * b, s = (x - c.cx) / c.r;
      if (s <= -0.985 || s >= 0.985) return null;
      // near the top the arc is almost vertical, so its true length is used instead of width / cosine
      const next = Math.asin(Math.max(-1, Math.min(1, (x1 + (i + 1) * b - c.cx) / c.r))), cs = b / (c.r * (next - turn));
      turn = next;
      const y = c.cy - c.r * Math.sqrt(1 - s * s), t = x / dx, j = t >= n ? n - 1 : Math.floor(t), f = t - j, top = g[j] + (g[j + 1] - g[j]) * f;
      if (y < 0 || y > top + 0.02) return null;
      if (top - y > thick) thick = top - y;
      let w = 0, k = 0, a = top;
      for (; k <= last; k++) { const under = k < last ? tops[k + 1][j] + (tops[k + 1][j + 1] - tops[k + 1][j]) * f : -1; if (under <= y) { w += (a - y) * soils[k].gamma; break; } w += (a - under) * soils[k].gamma; a = under; }
      const soil = soils[k], load = q[Math.round(t)], wt = h[j] + (h[j + 1] - h[j]) * f, u = wt > y ? (wt - y) * WATER : 0, W = (w + load) * b;
      up[i] = soil.c * b + Math.max(0, W - u * b) * soil.tan; tanP[i] = soil.tan; sinA[i] = s; cosA[i] = cs; mob[i] = W * s; drive += W * s;
      if (detail) list.push({ x, b, y, top, W, u, soil: k, sin: s, cos: cs });
    }
    const side = drive >= 0 ? 1 : -1; // + when it slides towards smaller x
    drive *= side;
    if (drive < 1e-6) return null;
    let F = 1.2;
    for (let k = 0; k < 40; k++) {
      let hold = 0;
      for (let i = 0; i < slices; i++) { const m = cosA[i] + side * sinA[i] * tanP[i] / F; hold += up[i] / (m < 0.2 ? 0.2 : m); } // below 0.2 the method breaks down at the toe
      const next = hold / drive, e = Math.abs(next - F);
      F = next;
      if (!(F > 0.02)) return F >= 0 ? { F: 0.02, thick, drive, side, slices: list } : null;
      if (e < 1e-5) break;
    }
    return { F, thick, drive, side, slices: list };
  }

  // The weakest circle. Tries many, then improves the best ones little by little.
  function weakest(sec, { minThick = 0.5, fine = true, from = 0.4, to = sec.width - 0.4 } = {}) {
    const at = (x) => { const t = x / sec.dx, j = Math.min(sec.n - 1, Math.floor(t)); return sec.g[j] + (sec.g[j + 1] - sec.g[j]) * (t - j); };
    const N = 46, xs = [], best = [];
    for (let i = 0; i <= N; i++) xs.push(from + (to - from) * i / N);
    // corners of the ground matter: circles tend to come out at the foot of the slope
    for (let i = 4; i < sec.n - 4; i++) if (i * sec.dx > from && i * sec.dx < to && Math.abs(sec.g[i + 1] - 2 * sec.g[i] + sec.g[i - 1]) > 0.12 * sec.dx) xs.push(i * sec.dx);
    xs.sort((a, b) => a - b);
    const ys = xs.map(at), sags = [0.08, 0.13, 0.18, 0.23, 0.29, 0.36, 0.44];
    const seen = (x1, x2, s, slices) => {
      if (x2 - x1 < 1 || s < 0.02 || s > 0.5 || x1 < from || x2 > to) return null;
      const y1 = at(x1), y2 = at(x2), c = circle(x1, y1, x2, y2, s * Math.hypot(x2 - x1, y2 - y1));
      if (c.cy < Math.max(y1, y2)) return null; // the arc would go past vertical and hang over itself
      const r = bishop(sec, c, x1, x2, slices);
      return r && r.thick >= minThick ? { F: r.F, x1, x2, s, c } : null;
    };
    for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
      const rise = Math.abs(ys[i] - ys[j]), run = xs[j] - xs[i];
      if (run < 1.2 || rise < 0.4 || rise < run * 0.06) continue;
      for (const s of sags) {
        const r = seen(xs[i], xs[j], s, 14);
        if (r && (best.length < 8 || r.F < best[best.length - 1].F)) {
          const twin = best.findIndex((b) => Math.abs(b.x1 - r.x1) < 2.5 && Math.abs(b.x2 - r.x2) < 2.5);
          if (twin >= 0) { if (r.F < best[twin].F) best[twin] = r; } else best.push(r);
          best.sort((a, b) => a.F - b.F);
          if (best.length > 8) best.pop();
        }
      }
    }
    let win = null;
    for (const start of fine ? best.slice(0, 6) : best.slice(0, 1)) {
      let b = seen(start.x1, start.x2, start.s, 40);
      if (!b) continue;
      for (let d = 0.8, e = 0.05; d > 0.02; d /= 2, e /= 2) for (let again = true, k = 0; again && k < 30; k++) {
        again = false;
        for (const [p, q, r] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, -1], [0, 1, -1], [-1, 0, 1], [0, -1, 1], [1, 1, 0], [-1, -1, 0]]) { const t = seen(b.x1 + p * d, b.x2 + q * d, b.s + r * e, 40); if (t && t.F < b.F - 1e-6) { b = t; again = true; } }
      }
      if (!win || b.F < win.F) win = b;
    }
    if (!win) return null;
    const full = bishop(sec, win.c, win.x1, win.x2, 40, true);
    return full && { ...win, ...full, hold: full.F * full.drive };
  }

  // Fewer points for a line drawn by hand, without moving away from it more than `slack`.
  function simplify(points, slack = 0.12) {
    if (points.length < 3) return points;
    const [a, b] = [points[0], points[points.length - 1]];
    let far = 0, at = 0;
    for (let i = 1; i < points.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - points[i][1]) - (a[0] - points[i][0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > far) { far = d; at = i; } }
    return far <= slack ? [a, b] : [...simplify(points.slice(0, at + 1), slack).slice(0, -1), ...simplify(points.slice(at), slack)];
  }

  root.Core = { WATER, heightAt, section, water, circle, bishop, weakest, simplify };
})(typeof module === 'object' && module.exports ? module.exports : window);
