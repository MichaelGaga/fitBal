// MODEL: the moving figure. Turns a move (a few poses from moves.js) into shapes to draw at any moment.
// Lengths never change, so the figure bends like a body. Angles are in degrees: 0 points down, 90 forward, 180 up.
const SIZE = { torso: 36, neck: 7, upper: 20, fore: 19, thigh: 30, shin: 30, foot: 11 };
export const FLOOR = 140;
const point = (a, n = 1) => [Math.sin(a * Math.PI / 180) * n, Math.cos(a * Math.PI / 180) * n];
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k], mix = (a, b, u) => a + (b - a) * u, far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
const unit = (p, q) => { const n = far(p, q) || 1; return [(q[0] - p[0]) / n, (q[1] - p[1]) / n]; }, ease = (u) => u * u * (3 - 2 * u), n1 = (v) => Math.round(v * 10) / 10, P = (p) => `${n1(p[0])} ${n1(p[1])}`;

// ---------- poses
const between = (a, b, u) => (typeof a === 'number' ? mix(a, b, u) : a.map((v, i) => mix(v, b[i], u)));
const START = { h: [100, 76], t: 0, c: 0, n: 0, o: 1, w: 1, a: { by: [6, 12] }, l: [100, 136], bag: 0, turn: 0, fold: 1, lift: 0, glide: 0 };
// every pose says only what changed; this fills in the rest. An arm or a leg is a spot to reach [x, y], or { by: [angle, bend, shorter] }
const cache = new Map();
export function poses(move) {
  if (cache.has(move)) return cache.get(move);
  let last = { ...START };
  const list = move.f.map(([secs, p]) => { last = { ...last, ...p }; return { secs, pose: { ...last } }; }), out = { list, total: list.reduce((t, x) => t + x.secs, 0) };
  cache.set(move, out); return out;
}
export function poseAt(move, time) {
  const { list, total } = poses(move); let t = ((time % total) + total) % total, i = 0;
  while (t >= list[i].secs) { t -= list[i].secs; i = (i + 1) % list.length; }
  const from = list[(i + list.length - 1) % list.length].pose, to = list[i].pose, u = move.steady ? t / list[i].secs : ease(t / list[i].secs), p = {};
  for (const k of Object.keys(to)) { const a = from[k] ?? to[k], b = to[k]; p[k] = b && b.by ? { by: between([...a.by, 1].slice(0, 3), [...b.by, 1].slice(0, 3), u) } : between(a, b, u); }
  return p;
}

// ---------- bones
function limb(from, spec, one, two, side, bend) { // gives the middle joint and the end; side mirrors the angles
  if (spec.by) {
    const [a, f, k = 1] = spec.by, mid = add(from, point(a * side, one * k)); return { mid, end: add(mid, point((a + f * bend) * side, two * k)), turn: (a + f * bend) * side, short: 0 };
  }
  const d = Math.min(far(from, spec), (one + two) * .999), way = unit(from, spec), along = (one * one - two * two + d * d) / (2 * d), out = Math.sqrt(Math.max(0, one * one - along * along));
  const mid = add(add(from, way, along), [way[1], -way[0]], out * bend * side), end = add(from, way, d); return { mid, end, turn: Math.atan2(end[0] - mid[0], end[1] - mid[1]) * 180 / Math.PI, short: far(from, spec) - d };
}
export function bones(move, p) {
  const front = move.v === 'front', up = [Math.sin(p.t * Math.PI / 180), -Math.cos(p.t * Math.PI / 180)], face = [Math.cos(p.t * Math.PI / 180) * p.o, Math.sin(p.t * Math.PI / 180) * p.o], H = p.h, S = add(H, up, SIZE.torso * p.fold);
  const wide = (at, n) => (front ? [add(at, face, n * p.w), add(at, face, -n * p.w)] : [at, at]);
  const [sa, sb] = wide(add(add(S, up, (front ? -3 : -2) + p.lift), face, p.glide), 12.5), [hl, hm] = wide(H, 6.5), mirror = (q) => (Array.isArray(q) ? [2 * H[0] - q[0], q[1]] : q), other = front ? -1 : 1;
  const pair = (q, w) => q || (front ? mirror(w) : w), pb = pair(p.b, p.a), pm = pair(p.m, p.l), ea = move.ea ?? (front ? 1 : -1), knee = front ? 1 : p.o;
  const arm = (at, spec, side, e) => limb(at, spec, SIZE.upper, SIZE.fore, side, spec.by ? 1 : e), leg = (at, spec, side, k) => limb(at, spec, SIZE.thigh, SIZE.shin, side, spec.by ? -1 : k);
  const A = arm(sa, p.a, 1, ea), B = arm(sb, pb, other, move.eb ?? ea), L = leg(hl, p.l, 1, move.kl ?? knee), M = leg(hm, pm, other, move.km ?? knee);
  const foot = (k, spec, angle, side) => { const on = Array.isArray(spec) && k.end[1] > FLOOR - 8; const a = angle != null ? angle * (front ? side : 1) : front ? (on ? 38 * side : k.turn + 62 * side) : on ? 90 : k.turn + 78; const v = point(a, front && on && angle == null ? 7 : SIZE.foot); return add(k.end, [front ? v[0] : on && angle == null ? v[0] * p.o : v[0], v[1]]); };
  const tilt = p.t + p.n, N = [Math.sin(tilt * Math.PI / 180), -Math.cos(tilt * Math.PI / 180)];
  return { front, H, S, up, face, sa, sb, hl, hm, A, B, L, M, fl: foot(L, p.l, p.x, 1), fm: foot(M, pm, p.y ?? (p.m ? null : p.x), other), head: add(S, N, (SIZE.neck + 9) * (front ? p.fold : 1)), tilt, N };
}

