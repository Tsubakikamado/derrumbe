// Draws the section. World units are metres, x to the right and y up.
(function (root) {
  'use strict';
  const SOIL = { sand: ['#e3c17a', '#a97f36'], gravel: ['#bdb09c', '#75695a'], silt: ['#cfa570', '#8a6433'], clay: ['#b9714d', '#7a3f25'], soft: ['#83939a', '#4d5d66'], rock: ['#9a9184', '#5e564c'] };
  const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const TREES = [[3.2, 1.5], [6.1, 1.1], [37.5, 1.25], [44.2, 1.6], [49.8, 1.2], [53.4, 1.7], [57.1, 1.3]];

  class View {
    constructor(canvas, width) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.width = width; this.patterns = new Map(); this.drops = Array.from({ length: 260 }, () => ({ x: Math.random(), y: Math.random(), s: 0.7 + Math.random() * 0.6 })); }
    resize(w, h, dpr) {
      this.w = w; this.h = h; this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      this.k = w / this.width; this.high = h / this.k; this.patterns.clear();
    }
    X(x) { return x * this.k; } Y(y) { return this.h - y * this.k; }
    world(px, py) { return [px / this.k, (this.h - py) / this.k]; }

    // The usual drawing signs: dots for sand, dashes for clay, and so on.
    pattern(kind) {
      let p = this.patterns.get(kind);
      if (p) return p;
      const n = 72, c = document.createElement('canvas'), d = this.dpr; c.width = c.height = n * d;
      const g = c.getContext('2d'), r = seeded(kind.length * 7919 + 11); g.scale(d, d); g.fillStyle = SOIL[kind][0]; g.fillRect(0, 0, n, n); g.strokeStyle = g.fillStyle = SOIL[kind][1]; g.globalAlpha = 0.62; g.lineWidth = 1.2; g.lineCap = 'round';
      const dash = (x, y, l) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); };
      if (kind === 'sand') for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(4 + r() * 64, 4 + r() * 64, 0.7 + r() * 0.5, 0, 7); g.fill(); }
      else if (kind === 'gravel') for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(7 + i * 12 + r() * 4 - 2, 8 + j * 14 + r() * 4, 2.4 + r() * 2, 1.8 + r() * 1.4, r() * 3, 0, 7); g.stroke(); }
      else if (kind === 'silt') for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { const x = 5 + i * 18 + (j % 2) * 8, y = 6 + j * 12; if ((i + j) % 2) dash(x, y, 6); else { g.beginPath(); g.arc(x + 3, y, 1, 0, 7); g.fill(); } }
      else if (kind === 'clay') for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) dash(3 + i * 18 + (j % 2) * 9, 4.5 + j * 9, 9);
      else if (kind === 'soft') for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) dash(2 + i * 36 + (j % 2) * 18, 6 + j * 12, 14);
      else for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x = 6 + i * 14 + (j % 2) * 7, y = 6 + j * 18; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 6); g.lineTo(x + 6, y); g.stroke(); }
      p = this.ctx.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / d)); this.patterns.set(kind, p);
      return p;
    }
    path(f, from = 0, to = this.width, step = this.width / 480) { const c = this.ctx; for (let x = from, first = true; ; x = Math.min(to, x + step)) { if (first) { c.moveTo(this.X(x), this.Y(f(x))); first = false; } else c.lineTo(this.X(x), this.Y(f(x))); if (x >= to) break; } }

    // s: everything there is to show, see app.js
    draw(s, t) {
      const c = this.ctx, { w, h, k } = this;
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f)), rgb = (v) => `rgb(${v})`, grey = Math.min(1, s.rain * 1.6), sky = c.createLinearGradient(0, 0, 0, h * 0.8);
      sky.addColorStop(0, rgb(mix([168, 202, 218], [94, 109, 121], grey))); sky.addColorStop(1, rgb(mix([233, 240, 236], [170, 180, 183], grey)));
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      if (s.shake) c.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      const solid = s.slide ? s.slide.floor : s.top;
      // layers, each painted from its top down
      s.kinds.forEach((kind, i) => { const top = i ? (x) => Math.min(s.lineAt(i - 1, x), solid(x)) : solid; c.beginPath(); this.path(top); c.lineTo(w, h + 9); c.lineTo(0, h + 9); c.closePath(); c.fillStyle = this.pattern(kind); c.fill(); if (i) { c.beginPath(); this.path((x) => Math.min(s.lineAt(i - 1, x), solid(x))); c.strokeStyle = '#1f2a3055'; c.lineWidth = 1.2; c.stroke(); } });
      // water in the ground
      if (!s.slide) {
        c.beginPath(); this.path(s.water); c.lineTo(w, h + 9); c.lineTo(0, h + 9); c.closePath(); c.fillStyle = '#1767a81f'; c.fill();
        c.beginPath(); this.path(s.water); c.strokeStyle = '#1561a3'; c.lineWidth = 2; c.setLineDash([9, 5]); c.stroke(); c.setLineDash([]);
        const wx = this.X(this.width * 0.9), wy = this.Y(s.water(this.width * 0.9)); c.fillStyle = '#1561a3'; c.beginPath(); c.moveTo(wx - 7, wy - 12); c.lineTo(wx + 7, wy - 12); c.lineTo(wx, wy - 1); c.fill();
      }
      const r = s.result;
      if (r && !s.slide) {
        const arc = (x) => r.c.cy - Math.sqrt(Math.max(0, r.c.r ** 2 - (x - r.c.cx) ** 2)), bad = r.F < 1;
        c.beginPath(); this.path(arc, r.x1, r.x2, 0.15); for (let x = r.x2; x > r.x1; x -= 0.15) c.lineTo(this.X(x), this.Y(s.top(x))); c.closePath(); c.fillStyle = bad ? '#c8321f55' : r.F < 1.3 ? '#c8321f2e' : '#ffffff26'; c.fill();
        if (s.slices) { c.strokeStyle = '#1f2a3088'; c.lineWidth = 1; for (const q of r.slices) { c.beginPath(); c.moveTo(this.X(q.x + q.b / 2), this.Y(s.top(q.x + q.b / 2))); c.lineTo(this.X(q.x + q.b / 2), this.Y(arc(Math.min(r.x2, q.x + q.b / 2)))); c.stroke(); }
          for (let i = 1; i < r.slices.length; i += 3) { const q = r.slices[i], l = Math.min(3.4, q.W / 60) * k, x = this.X(q.x), y = this.Y(q.y); c.strokeStyle = c.fillStyle = '#1f2a30'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y - l - 4); c.lineTo(x, y - 6); c.stroke(); c.beginPath(); c.moveTo(x - 3.5, y - 8); c.lineTo(x + 3.5, y - 8); c.lineTo(x, y - 1); c.fill(); if (q.u > 1) { const u = Math.min(2.6, q.u / 40) * k; c.strokeStyle = '#1561a3'; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + q.sin * u, y + q.cos * u); c.stroke(); } } }
        c.beginPath(); this.path(arc, r.x1, r.x2, 0.15); c.strokeStyle = '#fff'; c.lineWidth = 5.5; c.stroke(); c.strokeStyle = '#c8321f'; c.lineWidth = 3; c.stroke();
      }
      // surface
      c.lineJoin = 'round'; c.beginPath(); this.path(solid);
      c.strokeStyle = '#3d3a2c'; c.lineWidth = 2; c.stroke();
      if (!s.slide) { c.beginPath(); this.path((x) => s.top(x) + 1.6 / k); c.strokeStyle = '#5d7f3a'; c.lineWidth = 4; c.stroke(); }
      else for (const [a, b] of s.slide.kept) { c.beginPath(); this.path((x) => solid(x) + 1.6 / k, a, b); c.strokeStyle = '#5d7f3a'; c.lineWidth = 4; c.stroke(); }
      if (s.drain) { const [[a, b], [e, f]] = s.drain; c.lineCap = 'round'; c.strokeStyle = '#1f2a30'; c.lineWidth = 7; c.beginPath(); c.moveTo(this.X(a), this.Y(b)); c.lineTo(this.X(e), this.Y(f)); c.stroke(); c.strokeStyle = '#cfe6f3'; c.lineWidth = 3.5; c.setLineDash([2, 7]); c.lineDashOffset = -(t * 14 * (e > a ? -1 : 1)) % 9; c.stroke(); c.setLineDash([]); }
      if (s.slide) this.grains(s);
      for (const o of s.things) this.thing(o);
      if (s.rain > 0.01) {
        c.strokeStyle = '#dce8ee'; c.globalAlpha = 0.55; c.lineWidth = 1.2; c.beginPath();
        const n = Math.round(this.drops.length * Math.min(1, 0.15 + s.rain));
        for (let i = 0; i < n; i++) { const d = this.drops[i], y = ((d.y + (s.still ? 0 : t * d.s * 1.5)) % 1) * h, x = ((d.x + (s.still ? 0 : t * 0.05)) % 1) * w, l = 10 + 12 * s.rain; if (this.h - y > s.top(x / k) * k) { c.moveTo(x, y); c.lineTo(x - l * 0.16, y + l); } }
        c.stroke(); c.globalAlpha = 1;
      }
      // scale
      c.fillStyle = '#1f2a30'; c.strokeStyle = '#1f2a30'; c.lineWidth = 1.5; const y0 = h - 16, x0 = 14; c.fillStyle = '#fffffcd9'; c.fillRect(x0 - 7, y0 - 18, 10 * k + 14, 28); c.beginPath(); c.moveTo(x0, y0 - 4); c.lineTo(x0, y0 + 3); c.lineTo(x0 + 10 * k, y0 + 3); c.lineTo(x0 + 10 * k, y0 - 4); c.stroke(); c.fillStyle = '#1f2a30'; c.font = `12px ${this.font}`; c.textAlign = 'center'; c.fillText('10 m', x0 + 5 * k, y0 - 3);
      if (!s.slide) this.handles(s);
    }
    handles(s) {
      const c = this.ctx, dot = ([x, y], r, fill, edge, on) => { c.beginPath(); c.arc(this.X(x), this.Y(y), on ? r + 3 : r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = edge; c.stroke(); };
      for (const q of s.handles) { const on = s.held === q.id || s.near === q.id; if (q.what === 'ground') dot(q.at, 5.5, '#fff', '#1f2a30', on); else if (q.what === 'water') dot(q.at, 7, '#1561a3', '#fff', on); else if (q.what === 'line') dot(q.at, 7, '#f0c33c', '#1f2a30', on); else if (q.what === 'drain') dot(q.at, 6, '#cfe6f3', '#1f2a30', on); }
      if (s.pencil) { c.beginPath(); c.arc(this.X(s.pencil[0]), this.Y(s.pencil[1]), 4, 0, 7); c.fillStyle = '#1f2a30'; c.fill(); }
    }
    grains({ slide, kinds }) {
      const c = this.ctx, r = Math.max(1.6, 0.2 * this.k), { sim, shade } = slide;
      for (let g = 0; g < kinds.length * 3 + 1; g++) {
        const grass = g === kinds.length * 3, kind = kinds[Math.floor(g / 3)];
        c.beginPath();
        for (let i = 0; i < sim.n; i++) if (shade[i] === g) { const x = this.X(sim.x[i]), y = this.Y(sim.y[i]); c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.3); }
        if (grass) c.fillStyle = '#5d7f3a'; else { const [a, b] = SOIL[kind]; c.fillStyle = [a, `color-mix(in srgb, ${a} 82%, ${b})`, `color-mix(in srgb, ${a} 90%, white)`][g % 3]; }
        c.fill();
      }
    }
    // a building or a tree, standing on a point of the ground and leaning with it
    thing({ what, x, y, lean, size, floors }) {
      const c = this.ctx, k = this.k; c.save(); c.translate(this.X(x), this.Y(y)); c.rotate(-lean);
      if (what === 'tree') { const u = size * k; c.fillStyle = '#5b4630'; c.fillRect(-0.08 * u, -0.9 * u, 0.16 * u, 0.95 * u); c.fillStyle = '#46662f'; for (const [a, b, r] of [[0, -1.6, 0.85], [-0.55, -1.2, 0.55], [0.55, -1.15, 0.55]]) { c.beginPath(); c.arc(a * u, b * u, r * u, 0, 7); c.fill(); } }
      else {
        const w = 8 * k, f = 2.5 * k, h = floors * f; c.fillStyle = '#4a5054'; c.fillRect(-w / 2 - 2, -3, w + 4, 0.5 * k + 3); c.fillStyle = '#f3efe4'; c.fillRect(-w / 2, -h, w, h); c.strokeStyle = '#1f2a30'; c.lineWidth = 1.5; c.strokeRect(-w / 2, -h, w, h); c.fillStyle = '#a03d2b'; c.fillRect(-w / 2 - 3, -h - 0.35 * k, w + 6, 0.4 * k);
        c.fillStyle = '#50758a'; for (let i = 0; i < floors; i++) for (let j = 0; j < 4; j++) { if (i === 0 && j === 1) { c.fillStyle = '#6b4a2f'; c.fillRect(-w / 2 + w * 0.29, -f * 0.8, w * 0.12, f * 0.8); c.fillStyle = '#50758a'; } else c.fillRect(-w / 2 + w * (0.08 + j * 0.23), -h + (floors - 1 - i) * f + f * 0.26, w * 0.14, f * 0.42); }
      }
      c.restore();
    }
  }
  root.View = View; root.View.TREES = TREES;
})(window);
