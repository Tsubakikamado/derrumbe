// The fall itself: earth as thousands of grains on a grid (material point method, MLS-MPM, with Drucker-Prager
// plasticity, after Klar and others 2016 and Hu and others 2018). It is there to be seen. The analysis says
// whether the slope fails; this does not predict how far a real one would travel.
(function (root) {
  'use strict';
  class Slide {
    // floor(x): what stays still. grains: [{ x, y, kind }]. kinds: [{ phi, c }] once the soil is broken.
    constructor({ width, height, floor, grains, kinds, size = 0.5 }) {
      this.d = size; this.nx = Math.ceil(width / size) + 1; this.ny = Math.ceil(height / size) + 3; this.width = width;
      const n = this.n = grains.length, N = this.nx * this.ny;
      this.x = Float64Array.from(grains, (g) => g.x); this.y = Float64Array.from(grains, (g) => g.y); this.kind = Uint8Array.from(grains, (g) => g.kind);
      this.vx = new Float64Array(n); this.vy = new Float64Array(n);
      this.C = new Float64Array(n * 4); this.F = new Float64Array(n * 4); this.J = new Float64Array(n);
      for (let i = 0; i < n; i++) { this.F[i * 4] = this.F[i * 4 + 3] = 1; }
      this.gm = new Float64Array(N); this.gx = new Float64Array(N); this.gy = new Float64Array(N);
      const E = 4e6, nu = 0.25, rho = 1900;
      this.mu = E / (2 * (1 + nu)); this.la = E * nu / ((1 + nu) * (1 - 2 * nu)); this.vol = size * size / 4; this.mass = rho * this.vol;
      this.dt = 0.45 * size / (Math.sqrt(E / rho) * 1.15 + 14);
      this.kinds = kinds.map(({ phi, c }) => { const s = Math.sin(phi * Math.PI / 180); return { a: Math.sqrt(2 / 3) * 2 * s / (3 - s), k: c * 1000 * Math.SQRT2 / (2 * this.mu), t: phi > 1 ? Math.min(0.002, c * 1000 / (Math.tan(phi * Math.PI / 180) * 2 * (this.la + this.mu)) * 0.5) : 0.0008, f: Math.max(0.12, Math.tan(phi * Math.PI / 180)) }; });
      // which nodes are inside the still ground, and which way is out of it
      this.solid = new Uint8Array(N); this.nX = new Float64Array(this.nx); this.nY = new Float64Array(this.nx);
      for (let i = 0; i < this.nx; i++) { const x = i * size, s = (floor(Math.min(width, x + size / 2)) - floor(Math.max(0, x - size / 2))) / size, l = Math.hypot(1, s); this.nX[i] = -s / l; this.nY[i] = 1 / l; const f = floor(Math.min(width, x)); for (let j = 0; j < this.ny; j++) this.solid[i * this.ny + j] = j * size <= f ? 1 : 0; }
      this.floor = floor; this.time = 0; this.speed = 0;
      this.w = new Float64Array(6);
    }
    step() {
      const { d, nx, ny, n, x, y, vx, vy, C, F, J, gm, gx, gy, mu, la, vol, mass, dt, w, kind, kinds } = this, inv = 1 / d, D = 4 * inv * inv;
      gm.fill(0); gx.fill(0); gy.fill(0);
      for (let p = 0; p < n; p++) {
        const q = p * 4, px = x[p] * inv, py = y[p] * inv, i0 = Math.floor(px - 0.5), j0 = Math.floor(py - 0.5), fx = px - i0, fy = py - j0;
        w[0] = 0.5 * (1.5 - fx) ** 2; w[1] = 0.75 - (fx - 1) ** 2; w[2] = 0.5 * (fx - 0.5) ** 2; w[3] = 0.5 * (1.5 - fy) ** 2; w[4] = 0.75 - (fy - 1) ** 2; w[5] = 0.5 * (fy - 0.5) ** 2;
        // stretch since the last step
        const c0 = 1 + dt * C[q], c1 = dt * C[q + 1], c2 = dt * C[q + 2], c3 = 1 + dt * C[q + 3];
        let a = c0 * F[q] + c1 * F[q + 2], b = c0 * F[q + 1] + c1 * F[q + 3], c = c2 * F[q] + c3 * F[q + 2], e = c2 * F[q + 1] + c3 * F[q + 3];
        // singular values: F = U diag(s0, s1) Vt
        const E0 = (a + e) / 2, F0 = (a - e) / 2, G0 = (c + b) / 2, H0 = (c - b) / 2, Q = Math.hypot(E0, H0), R = Math.hypot(F0, G0), a1 = Math.atan2(G0, F0), a2 = Math.atan2(H0, E0), th = (a2 - a1) / 2, ph = (a2 + a1) / 2;
        const s0 = Math.max(0.05, Q + R), s1 = Math.max(0.05, Math.abs(Q - R)), cu = Math.cos(ph), su = Math.sin(ph), cv = Math.cos(th), sv = Math.sin(th);
        let e0 = Math.log(s0), e1 = Math.log(s1);
        const K = kinds[kind[p]], extra = J[p] / 2;
        e0 += extra; e1 += extra;
        const tr = e0 + e1 - K.t, m = (e0 + e1) / 2, dev = Math.SQRT1_2 * Math.abs(e0 - e1);
        let n0 = e0, n1 = e1;
        if (tr >= 0) { n0 = n1 = K.t / 2; J[p] = Math.min(0.12, tr); } // pulled apart: no stress until it is pressed together again
        else {
          J[p] = 0;
          const limit = K.k - (la + mu) / mu * tr * K.a, over = dev - limit;
          if (over > 0) { const keep = dev > 1e-12 ? limit / dev : 0; n0 = m + (e0 - m) * keep; n1 = m + (e1 - m) * keep; }
        }
        const x0 = Math.exp(n0), x1 = Math.exp(n1);
        F[q] = cu * x0 * cv - su * x1 * sv; F[q + 1] = -cu * x0 * sv - su * x1 * cv; F[q + 2] = su * x0 * cv + cu * x1 * sv; F[q + 3] = -su * x0 * sv + cu * x1 * cv;
        // stress along the same directions (Kirchhoff)
        const t0 = 2 * mu * n0 + la * (n0 + n1), t1 = 2 * mu * n1 + la * (n0 + n1), k = -dt * vol * D;
        const sxx = (t0 * cu * cu + t1 * su * su) * k + mass * C[q], sxy = (t0 - t1) * cu * su * k, syx = sxy + mass * C[q + 2], sXY = sxy + mass * C[q + 1], syy = (t0 * su * su + t1 * cu * cu) * k + mass * C[q + 3];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
          const at = (i0 + i) * ny + j0 + j, ww = w[i] * w[3 + j], rx = (i - fx) * d, ry = (j - fy) * d;
          gm[at] += ww * mass; gx[at] += ww * (mass * vx[p] + sxx * rx + sXY * ry); gy[at] += ww * (mass * vy[p] + syx * rx + syy * ry);
        }
      }
      const rub = this.kinds.reduce((s, k) => Math.min(s, k.f), 1);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const at = i * ny + j, m = gm[at];
        if (!m) continue;
        let u = gx[at] / m, v = gy[at] / m - 9.81 * dt;
        if (this.solid[at]) { const X = this.nX[i], Y = this.nY[i], out = u * X + v * Y; if (out < 0) { let a = u - out * X, b = v - out * Y; const l = Math.hypot(a, b), keep = l > 1e-9 ? Math.max(0, l + out * rub) / l : 0; u = a * keep; v = b * keep; } }
        if (i < 3 && u < 0 || i > nx - 4 && u > 0) u = 0;
        if (j < 2 && v < 0) v = 0;
        gx[at] = u; gy[at] = v;
      }
      let sum = 0;
      for (let p = 0; p < n; p++) {
        const q = p * 4, px = x[p] * inv, py = y[p] * inv, i0 = Math.floor(px - 0.5), j0 = Math.floor(py - 0.5), fx = px - i0, fy = py - j0;
        w[0] = 0.5 * (1.5 - fx) ** 2; w[1] = 0.75 - (fx - 1) ** 2; w[2] = 0.5 * (fx - 0.5) ** 2; w[3] = 0.5 * (1.5 - fy) ** 2; w[4] = 0.75 - (fy - 1) ** 2; w[5] = 0.5 * (fy - 0.5) ** 2;
        let u = 0, v = 0, a = 0, b = 0, c = 0, e = 0;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const at = (i0 + i) * ny + j0 + j, ww = w[i] * w[3 + j], U = gx[at] * ww, V = gy[at] * ww, rx = i - fx, ry = j - fy; u += U; v += V; a += U * rx; b += U * ry; c += V * rx; e += V * ry; }
        vx[p] = u * 0.9992; vy[p] = v * 0.9992; const s = 4 * inv; C[q] = a * s; C[q + 1] = b * s; C[q + 2] = c * s; C[q + 3] = e * s;
        x[p] = Math.min(this.width - 1.2, Math.max(1.2, x[p] + u * dt)); y[p] = Math.max(d * 1.1, Math.min((ny - 4) * d, y[p] + v * dt));
        sum += u * u + v * v;
      }
      this.time += dt; this.speed = n ? Math.sqrt(sum / n) : 0;
    }
    // Shape of the ground once it has stopped: heights at `count` + 1 places.
    surface(count) {
      const w = this.width / count, top = new Float64Array(count + 1), bins = Array.from({ length: count + 1 }, () => []);
      for (let p = 0; p < this.n; p++) { const i = Math.round(this.x[p] / w); if (i >= 0 && i <= count) bins[i].push(this.y[p]); }
      for (let i = 0; i <= count; i++) { const f = this.floor(i * w), b = bins[i].filter((v) => v > f).sort((a, c) => a - c); top[i] = b.length > 1 ? Math.max(f, b[Math.floor(b.length * 0.97)] + this.d / 5) : f; }
      return top;
    }
  }
  root.Slide = Slide;
})(typeof module === 'object' && module.exports ? module.exports : window);