// ---------- shapes
function capsule(a, b, r1, r2) {
  const d = unit(a, b), n = [d[1], -d[0]]; return `M${P(add(a, n, r1))}L${P(add(b, n, r2))}A${r2} ${r2} 0 0 1 ${P(add(b, n, -r2))}L${P(add(a, n, -r1))}A${r1} ${r1} 0 0 1 ${P(add(a, n, r1))}Z`;
}
const round = (c, r) => `M${P([c[0] - r, c[1]])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
function strip(a, b, r1, r2, side) { // the muscle on one side of a bone
  const d = unit(a, b), n = [d[1] * side, -d[0] * side], L = far(a, b), s = add(add(a, d, L * .1), n, .4), e = add(add(a, d, L * .92), n, .4);
  return `M${P(s)}C${P(add(add(a, d, L * .2), n, r1 * 1.32))} ${P(add(add(a, d, L * .75), n, r2 * 1.32))} ${P(e)}Z`;
}
function smooth(pts) { // a closed soft line through the points
  const n = pts.length, q = (i) => pts[(i + n) % n]; let d = `M${P(pts[0])}`;
  for (let i = 0; i < n; i++) d += `C${P(add(q(i), [(q(i + 1)[0] - q(i - 1)[0]) / 6, (q(i + 1)[1] - q(i - 1)[1]) / 6]))} ${P(add(q(i + 1), [(q(i)[0] - q(i + 2)[0]) / 6, (q(i)[1] - q(i + 2)[1]) / 6]))} ${P(q(i + 1))}`;
  return d + 'Z';
}
const box = (x, y, w, h, r = 2) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}Z`;
const at = (list, u) => { const i = Math.min(list.length - 2, Math.max(0, list.findIndex((x) => x[0] >= u) - 1)), [a, b] = [list[i], list[i + 1]]; return mix(a[1], b[1], Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])))); };
const EDGE = { front: [[0, 6.6], [.3, 6], [.68, 8.6], [1, 4.8]], back: [[0, 7.4], [.32, 5], [.72, 8], [1, 5.4]], half: [[0, 10], [.3, 8.8], [.72, 13], [1, 9]] };

