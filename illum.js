/* illum.js: pixel illumination for nim.aesv.io.
   A vine that grows like a plant: a tip winds up by an ever tightening curvature, so a curl can never cross itself.
   It feels the free ground in a distance field, branches where there is room and stops when there is none. */
(() => {
'use strict';
const { PI, cos, sin, min, max, abs, round, sqrt, ceil } = Math, TAU = PI * 2, hyp = (x, y) => sqrt(x * x + y * y);
const rng = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const shuffle = (a, r) => { for (let i = a.length; i > 1;) { const j = r() * i-- | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

/* work is done in slices of about 6 ms from one queue, so growing a vine never holds up the page */
const jobs = []; let timer = 0;
const pump = () => { const end = performance.now() + 5;
  try { while (jobs[0] && performance.now() < end) { const j = jobs[0]; if (j.dead && j.dead() || j.work.next().done) jobs.shift(); } } catch (e) { jobs.shift(); setTimeout(() => { throw e; }); }
  clearTimeout(timer); timer = jobs[0] ? setTimeout(pump) : 0; };
// a vine waits for the next paint; an initial goes to the front of the queue and starts right away
const later = (j, first) => { if (first) { jobs.unshift(j); clearTimeout(timer); timer = setTimeout(pump); return; }
  jobs.push(j); if (timer) return; timer = -1; document.hidden ? setTimeout(pump, 50) : requestAnimationFrame(() => setTimeout(pump)); };

/* sprites: body only, drawn pointing up, then up-right; quarter turns give the other six.
   Rim, highlight (top left) and shadow (bottom right) are cut after turning, so the light never moves.
   g gold, v vein, b B lapis, r red, n green, y w gold specks, p rose */
const ART = {
  leaf4: ['....g....|....g....|...ggg...|.g.ggg.g.|ggggvgggg|.gggvggg.|..ggvgg..|.gg.v.gg.|....g....', '..g....gg|..g...gg.|..gg.gg..|...gggg..|.g.gvgggg|.ggvgg...|..vgg....|.g.gg....|g........'],
  leaf3: ['...g...|...g...|g.ggg.g|gggvggg|.ggvgg.|.g.v.g.|...g...', '.g...gg|.gg.gg.|..gggg.|.gggg..|.gvgggg|.vg..g.|g......'],
  leaf2: ['..g..|g.g.g|ggvgg|.gvg.|..g..', '.g..g|.ggg.|.gvg.|.vggg|g....'],
  leaf1: ['.g.|ggg|.g.', 'g.g|gg.|.gg'],
  blue4: ['....bBb....|...bBBbb...|...bBbbb...|.bb.bbb.bb.|bBBbbybbBBb|bBbbyyybbBb|.bbbbybbbb.|...bb.bb...|..bBb.bBb..|..bbb.bbb..|...b...b...', 0],
  blue3: ['....b....|...bBb...|bb.bbb.bb|bBbbybbBb|.bbyyybb.|..bbybb..|.bBb.bBb.|.bb...bb.', 0],
  blue2: ['...b...|.b.b.b.|bbbybbb|.byyyb.|.bbybb.|bbb.bbb|.b...b.', 0],
  blue1: ['.b.|byb|.b.', 0],
  red4: ['...r...|..rrr..|.rwrrr.|.rrrwr.|rrwrrrr|rrrrrwr|rwrrrrr|.nnnnn.|n..n..n', '......rr|...rrrrr|..rrrwrr|.rwrrrrr|.rrrrwr.|nrrwrrr.|.nrrrr..|.nnnr...|n..nn...'],
  red3: ['...r...|..rwr..|.rrrrr.|.rwrwr.|rrrrrrr|rrwrwrr|.nnnnn.|n..n..n', '....rrr|..rrwrr|.rrrrrr|.rwrwr.|nrrrrr.|.nrwr..|.nn....|n..nn..'],
  red2: ['..r..|.rwr.|rrrrr|rwrwr|nnnnn|..n..', '..rrr|.rwrr|nrrwr|.nrr.|.nn..|n....'],
  red1: ['.r.|rrr|nnn', '.rr|nrr|nn.'],
  dot3: ['ggg|ggg|ggg', 0], dot2: ['gg|gg', 0],
  bud: ['.p.|ppp|npn|.n.', '.pp|npp|nn.']
};
const C = { stem: 1, main: 2, edge: 3, g: 4, G: 5, y: 5, w: 5, v: 6, b: 7, B: 8, r: 9, R: 10, p: 11, n: 12, white: 13, gb: 14, gr: 15, rimG: 16, rimB: 17, rimR: 18 };
const RAD = { leaf4: 5.5, leaf3: 4.5, leaf2: 3.5, leaf1: 2.5, blue4: 6.5, blue3: 5.5, blue2: 4.5, blue1: 2.5, red4: 5.7, red3: 5.3, red2: 4.2, red1: 2.6, bud: 2.6, dot3: 2.5, dot2: 2 };
const SET = { gold: ['leaf4', 'leaf3', 'leaf2', 'leaf1'], blue: ['blue4', 'blue3', 'blue2', 'blue1'], red: ['red4', 'red3', 'red2', 'red1'] };
const cache = {};
// -> [dx, dy, colour]s around the pixel the stem ends on; q: eighth turns clockwise from up
function sprite(name, q) {
  const id = name + q; if (cache[id]) return cache[id];
  const [up, dg] = ART[name], diag = dg && q & 1, k = q >> 1, out = []; let m = (diag ? dg : up).split('|').map(r => [...r]);
  if (dg) for (let i = k; i--;) m = m[0].map((_, x) => m.map(r => r[x] || '.').reverse());
  const h = m.length, w = m[0].length, on = (x, y) => m[y] && m[y][x] && m[y][x] !== '.', rim = name[1] === 'l' ? C.rimB : name[0] === 'r' ? C.rimR : C.rimG;
  const ox = !dg ? w >> 1 : diag ? k < 2 ? -1 : w : [w >> 1, -1, w >> 1, w][k], oy = !dg ? h >> 1 : diag ? k % 3 ? -1 : h : [h, h >> 1, -1, h >> 1][k];
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (on(x, y)) {
    const c = m[y][x], tl = !on(x - 1, y) && !on(x, y - 1), br = !on(x + 1, y) && !on(x, y + 1);
    out.push([x - ox, y - oy, tl && !br && C[c.toUpperCase()] || (c === 'g' && br && !tl ? C.v : C[c])]);
  } else if (!(dg && x === ox && y === oy) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) out.push([x - ox, y - oy, rim]);
  out.cx = (w - 1) / 2 - ox; out.cy = (h - 1) / 2 - oy;
  return cache[id] = out;
}

/* the plant. room(x, y): distance to the edge of the ground; hole: a box with no ground in it; trunks: float paths; c: habit, in px */
function* vine(W, H, room, hole, trunks, rnd, c) {
  const D = new Float32Array(W * H).fill(-9), stems = [], { gap, off } = c, X = new Float64Array(900), Y = X.slice(), A = X.slice(), K = X.slice();
  const rows = (y, e) => { for (; y < e; y++) for (let x = 0; x < W; x++) { if (x === hole[0] && y >= hole[1] && y < hole[3] && (x = hole[2]) >= W) break; D[y * W + x] = room(x, y) + gap - 2; } }, dy = ceil(2e4 / W);
  for (let y = 0; y < H; y += dy) { yield; rows(y, min(H, y + dy)); } yield;
  const at = (x, y) => { x = x + .5 | 0; y = y + .5 | 0; return x < 0 || y < 0 || x >= W || y >= H ? -9 : D[y * W + x]; };
  const stamp = (x, y, r, cap) => { const R = cap + r, x0 = max(0, ceil(x - R)), x1 = min(W - 1, x + R | 0), y1 = min(H - 1, y + R | 0);
    for (let j = max(0, ceil(y - R)); j <= y1; j++) { const v = (j - y) * (j - y); for (let k = j * W + x0, u = x0 - x, e = j * W + x1; k <= e; k++, u++) { const d = sqrt(u * u + v) - r; if (d < D[k]) D[k] = d; } } };
  let cap = c.sizes[0] * .85 + 1;
  const mark = (P, i, e) => { for (; i < e; i++) { const p = P[i]; p[4] = cos(p[2]); p[5] = sin(p[2]); if (i % 3 === 0) stamp(p[0], p[1], 0, i % 12 ? 6.5 : cap); } };
  function* add(s) { stems.push(s); for (let i = 0, n = s.pts.length; i < n; i += 240) { mark(s.pts, i, min(n, i + 240)); yield; } }
  // one shoot from point p, turning to side s, radius R at first; it may be squeezed, up to a point
  const shoot = (p, s, R) => {
    let [x, y, a] = p, k = 1 / R, turn = 0, n = 1; const coil = min(c.coil * .8 + R * .15, R * .55) / TAU, end = max(min(c.eye, R * .45), c.tip || 2.6), far = min(10, R * .8 + 2);
    a += s * (off + rnd() * .2); X[0] = x; Y[0] = y; A[0] = a; K[0] = 0;
    for (; n < 900; n++) {
      let q = k + coil * k * k * k, ok = 0; const ca = cos(a), sa = sin(a);
      for (let f = 0; f < 14 && !ok; f++, q *= 1.07) { ok = 1; const d = s * q * 2, cd = 1 - d * d / 2, sd = d - d * d * d / 6;
        for (let j = 2, u = ca, v = sa, px = x, py = y; j <= far; j += 2) { const t = u * cd - v * sd; v = u * sd + v * cd; u = t; px += u * 2; py += v * 2; if (at(px, py) < min(gap, (n + j) * .55 - 1)) { ok = 0; break; } } }
      if (!ok) break;
      if (turn < 3.6 && q * max(2, R - coil * turn) > 1.45) return;
      k = min(q / 1.07, k * 1.12); turn += k; a += s * k; x += cos(a); y += sin(a); X[n] = x; Y[n] = y; A[n] = a; K[n] = k;
      if (1 / k < end) { n++; break; }
    }
    if (turn < 4.4) return;
    const pts = []; for (let i = 0; i < n; i++) pts.push([X[i], Y[i], A[i], K[i]]);
    return { pts, s, R };
  };
  for (const t of trunks) yield* add({ pts: t.map((p, i) => { const q = t[min(i + 1, t.length - 1)], o = t[max(i - 1, 0)]; return [p[0], p[1], Math.atan2(q[1] - o[1], q[0] - o[0]), 0]; }), s: 0, main: 1 });
  const cl = cos(off + .1), sl = sin(off + .1);
  const sprout = (q, R) => { const s = stems[q / 65536 | 0], i = q % 65536, p = s.pts[i];
    for (let m = s.main ? 2 : 1, sd = s.main ? rnd() < .5 ? 1 : -1 : -s.s; m--; sd = -sd) { const u = (p[4] * cl - sd * p[5] * sl) * R, v = (p[5] * cl + sd * p[4] * sl) * R, x = p[0] - v * sd, y = p[1] + u * sd;
      // room for the circle, then feelers round it, before anything is grown
      if (at(x, y) < R * cl * .95 || at(x + u * .8, y + v * .8) < gap * .5 || at(x - v * sd * .8, y + u * sd * .8) < gap * .5 || at(x + (u - v * sd) * .57, y + (v + u * sd) * .57) < gap * .5) continue;
      const g = shoot(p, sd, R); if (g) { g.par = s; g.at = i; return g; } } };
  for (const R of c.sizes) { cap = max(R * .85 + 1, 7);
    // room only ever shrinks, so what failed at this size need not be asked again: go on with the new stems
    for (let from = 0; from < stems.length;) { const l = [], to = stems.length;
      for (let n = from; n < to; n++) { const s = stems[n], e = s.pts.length - (s.main ? 4 : 14); for (let i = s.main ? 4 : 9; i < e; i += 3) l.push(n * 65536 + i); }
      from = to;
      yield; let n = 0; for (const q of shuffle(l, rnd)) { if (!(++n & 15)) yield; const g = sprout(q, R); if (g) yield* add(g); } } }
  return { stems, at, stamp, room };
}

// densify a polyline and round its corners
const soft = (q, rad) => q.map((p, i) => { let x = 0, y = 0; const r = min(rad | 0, i, q.length - 1 - i), n = 2 * r + 1; for (let j = i - r; j <= i + r; j++) { x += q[j][0]; y += q[j][1]; } return [x / n, y / n]; });
const route = (P, rad) => { const q = [P[0]]; P.forEach((p, i) => { if (!i) return; const o = P[i - 1], n = max(1, hyp(p[0] - o[0], p[1] - o[1]) | 0); for (let j = 1; j <= n; j++) q.push([o[0] + (p[0] - o[0]) * j / n, o[1] + (p[1] - o[1]) * j / n]); }); return soft(q, rad); };

// a clean one pixel line: walk the float path, drop the corner of every L step
function trace(pts) { const o = []; let l, m;
  const go = (x, y, i) => { if (l && m && abs(m[0] - x) === 1 && abs(m[1] - y) === 1) o.pop(), l = m; m = l; o.push(l = [x, y, i]); };
  pts.forEach((p, i) => { const x = round(p[0]), y = round(p[1]); if (l && l[0] === x && l[1] === y) return;
    if (l && max(abs(l[0] - x), abs(l[1] - y)) > 1) go(round((l[0] + x) / 2), round((l[1] + y) / 2), i); go(x, y, i); });
  return o; }

/* leaves, flowers, fruit, bezants: every one on a stem end. force 0: exact or nothing, 1: exact at any price, 2: as many as fit. top: sizes of leaf to skip */
function* dress(V, W, H, o, rnd, force, top = 0) {
  const { stems, at, stamp, room } = V, ev = [], spots = [], all = [], tb = [], tg = [], left = { gold: o.gold, blue: o.blue, red: o.red }, leaf = SET.gold.slice(top, 3), snug = top ? .4 : .9;
  const put = (t, x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) ev.push(t | 0, y * W + x, c); };
  const line = (pts, t0, v, c) => { const q = trace(pts); for (const [x, y, i] of q) put(t0 + i * v, x, y, c); return q[q.length - 1]; };
  // a shoot starts when the growth reaches its branch point
  for (const s of stems) { s.t0 = s.par ? s.par.t0 + s.at * s.par.v + 3 : 0; s.v = s.main ? 1 : .6; s.kid = 0; if (s.par) s.par.kid = max(s.par.kid, s.at); }
  const set = (name, pts, t0, v, kind) => { const [ex, ey] = line(pts, t0, v, C.stem), a = pts[pts.length - 1][2], sp = sprite(name, round(a / TAU * 8 + 2) & 7), r = RAD[name], d = ART[name][1] ? 0 : r - 1, x = ex + round(cos(a) * d), y = ey + round(sin(a) * d), t = t0 + pts.length * v + 2;
    for (const [i, j, c] of sp) put(t + 4 * (hyp(i, j) / 2.6 | 0), x + i, y + j, c);
    const cap = kind ? 6.5 : 4; stamp(x + sp.cx, y + sp.cy, r + (kind && kind !== 'gold' ? 1.5 : 0), cap); for (let i = pts.length - 1; i > 0; i -= 2) stamp(pts[i][0], pts[i][1], 0, cap);
    if (kind) spots.push({ kind, i: 0, x: round(x + sp.cx), y: round(y + sp.cy), r, t }); };
  // the eye of a curl: unwind it until there is room, hook in towards the middle, stop where the sprite begins
  const eye = (E, i) => { const s = E.s, e = s.pts[i], r = 1 / e[3], a = e[2] + s.s * PI / 2; E.e = e; E.r = r; E.x = e[0] + cos(a) * r; E.y = e[1] + sin(a) * r; };
  const open = (E, need) => { const P = E.s.pts; let i = P.length - 1; while (i && P[i][3] * need > 1) i--; return i > E.s.kid + 2 && abs(P[i][2] - P[0][2]) > 3.7 ? i : 0; };
  const eyes = stems.filter(s => !s.main).map(s => { const E = { s }; eye(E, s.pts.length - 1); return E; });
  const fill = (E, names, kind) => { let n, i = 0; for (n of names) if (i = open(E, RAD[n] + (n[1] === 'o' ? 1 : 1.6))) break;
    const s = E.s; if (!i) i = s.pts.length - 1; eye(E, i); s.pts.length = i + 1; let [x, y, a] = E.e; const pts = [[x, y, a]];
    for (let j = 0; j < 30 && hyp(x - E.x, y - E.y) > RAD[n] - (ART[n][1] ? 0 : 1); j++) { a += 2 / E.r * s.s; x += cos(a); y += sin(a); pts.push([x, y, a]); }
    set(n, pts, s.t0 + i * s.v, s.v, kind); return E.used = 1; };
  const by = n => shuffle(eyes.filter(e => !e.used && at(e.x, e.y) > min(e.r, RAD[n]) * .7 && open(e, RAD[n] + 1.6)), rnd);
  // place up to n of a kind, as far from each other as they will go
  let tick = 0; const busy = () => !(++tick & 31);
  function* spread(n, k, cand, taken, act, d0) { n = min(n, left[k]); for (let d = d0; d > 4 && n > 0; d *= .8) for (const c of cand) { if (n <= 0) break; if (busy()) yield; if (c.used || taken.some(p => abs(p.x - c.x) < d && hyp(p.x - c.x, p.y - c.y) < d)) continue; if (act(c)) { taken.push(c); n--; left[k]--; yield; } } }
  // or let it spring from the side of a stem
  const spring = (c, n, kind, stalk) => { const s = c.s, r = RAD[n], L = stalk + r - 1; if (c.i >= s.pts.length || c.no <= r) return 0;
    for (const sd of s.main ? [1, -1] : [-s.s, s.s]) for (const w of V.lean || [.9, 1.25]) { const a = c.a + sd * w, x = c.x + cos(a) * L, y = c.y + sin(a) * L; if (at(x, y) < r + snug || room(x, y) < r) continue;
      const pts = [[c.x, c.y, a]]; for (let j = 1; j <= stalk; j++) { const b = a - sd * .5 * (1 - j / stalk), p = pts[j - 1]; pts.push([p[0] + cos(b), p[1] + sin(b), a]); }
      set(n, pts, s.t0 + c.i * s.v + 4, .6, kind); return 1; }
    c.no = r; return 0; };
  for (const k of ['red', 'blue']) for (const n of SET[k].slice(0, 3)) if (left[k]) { yield; yield* spread(99, k, by(n), tb, e => fill(e, SET[k], k), 300); }
  // whatever is rare goes first
  yield; for (const s of stems) for (let i = 5; i < s.pts.length - 3; i += 3) { const p = s.pts[i]; all.push({ s, i, x: p[0], y: p[1], a: p[2], no: 99 }); }
  shuffle(all, rnd); yield;
  for (const k of ['red', 'blue']) for (const n of SET[k].slice(1, 3)) if (left[k]) yield* spread(99, k, all, tb, c => spring(c, n, k, 3), 60);
  for (const c of all) c.no = 99;
  for (const n of leaf.slice(0, 2)) yield* spread(left.gold - (o.gold >> 1), 'gold', by(n), tg, e => fill(e, leaf, 'gold'), 90);
  for (const n of leaf) if (left.gold) { yield* spread(999, 'gold', all, tg, c => spring(c, n, 'gold', 3), n === 'leaf4' ? 34 : 24); if (left.gold) yield* spread(999, 'gold', by(n), tg, e => fill(e, leaf, 'gold'), 30); }
  if (force === 2) for (const k of ['red', 'blue']) if (left[k]) { for (const c of all) c.no = 99; yield* spread(99, k, all, tb, c => spring(c, SET[k][3], k, 3), 60); }
  if (left.gold + left.blue + left.red) { if (!force) return;
    // last resort: the smallest ones, wherever there is most room
    if (force === 1) for (const k of ['blue', 'red', 'gold']) for (; left[k] > 0; left[k]--) { yield; let b = -99, X = 0, Y = 0; for (let y = 2; y < H - 2; y++) for (let x = 2 + y % 2; x < W - 2; x += 2) { const d = min(at(x, y), room(x, y)); if (d > b) b = d, X = x, Y = y; }
      set(SET[k][2], [[X, Y, -PI / 2]], 99, 1, k); } }
  for (const e of eyes) { if (busy()) yield; if (!e.used && at(e.x, e.y) > 1.8) fill(e, rnd() < .25 ? ['bud'] : ['dot3', 'dot2']); }
  // bezants thicken and thin along the border
  const ph = rnd() * 9; for (const c of all) { if (busy()) yield; const m = .5 + .5 * sin(c.x / 17 + ph) * cos(c.y / 23 + ph * 2); if (rnd() < (.06 + .36 * m) * (top ? .3 : 1)) { c.no = 99; const n = rnd() < .16 ? 'bud' : rnd() < .5 ? 'dot3' : 'dot2', l = rnd() < .5 ? 3 : 4; spring(c, n, 0, l) || spring(c, 'dot2', 0, l); } }
  for (const s of stems) { yield; if (!s.main || !V.hide) line(s.pts, s.t0, s.v, s.main ? C.main : C.stem); }
  spots.sort((a, b) => a.t - b.t); const n = { gold: 0, blue: 0, red: 0 }; for (const s of spots) s.i = n[s.kind]++;
  return { ev, spots };
}

/* colour: every token is read from the canvas, so a theme is only a repaint */
const memo = {}, rgb = v => { if (memo[v]) return memo[v]; const x = /^#([\da-f]{6})$/i.exec(v), n = x && parseInt(x[1], 16); if (x) return memo[v] = [n >> 16, n >> 8 & 255, n & 255, 255];
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); g.fillStyle = v; g.fillRect(0, 0, 1, 1); return memo[v] = [...g.getImageData(0, 0, 1, 1).data]; };
function palette(cv) {
  const st = getComputedStyle(cv), get = (n, f) => rgb(st.getPropertyValue('--' + n).trim() || f), mix = (a, b, t) => a.map((v, i) => round(v + (b[i] - v) * t));
  const ink = get('ink', '#26221a'), paper = get('paper', '#f4efe3'), night = paper[0] + paper[1] + paper[2] < ink[0] + ink[1] + ink[2], dark = night ? paper : ink;
  const lo = get('leaf-lo', '#8a6318'), b = get('lapis-fill', '#2e4a8c'), r = get('rubric-fill', '#a8321f'), rim = (c, t) => night ? mix(paper, c, t) : ink; // at night a rim is a dark tone of its own colour, never chalk
  return Uint32Array.from([[0, 0, 0, 0], get('stem', '#4a4232'), ink, dark, get('leaf', '#c9982b'), get('leaf-hi', '#f6dc86'), lo, b, get('lapis-hi', '#8fabea'), r, get('rubric-hi', '#e58a6d'), get('rose', '#d39a94'), get('green', '#5d7a4a'),
    night ? ink : paper, mix(b, dark, .12), mix(r, dark, .22), rim(lo, .5), rim(b, .3), rim(r, .3)], c => (c[3] << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0);
}
// flat [time, pixel, colour]s in painting order -> the same, sorted by time
function pack({ ev, spots }) {
  const N = ev.length / 3, P = new Int32Array(N), Q = new Uint8Array(N); let T = 1; for (let i = 0; i < ev.length; i += 3) if (ev[i] > T) T = ev[i];
  const upto = new Int32Array(T + 2); for (let i = 0; i < ev.length; i += 3) upto[ev[i] + 1]++; for (let i = 0; i <= T; i++) upto[i + 1] += upto[i];
  for (let i = 0; i < ev.length; i += 3) { const j = upto[ev[i]]++; P[j] = ev[i + 1]; Q[j] = ev[i + 2]; }
  return { P, Q, T, upto, spots: (spots || []).map(s => ({ ...s, t: min(1, (s.t + 12) / T) })) };
}
const live = new Map(); // canvas -> repaint
addEventListener('nim:theme', () => { for (const [cv, f] of live) if (cv.isConnected) jobs.push({ work: (function* () { f(); })() }); else live.delete(cv); pump(); });
// draw(t) only plots what is new, in whole pixels
function player(cv, W, H, { P, Q, T, upto }) {
  cv.width = W; cv.height = H; const g = cv.getContext('2d'), img = g.createImageData(W, H), buf = new Uint32Array(img.data.buffer); let n = 0, last = 0, pal;
  const again = () => { pal = 0; draw(last); }, draw = t => { last = max(0, min(1, +t || 0)); const to = upto[round(last * T)]; let y0 = H, y1 = -1; live.set(cv, again);
    if (!pal || to < n) { pal = pal || palette(cv); n = 0; buf.fill(0); y0 = 0; y1 = H - 1; }
    for (; n < to; n++) { const k = P[n], y = k / W | 0; buf[k] = pal[Q[n]]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (y1 >= y0) g.putImageData(img, 0, 0, 0, y0, W, y1 - y0 + 1); };
  return draw;
}
// what a page gets, at once: until the plan has grown, draw(t) only remembers t. A canvas that is gone or asked again drops its old job
const plans = new Map();
function lazy(cv, o, grow, first, gate) {
  let want, show; const me = cv._illum = { spots: [], draw: t => { want = t; if (show) show(t); } };
  me.ready = new Promise(done => { const go = () => later({ dead: () => cv._illum !== me || !(cv.isConnected || o.w), work: (function* () {
    const r = o.w ? { width: o.w, height: o.h } : cv.getBoundingClientRect(), W = max(8, round(r.width / o.px) || o.size || o.band), H = max(8, round(r.height / o.px) || o.size || 400), key = JSON.stringify([W, H, o]); yield;
    let p = plans.get(key); if (!p) { p = yield* grow(cv, W, H, o); yield; p = pack(p); if (plans.size > 40) plans.clear(); plans.set(key, p); yield; }
    me.spots.push(...p.spots); show = player(cv, W, H, p); if (want !== undefined) show(want); done(me); })() }, first); gate ? gate.then(go, go) : go(); });
  return me;
}

/* the border */
// tried in turn until the box holds the counts: scale of the vine, sizes of leaf to skip, exact at any price.
// 11, 9 and 7 px leaves, never less: a box under about 170 px a sprite is too small and they overlap
const TRY = [[1, 0], [1, 1], [1, 2], [.87, 2], [1, 2, 1]];
function* bower(cv, W, H, o) {
  const has = c => o.sides.includes(c), b = min(o.band, has('l') || has('r') ? W : H, has('t') || has('b') ? H : W), h = b / 2, two = has('t') && has('l'), ring = two && has('r') && has('b');
  const hole = [has('l') ? b : 0, has('t') ? b : 0, has('r') ? W - b : W, has('b') ? H - b : H], [x0, y0, x1, y1] = [has('l') ? b : -1e6, has('t') ? b : -1e6, has('r') ? W - b : 1e6, has('b') ? H - b : 1e6];
  const axis = (n, a, b) => [Int32Array.from({ length: n }, (_, i) => min(i + 1, n - i)), Int32Array.from({ length: n }, (_, i) => max(a - i, i - b + 1))], [ex, dx] = axis(W, x0, x1), [ey, dy] = axis(H, y0, y1);
  const room = (x, y) => { x = x + .5 | 0; y = y + .5 | 0; if (!(ex[x] && ey[y])) return -9; const u = dx[x], v = dy[y], d = u > 0 && v > 0 ? hyp(u, v) : u > v ? u : v, e = ex[x] < ey[y] ? ex[x] : ey[y]; return d < e ? d : e; };
  // trunk routes: from the top left corner both ways round, then whatever sides are left
  const P = { l: [[h, 0], [h, H]], r: [[W - h, 0], [W - h, H]], t: [[0, h], [W, h]], b: [[0, H - h], [W, H - h]] }, runs = [], done = {};
  const run = l => { l = l.filter((s, i) => !done[s] && l.slice(0, i + 1).every(has)); l.forEach(s => done[s] = 1); if (l[0]) runs.push(l); };
  if (has('t')) run(two ? ['t', 'r'] : ['t', 'r', 'b']); run(two ? ['l', 'b'] : ['l', 'b', 'r']); run(['r', 'b']); run(['b']);
  const each = (W * H - (hole[2] - hole[0]) * (hole[3] - hole[1])) / (o.gold + o.blue + o.red + 1); let out;
  for (let n = each < 150 ? 4 : 0; !out; n++) { const [z, top, force] = TRY[n]; const rnd = rng(o.seed + n), trunks = runs.map(l => { let q = [];
      l.forEach((s, i) => { const [A, B] = P[s], v = +(s === 'l' || s === 'r'), nx = P[l[i + 1]]; let a = i ? q[q.length - 1][v] : two && s !== 'b' && s !== 'r' ? h : A[v] + 2, e = nx ? nx[0][v] : B[v] - (ring ? s === 'r' ? b : h * .6 : 5); if (i && e < a) e = 5;
        const m = abs(e - a) | 0; for (let j = 0; j <= m; j++) { const u = a + (e - a) * j / m; q.push(v ? [A[0], u] : [u, A[1]]); } });
      if (l[1]) q = soft(q, h * .8);
      let ph = 0, sg = rnd() < .5 ? 1 : -1, lam = 0, amp = 0;
      return soft(q.map((p, i) => { if (ph <= 0) { ph = lam = b * (.5 + rnd() * .3); if (q.length - 1 - i < lam * 1.5) ph = lam = max(1, q.length - 1 - i); amp = b * (.13 + rnd() * .13); sg = -sg; } const f = sin(PI * (1 - ph-- / lam)) * amp * sg * min(1, i / 20, (q.length - 1 - i) / 20), g = q[min(i + 1, q.length - 1)], e = q[max(i - 1, 0)], L = hyp(g[0] - e[0], g[1] - e[1]) || 1; return [p[0] - (g[1] - e[1]) / L * f, p[1] + (g[0] - e[0]) / L * f]; }), 5); });
    yield; out = yield* dress(yield* vine(W, H, room, hole, trunks, rnd, { gap: 5.5 * z, off: .5, coil: 9 * z, eye: 7.5 * z, sizes: [25, 22, 19, 16, 13, 10.5, 8.5, 7, 6].map(v => v * z) }), W, H, o, rnd, force, top); }
  return out;
}
function border(cv, o) {
  o = Object.assign({ sides: 'l', band: 84, seed: 'nim', px: Illum.PX }, o); const counts = {}; for (const k in SET) counts[k] = o[k] = max(0, round(+o[k]) || 0);
  return Object.assign(lazy(cv, o, bower), { counts });
}

/* the versal */
const FACE = '21px "Jacquard 12"', faces = {};
// Scale2x and Scale3x: bigger, still cut on the one pixel grid. A glyph is { w, h, d }
const up = ({ w, h, d }, n) => { const W = w * n, o = new Uint8Array(W * h * n), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? d[y * w + x] : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const E = d[y * w + x], a = at(x, y - 1), b = at(x, y + 1), l = at(x - 1, y), r = at(x + 1, y), t = a !== b && l !== r;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = j === 0 ? a : b, u = i === 0 ? l : r; o[(y * n + j) * W + x * n + i] = t && u === v && (i === 0 || i === n - 1) && (j === 0 || j === n - 1) ? u : E; } }
  return { w: W, h: h * n, d: o }; };
function glyph(ch, w, h) {
  let m = faces[ch]; if (!m) { const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); g.canvas.width = g.canvas.height = 36; g.font = FACE; g.fillText(ch, 8, 24);
    const p = g.getImageData(0, 0, 36, 36).data; let x0 = 36, y0 = 36, x1 = -1, y1 = -1; for (let i = 0; i < 1296; i++) if (p[i * 4 + 3] > 127) { const x = i % 36, y = i / 36 | 0; x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    m = { w: max(1, x1 - x0 + 1), h: max(1, y1 - y0 + 1) }; m.d = new Uint8Array(m.w * m.h); if (x1 >= 0) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.d[(y - y0) * m.w + x - x0] = +(p[(y * 36 + x) * 4 + 3] > 127); faces[ch] = m; }
  const k = max(1, min(w / m.w, h / m.h) | 0); if (k > 1) m = up(m, k === 3 || k === 6 ? 3 : 2); if (k > 3) m = up(m, 2);
  return m;
}
function* versal(cv, W, H, o) {
  const rnd = rng(o.seed), S = min(o.size, W, H), F = W - S > 11 ? S : round(S * .75), X = W - F - 1, Y = H - F >> 1, ev = [], M = new Uint8Array(W * H);
  const put = (t, x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) ev.push(t | 0, y * W + x, c); }, A = X + 4, B = Y + 4, N = F - 8, mid = N / 2;
  // frame of ink, two of gold, ink; ground of lapis and deep red, quartered or halved
  const pair = shuffle([C.gb, C.gr], rnd), split = rnd() * 4 | 0;
  for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const u = F - 1 - x, v = F - 1 - y, e = min(x, y, u, v), tl = min(x, y) <= min(u, v), l = (x - 4) * 2 < N, t = (y - 4) * 2 < N;
    put(0, X + x, Y + y, e === 0 ? C.rimG : e === 3 ? C.edge : e < 3 ? e === 1 ? tl ? C.G : C.g : tl ? C.g : C.v : pair[+(split < 2 ? l !== t : split === 2 ? t : l)]); }
  yield; const L = glyph(o.ch, N + 2, N + 1), lx = A + (N - L.w >> 1), ly = B + (N - L.h >> 1), on = (x, y) => M[y * W + x] === 2;
  for (let i = 0; i < L.d.length; i++) if (L.d[i]) { const k = (ly + (i / L.w | 0)) * W + lx + i % L.w; M[k] = 2; for (const j of [k - 1, k + 1, k - W, k + W]) M[j] = M[j] || 1; } // 2 the letter, 1 its rim
  for (let y = B - 2; y < B + N + 2; y++) for (let x = A - 2; x < A + N + 2; x++) { const m = M[y * W + x]; if (m) put(0, x, y, m < 2 ? C.edge : !on(x, y - 1) || !on(x - 1, y) ? C.G : !on(x, y + 1) || !on(x + 1, y) ? C.v : C.g); }
  yield; const still = pack({ ev }); yield; player(cv, W, H, still)(0); yield; // the letter stands before the vine
  // white vine, wound behind the letter: of a few growths keep the one that shows best
  let best; const inn = (x, y) => x >= A && y >= B && x < A + N && y < B + N && !M[y * W + x];
  for (let n = 0; n < 6; n++) { const r0 = N * (.2 + rnd() * .16), a0 = (rnd() * 4 | 0) * PI / 2 + PI / 4, d = rnd() < .5 ? 1 : -1, u = cos(a0) * mid, v = sin(a0) * mid, cx = A + mid, cy = B + mid; let q = [];
    if (rnd() < .5) for (let i = 0; i < r0 * 5; i++) { const a = a0 + d * i / r0, r = r0 + max(0, 14 - i) * .7; q.push([cx + cos(a) * r, cy + sin(a) * r]); }
    else q = route([[cx + u * 1.3, cy + v * 1.3], [cx + v * .55 * d, cy - u * .55 * d], [cx - v * .55 * d, cy + u * .55 * d], [cx - u * 1.2, cy - v * 1.2]], N * .22);
    const w = yield* vine(W, H, (x, y) => min(x - A, y - B, A + N - 1 - x, B + N - 1 - y), [0, 0, 0, 0], [q], rnd, { gap: 2.4, off: .55, coil: 2.7, eye: 2.4, tip: 1.5, sizes: N > 40 ? [13, 11, 9, 7.5, 6, 5, 4, 3.3] : [10, 8.5, 7, 6, 5, 4, 3.3] });
    w.sc = 0; for (const s of w.stems) { s.px = trace(s.pts).filter(p => inn(p[0], p[1])); w.sc += s.px.length; const e = s.pts[s.pts.length - 1]; if (s.par && inn(round(e[0]), round(e[1]))) w.sc += s.R * 2; }
    if (!best || w.sc > best.sc) best = w; }
  for (const s of best.stems) { s.t0 = s.par ? s.par.t0 + s.at * .8 + 2 : 4; for (const [x, y, i] of s.px) put(s.t0 + i * .8, x, y, C.white);
    const e = s.pts[s.pts.length - 1], x = round(e[0]), y = round(e[1]); if (s.par) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) if (inn(x + i, y + j)) put(s.t0 + s.pts.length * .8 + 2, x + i, y + j, C.white); }
  for (let n = N * N; n--;) { const x = A + (rnd() * N | 0), y = B + (rnd() * N | 0); if (inn(x, y) && best.at(x, y) > 2.1) put(30 + rnd() * 60, x, y, C.white), best.stamp(x, y, 0, 3); }
  // ivy breaks out of the frame: the stems it springs from run unseen along the frame's own edge
  const half = Y + F * (.42 + rnd() * .16), out = Y > 13 ? Y - 2 : 0, far = () => X + F * (.3 + rnd() * .55);
  const V = yield* vine(W, H, (x, y) => { const dx = max(X - x, x - X - F + 1), dy = max(Y - y, y - Y - F + 1); return min(x + 1, y + 1, W - x, H - y, dx > 0 && dy > 0 ? hyp(dx, dy) : max(dx, dy)); }, [0, 0, 0, 0],
    [[[X - 1, half], [X - 1, Y - 1 - out]], [[X - 1, half + 1], [X - 1, Y + F + out]], [[X + 4, Y - 1], [far(), Y - 1]], [[X + 4, Y + F], [far(), Y + F]]].map(p => route(p, 1)), rnd, { gap: S > 60 ? 2.4 : 1.8, off: .8, coil: 4.4, eye: 4.6, sizes: [11, 10, 9, 8, 7, 6.2, 5.4, 4.6] });
  V.hide = 1; V.lean = [.72, 1.1]; const d = (yield* dress(V, W, H, { gold: S > 60 ? 12 : 8, blue: 1, red: rnd() < .5 ? 1 : 0 }, rnd, 2)).ev;
  for (let i = 0; i < d.length; i += 3) ev.push(d[i] + 10, d[i + 1], d[i + 2]);
  return { ev };
}
function initial(cv, ch, o) {
  o = Object.assign({ seed: ch, size: 48, px: Illum.PX }, o, { ch }); const f = document.fonts;
  return lazy(cv, o, versal, 1, f.check(FACE, ch) ? 0 : f.load(FACE, ch));
}
const Illum = window.Illum = { PX: 2, border, initial };
})();
