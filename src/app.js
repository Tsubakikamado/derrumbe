(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), { Core, Slide, View, Words } = window;
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k in e) e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e; };
  const WIDE = 60, HIGH = 36, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n, clone = (o) => JSON.parse(JSON.stringify(o));
  const SOILS = { sand: [0, 33, 18], gravel: [0, 38, 20], silt: [5, 28, 18.5], clay: [15, 24, 20], soft: [20, 0, 17], rock: [60, 35, 23] };
  const soil = (kind) => ({ kind, c: SOILS[kind][0], phi: SOILS[kind][1], gamma: SOILS[kind][2] });
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- sites ----
  const base = { ground: [], lines: [], soils: [], water: [3, 7], rain: 0, drain: null, floors: 0, house: 40, trees: true };
  const EXAMPLES = {
    cut: { ground: [[0, 7], [16, 7], [33, 19], [60, 20.5]], soils: [{ ...soil('silt'), c: 10 }, { ...soil('clay'), c: 13 }], lines: [[10, 12]], water: [5, 11], floors: 2, house: 36.5 },
    weak: { ground: [[0, 8], [14, 8.4], [37, 18], [46, 19.5], [60, 20.5]], soils: [{ ...soil('silt'), c: 9 }, { ...soil('soft'), c: 28 }, soil('rock')], lines: [[7, 12.5], [4, 9]], water: [6, 11], floors: 1, house: 43 },
    bank: { ground: [[0, 11], [17, 11], [25.5, 17], [34.5, 17], [43, 11], [60, 11]], soils: [{ ...soil('gravel'), c: 2 }, { ...soil('soft'), c: 30 }, soil('rock')], lines: [[11, 11], [3, 3]], water: [10, 10], floors: 0, house: 30, trees: false },
    sand: { ground: [[0, 6], [13, 6], [30, 15], [47, 6], [60, 6]], soils: [soil('sand')], lines: [], water: [2, 2], floors: 0, house: 30, trees: false },
  };
  function read(raw) { // a site from a link, without trusting it
    const r = raw && typeof raw === 'object' ? raw : {}, num = (v, a, b, d) => (Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, b) : d);
    const ground = (Array.isArray(r.ground) ? r.ground : []).slice(0, 200).filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([x, y]) => [clamp(x, 0, WIDE), clamp(y, 1, HIGH - 5)]).sort((a, b) => a[0] - b[0]);
    if (ground.length < 2) return null;
    ground[0][0] = 0; ground[ground.length - 1][0] = WIDE;
    const soils = (Array.isArray(r.soils) ? r.soils : []).slice(0, 3).map((s) => { const kind = SOILS[s?.kind] ? s.kind : 'clay', d = SOILS[kind]; return { kind, c: num(s?.c, 0, 500, d[0]), phi: num(s?.phi, 0, 50, d[1]), gamma: num(s?.gamma, 10, 28, d[2]) }; });
    if (!soils.length) soils.push(soil('clay'));
    const lines = soils.slice(1).map((_, i) => [0, 1].map((k) => num(r.lines?.[i]?.[k], 0, HIGH - 5, 6 - i * 3)));
    const d = r.drain, drain = Array.isArray(d) && d.length === 2 && d.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) ? d.map(([x, y]) => [clamp(x, 0, WIDE), clamp(y, 0, HIGH)]).sort((a, b) => a[0] - b[0]) : null;
    return { ground, soils, lines, water: [0, 1].map((k) => num(r.water?.[k], 0, HIGH - 5, 3)), rain: num(r.rain, 0, 1, 0), drain, floors: Math.round(num(r.floors, 0, 8, 0)), house: num(r.house, 4, WIDE - 4, 40), trees: r.trees !== false, bare: Array.isArray(r.bare) ? [num(r.bare[0], 0, WIDE, 0), num(r.bare[1], 0, WIDE, 0)] : null };
  }
  const pack = (s) => btoa(unescape(encodeURIComponent(JSON.stringify(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unpack = (t) => { try { return read(JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))))); } catch { return null; } };

  let site = unpack(location.hash.slice(1)) || read({ ...base, ...clone(EXAMPLES.cut) }), past = [];
  let lang = null; try { lang = localStorage.getItem('derrumbe-lang'); } catch { /* fine */ }
  if (!Words[lang]) lang = /^(es|ca|gl|eu)/i.test(navigator.language) ? 'es' : 'en';
  const w = () => Words[lang], fmt = (v, n = 2) => (v > 9.95 ? '> 10' : v.toFixed(n).replace('.', lang === 'es' ? ',' : '.'));

  // ---- analysis ----
  const view = new View($('earth'), WIDE);
  let sec = null, level = null, target = null, result = null, slide = null, before = null, waiting = 0, slices = false, auto = true, dirty = true, lastRun = 0;
  const lineAt = (i, x) => { const [a, b] = site.lines[i]; return a + (b - a) * x / WIDE; };
  const look = (a, x) => { const t = clamp(x / WIDE, 0, 1) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(t)); return a[i] + (a[i + 1] - a[i]) * (t - i); };
  // Thin skins of loose soil are left out: they always slip first, and hide the slide that matters.
  const skin = () => clamp((Math.max(...sec.g) - Math.min(...sec.g)) * 0.13, 0.5, 1.8);
  function analyse(jump) {
    sec = Core.section({ width: WIDE, ground: site.ground, soils: site.soils, lines: site.lines.map(([a, b]) => [[0, a], [WIDE, b]]), load: site.floors ? { x: site.house, width: 8, q: 12 * site.floors } : null });
    if (site.drain) for (const p of site.drain) p[1] = round(Math.max(0.2, Math.min(p[1], look(sec.g, p[0]) - 0.1))); // the ground may have been drawn again
    target = Core.water(sec, { left: site.water[0] + site.rain * 5, right: site.water[1] + site.rain * 5, rain: site.rain ** 1.5 * 0.42, drain: site.drain });
    if (!level || jump) level = target.slice(); else for (let i = 0; i < level.length; i++) level[i] = Math.min(level[i], sec.g[i]);
    sec.h = level; result = Core.weakest(sec, { minThick: skin() }); lastRun = performance.now(); dirty = false; gauge();
  }
  function gauge() {
    const r = result, state = !r ? 'none' : r.F < 1 ? 'fall' : r.F < 1.15 ? 'edge' : r.F < 1.5 ? 'thin' : 'safe', most = r ? Math.max(r.drive, Math.min(r.hold, r.drive * 2)) : 1;
    $('gauge').dataset.s = state; $('fvalue').textContent = r ? fmt(r.F) : '–'; $('fstate').textContent = r ? w().states[state] : w().none;
    $('push').style.width = r ? `${r.drive / most * 100}%` : 0; $('hold').style.width = r ? `${Math.min(1, r.hold / most) * 100}%` : 0;
    $('earth').setAttribute('aria-label', r ? w().canvas(fmt(r.F)) : w().none);
  }

  // ---- things standing on the ground ----
  const groundAt = (x) => (slide ? slide.floor(x) : look(sec.g, x));
  const steep = (x) => Math.atan((look(sec.g, x + 0.6) - look(sec.g, x - 0.6)) / 1.2);
  const trees = () => (site.trees ? View.TREES.filter(([x]) => !(site.bare && x > site.bare[0] && x < site.bare[1]) && Math.abs(steep(x)) < 0.5 && !(site.floors && Math.abs(x - site.house) < 5.5)) : []);
  function things() {
    if (slide) return slide.things.map((o) => { const [a, b] = o.feet.map((f) => (f.grains ? f.grains.reduce((s, i) => [s[0] + slide.sim.x[i] / f.grains.length, s[1] + slide.sim.y[i] / f.grains.length], [f.dx, f.dy]) : f.at)); return { ...o, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, lean: Math.atan2(b[1] - a[1], b[0] - a[0]) }; });
    const list = trees().map(([x, size]) => ({ what: 'tree', x, y: groundAt(x), lean: 0, size }));
    if (site.floors) { const y = Math.max(groundAt(site.house - 4), groundAt(site.house), groundAt(site.house + 4)); list.push({ what: 'house', x: site.house, y: Math.min(y, groundAt(site.house) + 0.4), lean: 0, floors: site.floors }); }
    return list;
  }

  // ---- the fall ----
  function fall() {
    const r = result, arc = (x) => r.c.cy - Math.sqrt(Math.max(0, r.c.r ** 2 - (x - r.c.cx) ** 2)), ground = sec.g.slice(), inside = (x) => x > r.x1 && x < r.x2;
    const floor = (x) => (inside(x) ? Math.min(look(ground, x), arc(x)) : look(ground, x)), grains = [], shade = [], rnd = (n) => Math.floor(Math.random() * n), gap = 0.25;
    for (let x = r.x1 + gap / 2; x < r.x2; x += gap) { const top = look(ground, x); for (let y = Math.max(0.6, arc(x) + gap * 0.4); y < top; y += gap) { let k = 0; while (k < site.soils.length - 1 && y < lineAt(k, x)) k++; grains.push({ x: x + (Math.random() - 0.5) * 0.05, y, kind: k }); shade.push(top - y < 0.32 ? site.soils.length * 3 : k * 3 + rnd(3)); } }
    const wet = r.slices.reduce((s, q) => s + Math.min(1, q.u * q.b / q.W), 0) / r.slices.length; // water takes away friction
    const kinds = site.soils.map((s) => ({ phi: Math.max(s.phi ? 7 : 3, Math.atan(Math.tan(s.phi * Math.PI / 180) * (1 - wet) * 0.82) * 180 / Math.PI), c: s.c * (s.phi ? 0.25 : 0.35) }));
    const sim = new Slide({ width: WIDE, height: HIGH, floor, grains, kinds });
    const foot = (x) => { const y = look(ground, x); if (!inside(x)) return { at: [x, y] }; const near = grains.map((g, i) => [(g.x - x) ** 2 + (g.y - y) ** 2, i]).sort((a, b) => a[0] - b[0]).slice(0, 7).map((n) => n[1]); if (!near.length) return { at: [x, y] }; const m = near.reduce((s, i) => [s[0] + grains[i].x / near.length, s[1] + grains[i].y / near.length], [0, 0]); return { grains: near, dx: x - m[0], dy: y - m[1] }; };
    const list = things().map((o) => ({ ...o, feet: o.what === 'tree' ? [foot(o.x - 0.5), foot(o.x + 0.5)] : [foot(o.x - 3.6), foot(o.x + 3.6)] }));
    before = clone(site); before.level = level.slice();
    slide = { sim, shade, floor, things: list, kept: [[0, r.x1], [r.x2, WIDE]], F: r.F, area: grains.length * gap * gap, weight: r.slices.reduce((s, q) => s + q.W, 0) / 9.81, calm: 0, over: false, clock: 0, moved: list.some((o) => o.what === 'house' && o.feet.some((f) => f.grains)) };
    panel();
  }
  function stepSlide(dt) {
    if (slide.over) return;
    if (still.matches) { while (slide.sim.time < 4 && slide.sim.n) slide.sim.step(); slide.over = true; } else {
      slide.clock = Math.min(slide.sim.time + 0.05, slide.clock + dt); const t = performance.now();
      while (slide.sim.time < slide.clock && performance.now() - t < 26) slide.sim.step();
      slide.clock = Math.min(slide.clock, slide.sim.time + 0.02);
      slide.calm = slide.sim.speed < 0.22 && slide.sim.time > 1.2 ? slide.calm + dt : 0;
      if (slide.calm > 0.5 || slide.sim.time > 9) slide.over = true;
    }
    if (slide.over) { $('fellf').textContent = w().fell(fmt(slide.F)); $('fellhow').textContent = w().fellHow(Math.round(slide.area), Math.round(slide.weight)); $('fell').hidden = false; }
  }
  function goBack() { const b = before; slide = null; waiting = 0; $('fell').hidden = true; level = b.level; delete b.level; site = b; auto = false; dirty = true; panel(); }
  function goOn() {
    const s = slide.sim.surface(120), pts = []; for (let i = 0; i <= 120; i++) pts.push([i / 2, clamp(i > 0 && i < 120 ? (s[i - 1] + 2 * s[i] + s[i + 1]) / 4 : s[i], 1, HIGH - 5)]);
    remember(before); if (slide.moved) site.floors = 0;
    const touched = pts.map(([x, y]) => [x, y]).filter(([x, y]) => Math.abs(y - look(sec.g, x)) > 0.25).map(([x]) => x); if (touched.length) site.bare = [Math.min(site.bare?.[0] ?? 99, touched[0] - 0.8), Math.max(site.bare?.[1] ?? 0, touched[touched.length - 1] + 0.8)];
    site.ground = Core.simplify(pts, 0.28).map(([x, y]) => [x, round(y)]); slide = null; waiting = 0; $('fell').hidden = true; dirty = true; analyse(true); saved(); panel();
  }
  const reset = () => { slide = null; waiting = 0; $('fell').hidden = true; };

  // ---- changing things with the mouse ----
  function remember(s = site) { const c = clone(s); delete c.level; past.push(c); if (past.length > 60) past.shift(); }
  let hashTimer = 0; function saved() { clearTimeout(hashTimer); hashTimer = setTimeout(() => { try { history.replaceState(null, '', `#${pack(site)}`); } catch { /* a sandbox */ } }, 400); }
  function undo() { if (!past.length || slide && !slide.over) return; reset(); site = past.pop(); level = null; analyse(true); saved(); panel(); }
  let held = null, near = null, pencil = null, stroke = null;
  function handles() {
    const list = site.ground.map((at, i) => ({ id: `g${i}`, what: 'ground', i, at }));
    site.lines.forEach((_, i) => [1.2, WIDE - 1.2].forEach((x, k) => { const y = lineAt(i, x); if (y < look(sec.g, x) - 0.2) list.push({ id: `l${i}${k}`, what: 'line', i, k, at: [x, y] }); }));
    [3.2, WIDE - 3.2].forEach((x, k) => list.push({ id: `w${k}`, what: 'water', k, at: [x, look(level, x)] }));
    if (site.drain) site.drain.forEach((at, k) => list.push({ id: `d${k}`, what: 'drain', k, at }));
    return list;
  }
  function find(px, py, reach) {
    let best = null, d0 = reach;
    for (const q of handles()) { const d = Math.hypot(view.X(q.at[0]) - px, view.Y(q.at[1]) - py) - (q.what === 'ground' ? 0 : 3); if (d < d0) { d0 = d; best = q; } }
    if (best) return best;
    const [x, y] = view.world(px, py), g = look(sec.g, site.house);
    return site.floors && Math.abs(x - site.house) < 4.2 && y > g - 0.5 && y < g + site.floors * 2.5 + 0.6 ? { id: 'house', what: 'house', off: x - site.house } : null;
  }
  const spot = (e) => { const b = $('earth').getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  $('earth').addEventListener('pointerdown', (e) => {
    if (e.button || slide) return;
    const [px, py] = spot(e); held = find(px, py, e.pointerType === 'mouse' ? 13 : 24);
    remember(); $('earth').setPointerCapture(e.pointerId); waiting = 0;
    if (!held) { const [x, y] = view.world(px, py); stroke = { h: Float64Array.from({ length: 241 }, (_, i) => Core.heightAt(site.ground, i / 4)), last: [x, clamp(y, 1, HIGH - 5)], done: false, from: [px, py] }; pencil = stroke.last; }
  });
  $('earth').addEventListener('pointermove', (e) => {
    const [px, py] = spot(e), [x0, y0] = view.world(px, py), x = clamp(x0, 0, WIDE), y = clamp(y0, 1, HIGH - 5);
    if (slide) { near = null; $('earth').style.cursor = 'default'; return; }
    if (held) {
      if (held.what === 'ground') { const p = site.ground, i = held.i, end = i === 0 || i === p.length - 1; p[i] = [end ? p[i][0] : round(clamp(x, p[i - 1][0] + 0.3, p[i + 1][0] - 0.3)), round(y)]; }
      else if (held.what === 'line') { const q = site.lines[held.i], up = held.i ? site.lines[held.i - 1][held.k] : HIGH, down = site.lines[held.i + 1]?.[held.k] ?? 0; q[held.k] = round(clamp(y0, down, up)); }
      else if (held.what === 'water') { site.water[held.k] = round(clamp(y0 - site.rain * 5, 0, HIGH - 5)); level = null; }
      else if (held.what === 'drain') { const d = site.drain; d[held.k] = [round(held.k ? clamp(x, d[0][0] + 1, WIDE) : clamp(x, 0, d[1][0] - 1)), round(clamp(y0, 0.2, look(sec.g, x)))]; }
      else site.house = round(clamp(x - held.off, 4, WIDE - 4), 1);
      dirty = true;
    } else if (stroke) {
      if (!stroke.done && Math.hypot(px - stroke.from[0], py - stroke.from[1]) < 5) return;
      stroke.done = true; const [a, b] = stroke.last, lo = Math.min(a, x), hi = Math.max(a, x);
      for (let i = Math.max(0, Math.round(lo * 4)); i <= Math.min(240, Math.round(hi * 4)); i++) stroke.h[i] = hi - lo < 0.01 ? y : b + (y - b) * clamp((i / 4 - a) / (x - a), 0, 1);
      stroke.last = pencil = [x, y]; site.ground = Core.simplify(Array.from(stroke.h, (v, i) => [i / 4, v]), 0.02); dirty = true;
    } else { const q = find(px, py, 13); near = q?.id || null; $('earth').style.cursor = q ? (q.what === 'house' ? 'ew-resize' : q.what === 'line' || q.what === 'water' ? 'ns-resize' : 'grab') : 'crosshair'; }
  });
  const drop = () => {
    if (!held && !stroke) return;
    if (stroke?.done) site.ground = Core.simplify(site.ground, 0.16).map(([x, y]) => [round(x), round(y)]);
    if (stroke && !stroke.done) past.pop(); else if (JSON.stringify(past[past.length - 1]) === JSON.stringify(site)) past.pop(); else saved();
    held = stroke = pencil = null; dirty = true; undoState();
  };
  $('earth').addEventListener('pointerup', drop); $('earth').addEventListener('pointercancel', drop);
  $('earth').addEventListener('dblclick', (e) => { if (slide) return; const q = find(...spot(e), 13); if (q?.what === 'ground' && q.i > 0 && q.i < site.ground.length - 1 && site.ground.length > 2) { remember(); site.ground.splice(q.i, 1); near = null; dirty = true; saved(); undoState(); } });
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); undo(); } });

  // ---- the panel ----
  const undoState = () => { const b = $('undo'); if (b) b.disabled = !past.length; };
  function change(f, redraw) { remember(); if (slide) reset(); f(); dirty = true; saved(); if (redraw) panel(); else undoState(); }
  function load(s) { remember(); reset(); site = read({ ...base, ...clone(s) }); level = null; auto = true; analyse(true); saved(); panel(); }
  const RAIN = [0, 0.12, 0.3, 0.55, 1];
  function range(id, name, value, max, say, f) { let first = true; const out = el('output', { htmlFor: id }, say(value)); return el('div', { className: 'slide' }, el('label', { htmlFor: id }, name), out, el('input', { id, type: 'range', min: 0, max, step: 1, value, oninput: (e) => { if (first) { remember(); first = false; } if (slide) { reset(); } out.textContent = say(+e.target.value); f(+e.target.value); dirty = true; saved(); undoState(); }, onchange: () => { first = true; } })); }
  function number(name, id, value, min, max, step, f) { return el('label', { className: 'up' }, name, el('input', { id, type: 'number', min, max, step, value, onchange: (e) => { const v = e.target.value === '' ? value : clamp(+e.target.value, min, max); e.target.value = v; f(v); } })); }
  let own = [12, 45];
  function panel() {
    const t = w(), focus = document.activeElement?.id, top = $('side').scrollTop;
    document.documentElement.lang = lang;
    $('way').textContent = matchMedia('(pointer: coarse)').matches ? t.wayTouch : t.way; $('toy').textContent = t.toy; $('gname').textContent = t.F; $('lpush').textContent = t.push; $('lhold').textContent = t.hold; $('back').textContent = t.back; $('go').textContent = t.go;
    $('side').replaceChildren(
      el('p', { className: 'note strong', style: 'margin:0 0 20px' }, t.warn),
      el('h2', {}, t.change),
      range('rain', t.rain, RAIN.reduce((b, v, i) => (Math.abs(v - site.rain) < Math.abs(RAIN[b] - site.rain) ? i : b), 0), 4, (v) => t.rains[v], (v) => { site.rain = RAIN[v]; }),
      range('floors', t.building, site.floors, 8, t.floors, (v) => { site.floors = v; }),
      el('label', { className: 'check' }, el('input', { id: 'drain', type: 'checkbox', checked: !!site.drain, onchange: (e) => change(() => { site.drain = e.target.checked ? newDrain() : null; }) }), t.drain),
      el('h2', {}, t.try), el('div', { className: 'tries' }, Object.keys(EXAMPLES).map((k) => el('button', { onclick: () => load(EXAMPLES[k]) }, t.examples[k]))),
      el('div', { className: 'own' }, number(t.height, 'ownh', own[0], 2, 22, 0.5, (v) => { own[0] = v; }), number(t.angle, 'owna', own[1], 10, 85, 1, (v) => { own[1] = v; }), el('button', { 'aria-label': `${t.own}: ${t.draw}`, onclick: () => { const [H, a] = own, L = H / Math.tan(a * Math.PI / 180), y = clamp(28 - H, 3, 8), x = clamp(30 - L / 2, 1, 22); load({ ground: x + L < WIDE - 1 ? [[0, y], [x, y], [x + L, y + H], [WIDE, y + H]] : [[0, y], [x, y], [WIDE, y + (WIDE - x) * Math.tan(a * Math.PI / 180)]], soils: [clone(site.soils[0])], lines: [], water: [0, 0], trees: false }); } }, t.draw)),
      el('h2', {}, t.ground),
      ...site.soils.map((s, i) => { const chip = el('span', { className: 'chip', 'aria-hidden': 'true' }); chip.style.background = `url(${swatch(s.kind)})`; return el('div', { className: 'soil' },
        el('div', { className: 'head' }, chip, el('label', { className: 'up' }, t.layer(i, site.soils.length), el('select', { id: `kind${i}`, onchange: (e) => change(() => { site.soils[i] = soil(e.target.value); }, true) }, Object.keys(SOILS).map((k) => el('option', { value: k, selected: k === s.kind }, t.soils[k]))))),
        el('div', { className: 'three' }, number(t.c, `c${i}`, s.c, 0, 500, 1, (v) => change(() => { s.c = v; })), number(t.phi, `phi${i}`, s.phi, 0, 50, 1, (v) => change(() => { s.phi = v; })), number(t.gamma, `gamma${i}`, s.gamma, 10, 28, 0.5, (v) => change(() => { s.gamma = v; }))),
        i ? el('button', { className: 'link', onclick: () => change(() => { site.soils.splice(i, 1); site.lines.splice(i - 1, 1); }, true) }, t.removeLayer) : null); }),
      site.soils.length < 3 ? el('button', { onclick: () => change(() => { const l = site.lines[site.lines.length - 1]; site.lines.push(l ? l.map((v) => round(v * 0.5)) : [0, WIDE].map((x) => round(Core.heightAt(site.ground, x) * 0.5))); site.soils.push(soil(['clay', 'rock', 'soft'].find((k) => !site.soils.some((s) => s.kind === k)))); }, true) }, t.addLayer) : '',
      el('label', { className: 'check', style: 'margin-top:22px' }, el('input', { id: 'show', type: 'checkbox', checked: slices, onchange: (e) => { slices = e.target.checked; } }), t.show),
      el('label', { className: 'check' }, el('input', { id: 'auto', type: 'checkbox', checked: auto, onchange: (e) => { auto = e.target.checked; waiting = 0; } }), t.auto),
      el('div', { className: 'row', style: 'margin-top:8px' }, el('button', { id: 'undo', disabled: !past.length, onclick: undo }, t.undo), el('button', { onclick: share }, t.share), el('button', { id: 'lang', lang: lang === 'es' ? 'en' : 'es', onclick: () => { lang = lang === 'es' ? 'en' : 'es'; try { localStorage.setItem('derrumbe-lang', lang); } catch { /* fine */ } panel(); gauge(); } }, t.lang)),
      el('p', { className: 'note', style: 'margin-top:16px' }, t.hint), el('p', { className: 'note' }, t.method));
    $('side').scrollTop = top; if (focus) $(focus)?.focus({ preventScroll: true });
  }
  const swatches = {}; function swatch(kind) { if (swatches[kind]) return swatches[kind]; const c = document.createElement('canvas'); c.width = c.height = 72; const g = c.getContext('2d'); g.fillStyle = view.pattern(kind); g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(0, 0, 72, 72); return (swatches[kind] = c.toDataURL()); }
  // a drain from the foot of the slope that is most at risk into the hill, as far as there is hill
  function newDrain() {
    const g = (x) => look(sec.g, x); let a = 0, b = WIDE;
    if (result && result.F < 5) { a = result.x1; b = result.x2; } else { let most = 0; for (let x = 0; x + 8 <= WIDE; x += 0.5) { const r = Math.abs(g(x + 8) - g(x)); if (r > most) { most = r; a = x; b = x + 8; } } }
    const up = g(b) > g(a) ? 1 : -1, x = clamp((up > 0 ? a : b) + up * 2, 1, WIDE - 1), y = g(x) - 0.15;
    let end = x + up; while (Math.abs(end - x) < 22 && end + up > 0 && end + up < WIDE && g(end + up) > y + 0.06 * Math.abs(end + up - x) + 0.4) end += up;
    return [[round(x), round(y)], [round(end), round(y + 0.06 * Math.abs(end - x))]].sort((p, q) => p[0] - q[0]);
  }
  function toast(m) { $('toast').textContent = m; $('toast').className = 'on'; setTimeout(() => { $('toast').className = ''; }, 3500); }
  async function share() { clearTimeout(hashTimer); try { history.replaceState(null, '', `#${pack(site)}`); } catch { /* a sandbox */ } try { await navigator.clipboard.writeText(location.href); toast(w().copied); } catch { toast(w().notCopied); } }
  $('back').onclick = goBack; $('go').onclick = goOn;

  // ---- time ----
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (slide) stepSlide(dt);
    else {
      let moving = false;
      if (level && target && !dirty) { const k = 1 - Math.exp(-dt / 1.6); let far = 0; for (let i = 0; i < level.length; i++) { const d = target[i] - level[i]; if (Math.abs(d) > far) far = Math.abs(d); level[i] += d * k; } moving = far > 0.02; }
      if (dirty) analyse(!level); else if (moving && now - lastRun > 90) { result = Core.weakest(sec, { minThick: skin() }); lastRun = now; gauge(); }
      const busy = held || stroke;
      if (result && result.F < 1 && auto && !busy && !moving) { waiting += dt; if (waiting > 0.7) { waiting = 0; fall(); } } else if (result && result.F < 0.97 && auto && !busy) { waiting += dt; if (waiting > 0.9) { waiting = 0; fall(); } } else waiting = 0;
    }
    $('stage').classList.toggle('grey', site.rain > 0.25);
    view.draw({ rain: site.rain, still: still.matches, top: (x) => look(sec.g, x), kinds: site.soils.map((s) => s.kind), lineAt, water: (x) => look(level, x), result, slices, drain: site.drain, slide, things: things(), handles: slide ? [] : handles(), held: held?.id, near, pencil, shake: slide && !slide.over && slide.sim.time < 1.2 && !still.matches ? 5 * (1.2 - slide.sim.time) : 0 }, now / 1000);
  }
  function resize() { const b = $('stage').getBoundingClientRect(); view.resize(b.width, b.height, Math.min(2, devicePixelRatio || 1)); }
  view.font = getComputedStyle(document.body).fontFamily;
  new ResizeObserver(resize).observe($('stage')); resize(); analyse(true); panel(); requestAnimationFrame(frame);
  addEventListener('hashchange', () => { const s = unpack(location.hash.slice(1)); if (s && JSON.stringify(s) !== JSON.stringify(site)) load(s); });
  window.derrumbe = { view, get site() { return site; }, get result() { return result; }, get slide() { return slide; }, load, EXAMPLES };
})();