// Every shape of one move at one moment: [name, look, path]. The names and their order stay the same through the whole move.
export function shapes(move, muscles, time) {
  const p = poseAt(move, time), b = bones(move, p), { front, H, S, up, face, A, B, L, M } = b, out = [], own = (far) => !(far && move.one), hot = (id, far) => muscles.includes(id) && own(far), put = (name, look, d) => out.push([name, look, d]);
  const mid = add(add(H, S), [0, 0]).map((v) => v / 2), ctrl = add(mid, face, -p.c * 2);
  const spine = (u) => [(1 - u) ** 2 * H[0] + 2 * u * (1 - u) * ctrl[0] + u * u * S[0], (1 - u) ** 2 * H[1] + 2 * u * (1 - u) * ctrl[1] + u * u * S[1]];
  const out1 = (u) => { const d = unit(spine(Math.max(0, u - .02)), spine(Math.min(1, u + .02))), k = p.o >= 0 ? 1 : -1; return front ? [-d[1], d[0]] : [-d[1] * k, d[0] * k]; };
  const skin = (u, kind) => { const wide = front ? at(EDGE.half, u) * (.45 + .55 * p.w) : 0; return kind === 'front' ? (front ? wide : at(EDGE.front, u) * Math.abs(p.o) + at(EDGE.half, u) * (1 - Math.abs(p.o))) : (front ? wide : at(EDGE.back, u) * Math.abs(p.o) + at(EDGE.half, u) * (1 - Math.abs(p.o))); };
  const edge = (u, kind, k = 1) => add(spine(u), out1(u), (kind === 'front' ? 1 : -1) * skin(u, kind) * k), row = (u0, u1, kind, k) => [0, .5, 1].map((x) => edge(mix(u0, u1, x), kind, k));
  const patch = (u0, u1, kind, k0, k1) => smooth([...row(u0, u1, kind, k1), ...row(u0, u1, kind, k0).reverse()]);

  // things behind the figure
  (move.p || []).filter((x) => !HELD[x[0]] && !IN_FRONT[x[0]]).forEach((x, i) => put('prop' + i, 'prop', PROP[x[0]](x, p, b)));
  const legs = (k, hip, foot, far) => {
    const f = far ? 'far' : 'near', look = far && !front ? 'far' : 'near', h = far && !front ? 'hotfar' : 'hot', side = front ? (far ? -1 : 1) : p.o >= 0 ? 1 : -1;
    put(f + 'shin', look, capsule(k.mid, k.end, 5, 3.2)); put(f + 'foot', look, capsule(k.end, foot, 3.2, 2.4)); put(f + 'thigh', look, capsule(hip, k.mid, 7, 5));
    if (front) { if (hot('thigh', far) || hot('ham', far)) put(f + 'mthigh', h, capsule(add(hip, unit(hip, k.mid), 6), add(k.mid, unit(k.mid, hip), 5), 4.6, 3.2)); if (hot('calf', far) || hot('shin', far)) put(f + 'mshin', h, capsule(add(k.mid, unit(k.mid, k.end), 5), add(k.end, unit(k.end, k.mid), 7), 3.3, 2.2)); return; }
    if (hot('thigh', far)) put(f + 'mthigh', h, strip(hip, k.mid, 7, 5, side)); if (hot('ham', far)) put(f + 'mham', h, strip(hip, k.mid, 7, 5, -side));
    if (hot('shin', far)) put(f + 'mshin', h, strip(k.mid, k.end, 5, 3.2, side)); if (hot('calf', far)) put(f + 'mcalf', h, strip(k.mid, k.end, 5.6, 2.6, -side));
  };
  const arms = (k, sh, far) => {
    const f = far ? 'far' : 'near', look = far && !front ? 'far' : 'near', h = far && !front ? 'hotfar' : 'hot', side = front ? (far ? -1 : 1) : p.o >= 0 ? 1 : -1;
    put(f + 'upper', look, capsule(sh, k.mid, 5, 3.8)); put(f + 'fore', hot('forearm', far) ? h : look, capsule(k.mid, k.end, 3.9, 2.6)); put(f + 'hand', look, round(add(k.end, unit(k.mid, k.end), 1.6), 3.4));
    if (hot('bicep', far) && hot('tricep', far)) put(f + 'marm', h, capsule(add(sh, unit(sh, k.mid), 4), k.mid, 3.4, 2.8)); else { if (hot('bicep', far)) put(f + 'mbicep', h, strip(sh, k.mid, 5, 4, front ? -side : side)); if (hot('tricep', far)) put(f + 'mtricep', h, strip(sh, k.mid, 5, 4, front ? side : -side)); }
    if (hot('shoulder', far)) put(f + 'mshoulder', h, capsule(sh, add(sh, unit(sh, k.mid), 4.5), 4.6, 3.4));
  };
  const body = () => {
    put('neck', hot('neck') ? 'hot' : 'near', capsule(add(S, up, -2), add(b.head, b.N, -5), 4.4, 3.8));
    put('torso', 'near', smooth([0, .15, .32, .52, .72, .9, 1].map((u) => edge(u, 'front')).concat([1, .9, .72, .52, .32, .15, 0].map((u) => edge(u, 'back')))));
    if (front) {
      if (hot('core') || hot('lowback')) put('mcore', 'hot', smooth([...[.04, .28, .54].map((u) => edge(u, 'front', .5)), ...[.54, .28, .04].map((u) => edge(u, 'back', .5))]));
      if (hot('chest')) { put('mchest1', 'hot', patch(.6, .88, 'front', .1, .82)); put('mchest2', 'hot', patch(.6, .88, 'back', .1, .82)); }
      if (hot('lats')) { put('mlats1', 'hot', patch(.36, .8, 'front', .5, .98)); put('mlats2', 'hot', patch(.36, .8, 'back', .5, .98)); }
      if (hot('traps')) put('mtraps', 'hot', smooth([edge(.97, 'front', .95), add(S, up, 5), edge(.97, 'back', .95), spine(.8)]));
      if (hot('glute') || hot('hip')) { put('mhip1', 'hot', patch(-.0, .16, 'front', .3, .98)); if (own(true)) put('mhip2', 'hot', patch(-.0, .16, 'back', .3, .98)); }
    } else {
      if (hot('core')) put('mcore', 'hot', patch(.1, .5, 'front', .12, .96)); if (hot('chest')) put('mchest', 'hot', patch(.54, .88, 'front', .12, .97));
      if (hot('lowback')) put('mlowback', 'hot', patch(.08, .42, 'back', .05, .96)); if (hot('lats')) put('mlats', 'hot', patch(.4, .78, 'back', .05, .97)); if (hot('traps')) put('mtraps', 'hot', patch(.74, .98, 'back', .05, 1));
    }
    put('head', 'near', head(b, p, front));
  };
  if (front) { if (move.behind) arms(B, b.sb, true); legs(M, b.hm, b.fm, true); legs(L, b.hl, b.fl, false); body(); if (move.behind) arms(A, b.sa, false); else if (move.over) { arms(A, b.sa, false); arms(B, b.sb, true); } else { arms(B, b.sb, true); arms(A, b.sa, false); } }
  else {
    arms(B, b.sb, true); legs(M, b.hm, b.fm, true); body(); legs(L, b.hl, b.fl, false);
    if (hot('glute')) put('mglute', 'hot', round(add(H, face, -2.6), 5.2)); if (hot('hip')) put('mhip', 'hot', round(add(H, face, 2.8), 4.4));
    arms(A, b.sa, false);
  }
  (move.p || []).filter((x) => HELD[x[0]]).forEach((x, i) => HELD[x[0]](x, p, b).forEach((d, j) => put(`held${i}${j}`, { barbell: 'held ring', hand: 'near', palm: j === 2 ? 'far' : 'near' }[x[0]] || 'held', d)));
  (move.p || []).filter((x) => IN_FRONT[x[0]]).forEach((x, i) => put('over' + i, 'wire', IN_FRONT[x[0]](x, p, b)));
  return out;
}
function head(b, p, front) { // an egg, with a nose when it is seen from the side
  const F = front ? 0 : p.o, f = [Math.cos(b.tilt * Math.PI / 180), Math.sin(b.tilt * Math.PI / 180)], q = (x, y) => add(add(b.head, f, x), b.N, y), k = Math.abs(F) < .3 ? 0 : F, s = k < 0 ? -1 : 1;
  const pts = [[0, 9.4], [6, 7], [7.6 + .2 * Math.abs(k), 1.6], [7.4 + 2 * Math.abs(k), -1.4], [6.4 + .4 * Math.abs(k), -3.4], [3.6 + Math.abs(k), -8.4], [0, -9], [-4.8, -6.8], [-7.6, 0], [-6, 6.8]];
  return smooth(pts.map(([x, y]) => q(x * s, y)));
}

// ---------- things to hold, stand on and hit
const PROP = {
  bench: ([, x, y, w]) => box(x, y, w, 6, 3) + `M${x + 8} ${y + 6}V${FLOOR}M${x + w - 8} ${y + 6}V${FLOOR}`, block: ([, x, y, w]) => box(x, y, w, FLOOR - y, 2), wall: ([, x, y = 20]) => box(x, y, 5, FLOOR - y, 1), towel: ([, x, y, w]) => box(x, y, w, 6, 3),
  rail: ([, x, y, w]) => `M${x} ${y}H${x + w}M${x + 6} ${y}V${FLOOR}M${x + w - 6} ${y}V${FLOOR}`, high: ([, x, y, w]) => `M${x} ${y}H${x + w}M${x + 3} ${y}V${FLOOR}M${x + w - 3} ${y}V${FLOOR}`,
  bag: ([, x, y, h], p) => { const s = Math.sin(p.bag * Math.PI / 180), top = [x, y - 34], q = (dx, d) => [top[0] + s * d + dx, top[1] + d]; return `M${P(top)}L${P(q(0, 34))}M${P(q(-10, 36))}Q${P(q(0, 31))} ${P(q(10, 36))}L${P(q(10, 30 + h))}Q${P(q(0, 35 + h))} ${P(q(-10, 30 + h))}Z`; },
};
const LEG = (x, y) => `M${x} ${y}Q${x + 8} ${y + 14} ${x + 5} ${y + 32}Q${x + 7} ${y + 46} ${x + 4} ${FLOOR}h-9Q${x - 6} ${y + 46} ${x - 5} ${y + 32}Q${x - 8} ${y + 14} ${x - 6} ${y}Z`; // someone else's legs, for the low kicks
PROP.legs = ([, x, y = 74]) => LEG(x, y) + LEG(x + 22, y);
const HELD = {
  dumbbell: (x, p, b) => [b.A, b.B].slice(0, x[1] || 2).map((k) => { const e = add(k.end, unit(k.mid, k.end), 1.6); return b.front ? box(n1(e[0] - 7), n1(e[1] - 1.4), 14, 2.8, 1) + box(n1(e[0] - 11), n1(e[1] - 5), 5, 10, 1.6) + box(n1(e[0] + 6), n1(e[1] - 5), 5, 10, 1.6) : round(e, 5.4); }),
  barbell: (x, p, b) => [round(add(b.A.end, unit(b.A.mid, b.A.end), 1.6), 10) + round(add(b.A.end, unit(b.A.mid, b.A.end), 1.6), 6)],
  kettlebell: (x, p, b) => { const e = add(b.A.end, unit(b.A.mid, b.A.end), 1.6), c = add(e, point(p.turn, 9)); return [capsule(e, c, 2.6, 3.4), round(c, 6.6)]; },
  palm: (x, p, b) => { const d = unit(b.A.mid, b.A.end), n = [-d[1], d[0]], e = add(b.A.end, d, 8), u = p.turn * Math.PI / 180, w = 1.8 + 3.4 * Math.abs(Math.cos(u)), k = add(b.A.end, d, 3), up = Math.cos(u), pale = Math.sin(u) * (w - .9); return [capsule(add(k, n, up * 3), add(add(k, n, up * 8.5), d, 3), 1.8, 1.5), capsule(add(b.A.end, d, .5), e, w, w * .82), capsule(add(add(b.A.end, d, 1.5), n, pale * -1), add(e, n, pale * -1), .3 + 1.2 * Math.abs(Math.sin(u)), .3 + 1.2 * Math.abs(Math.sin(u)))]; },
  hand: (x, p, b) => { const e = b.A.end; return [capsule(e, add(e, point(p.turn, 11)), 3.2, 2.2)]; },
  pulldown: (x, p, b) => { const y = b.A.end[1] - 1; return [box(n1(b.H[0] - 38), n1(y - 1.6), 76, 3.2, 1.4) + box(n1(b.H[0] - .7), x[1], 1.4, n1(Math.max(2, y - x[1])), .2)]; },
};
const IN_FRONT = {
  rope: (x, p, b) => { const u = p.turn * Math.PI / 180, l = add(b.B.end, [-3, 0]), r = add(b.A.end, [3, 0]), y = (l[1] + r[1]) / 2 + Math.cos(u) * (Math.cos(u) > 0 ? 75 : 102), w = 16 + 12 * Math.abs(Math.sin(u)); return `M${P(l)}C${P([l[0] - w, y])} ${P([r[0] + w, y])} ${P(r)}`; },
};
// The part of the drawing a move uses: x, y, width, height. Looked at through the whole move, so it never jumps.
const seen = new Map();
export function view(move) {
  if (move.z) return move.z; if (seen.has(move)) return seen.get(move);
  const { total } = poses(move); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = FLOOR + 3; const see = ([x, y], r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
  for (let i = 0; i < 40; i++) { const b = bones(move, poseAt(move, i / 40 * total)); see(b.head, 12); see(b.H, 10); see(b.S, 10); for (const k of [b.A, b.B, b.L, b.M]) { see(k.mid, 7); see(k.end, 6); } see(b.fl, 4); see(b.fm, 4); }
  for (const [k, x, y, w] of move.p || []) { if (k === 'wall') { x0 = Math.min(x0, x - 3); x1 = Math.max(x1, x + 8); } else if (k === 'bag') { x1 = Math.max(x1, x + 20); y0 = Math.min(y0, y - 22); } else if (w && PROP[k]) { x0 = Math.min(x0, x - 3); x1 = Math.max(x1, x + w + 3); y0 = Math.min(y0, y - 3); } else if (k === 'dumbbell' && move.v === 'front') { x0 -= 6; x1 += 6; } else if (k === 'legs') x1 = Math.max(x1, x + 34); else if (k === 'rope') { x0 -= 16; x1 += 16; y0 -= 20; } else if (k === 'pulldown') y0 = Math.min(y0, x); else if (k === 'barbell') y0 -= 6; }
  const v = [x0, y0, x1 - x0, y1 - y0].map(Math.round); seen.set(move, v); return v;
}
