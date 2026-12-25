// Paints a big gouache-style tree on a canvas.
//
// planTree() makes every random choice once (canopy shape, clumps, dabs, branches, splatter),
// from a fixed seed, so the same tree can be painted in any season's palette and the seasons
// line up exactly when they crossfade. paintTree() turns a plan + palette into pixels.
//
// The look follows a gouache painting: the canopy is built from tiered clumps, each with a
// darker underside, a mid body and a light top-left highlight; ragged dabs scatter past the
// edge; thin dark twigs peek through between clumps.

export const SEASONS = {
  spring: {
    label: 'spring',
    leaf: 'blossom',
    grass: ['#8fcb72', '#74b85c', '#a9d98e'],
    flowers: ['#f9a8c9', '#fde68a', '#ffffff'],
    // 0 light → 5 deepest edge accent
    leaves: ['#fff3f6', '#fddbe6', '#f9c1d5', '#f3a4c1', '#e889ac', '#d96d93'],
    ground: 'rgba(196, 214, 160, 0.45)',
    fall: [1, 2, 3, 4],
  },
  summer: {
    label: 'summer',
    leaf: 'leaf',
    grass: ['#76b45f', '#5e9e4d', '#94c97a'],
    flowers: ['#fde68a', '#ffffff'],
    leaves: ['#e6f4d2', '#cbe8ad', '#acd78c', '#8dc373', '#70aa60', '#558e4e'],
    ground: 'rgba(160, 196, 130, 0.45)',
    fall: [3, 4],
  },
  autumn: {
    label: 'autumn',
    leaf: 'leaf',
    grass: ['#b9ab5c', '#9c8f48', '#cdbf7c'],
    flowers: [],
    leaves: ['#fde5b4', '#fbcb8a', '#f7ae67', '#f1904e', '#e46d3e', '#d14f37'],
    ground: 'rgba(214, 190, 150, 0.45)',
    fall: [2, 3, 4, 5],
  },
  winter: {
    label: 'winter',
    leaf: 'snow',
    // snow-laden crown: whites with cool blue shadows
    leaves: ['#ffffff', '#fbfdff', '#f1f6fa', '#e4edf5', '#cfdce9', '#b6c8da'],
    ground: 'rgba(170, 190, 215, 0.35)',
    grass: ['#93a983', '#7f9670'],
    flowers: [],
    fall: [],
    snowGround: true,
  },
};

const BARK = { base: '#463a2c', light: '#66543f', dark: '#2e251b', twig: '#4b4a2c' };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A paint dab: a wobbly closed shape. Ragged ones have more, noisier points; flecks are
// angular little splats for the edges.
function makeDab(r, x, y, rx, ry, color, { ragged = false, fleck = false, rot } = {}) {
  const n = fleck ? 5 + Math.floor(r() * 3) : ragged ? 12 + Math.floor(r() * 5) : 9 + Math.floor(r() * 4);
  const lo = fleck ? 0.55 : ragged ? 0.62 : 0.74;
  const span = fleck ? 0.6 : ragged ? 0.55 : 0.38;
  const verts = Array.from({ length: n }, () => lo + r() * span);
  return { x, y, rx, ry, rot: rot ?? (r() - 0.5) * 0.35, color, verts, alpha: 0.88 + r() * 0.1, fleck };
}

/** All geometry for a tree that fits a w×h box. */
export function planTree(w, h, seed = 11) {
  const r = rng(seed);
  const rand = (a, b) => a + r() * (b - a);

  // a tall crown: taller than it is wide, on a longer trunk
  const FLAT = 1.22;
  const R = Math.min(w * 0.42, h * 0.29);
  const S = R * 2;
  const cx = w * 0.5;
  const groundY = h * 0.9;
  const trunkShow = h * 0.155; // trunk visible below the crown
  const cy = groundY - trunkShow - R * FLAT * 0.78;

  // canopy outline = union of lobes
  const lobes = [{ x: cx, y: cy, r: R * 0.62 }];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand(-0.2, 0.2);
    const d = R * rand(0.38, 0.5);
    lobes.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * FLAT, r: R * rand(0.4, 0.54) });
  }
  const inside = (x, y, shrink = 1) =>
    lobes.some((l) => Math.hypot(x - l.x, (y - l.y) / FLAT) < l.r * shrink);

  // underpainting: big dabs so the paper doesn't show through the middle
  const under = lobes.map((l) => makeDab(r, l.x, l.y, l.r * 0.95, l.r * 0.8, 3));

  // branches from the top of the trunk out into the canopy
  const trunkTop = { x: cx + rand(-R * 0.03, R * 0.03), y: cy + R * FLAT * 0.45 };
  const branches = [];
  const nBranches = 7;
  for (let i = 0; i < nBranches; i++) {
    const a = -Math.PI * (0.12 + (0.76 * i) / (nBranches - 1)) + rand(-0.12, 0.12);
    const len = R * rand(0.55, 0.85);
    const end = { x: trunkTop.x + Math.cos(a) * len, y: trunkTop.y + Math.sin(a) * len * FLAT * 1.1 };
    const ctrl = { x: (trunkTop.x + end.x) / 2 + rand(-R * 0.08, R * 0.08), y: (trunkTop.y + end.y) / 2 + rand(-R * 0.05, R * 0.1) };
    branches.push({ from: trunkTop, ctrl, to: end, width: R * rand(0.045, 0.06) });
    // a twig off each branch
    const t = rand(0.45, 0.7);
    const bx = (1 - t) * (1 - t) * trunkTop.x + 2 * (1 - t) * t * ctrl.x + t * t * end.x;
    const by = (1 - t) * (1 - t) * trunkTop.y + 2 * (1 - t) * t * ctrl.y + t * t * end.y;
    const ta = a + rand(-0.8, 0.8);
    const tl = R * rand(0.15, 0.28);
    branches.push({ from: { x: bx, y: by }, ctrl: { x: bx + Math.cos(ta) * tl * 0.5, y: by + Math.sin(ta) * tl * 0.5 - 4 }, to: { x: bx + Math.cos(ta) * tl, y: by + Math.sin(ta) * tl }, width: R * 0.022 });
  }

  // Tiered clumps, in rows from the top, painted top to bottom so each row overlaps the one
  // above: a dark underside, a mid body and a light top, all flat horizontal strokes.
  const clumps = [];
  const rowsN = 9;
  const top = cy - R * FLAT * 0.92;
  const bottom = cy + R * FLAT * 0.82;
  for (let row = 0; row < rowsN; row++) {
    const y0 = top + ((bottom - top) * row) / (rowsN - 1);
    // the canopy's width at this height
    let xl = cx;
    let xr = cx;
    for (let x = cx - R * 1.2; x <= cx + R * 1.2; x += 4) {
      if (inside(x, y0, 0.95)) {
        xl = Math.min(xl, x);
        xr = Math.max(xr, x);
      }
    }
    const span = xr - xl;
    if (span < R * 0.15) continue;
    const n = Math.max(2, Math.round(span / (R * 0.36)));
    for (let k = 0; k < n; k++) {
      const x = xl + (span * (k + 0.5)) / n + rand(-R * 0.06, R * 0.06);
      const y = y0 + rand(-R * 0.05, R * 0.05);
      const cr = R * rand(0.2, 0.29);
      const dabs = [];
      dabs.push(makeDab(r, x, y + cr * 0.32, cr * rand(0.85, 1.05), cr * rand(0.28, 0.36), r() < 0.5 ? 4 : 5, { ragged: true }));
      dabs.push(makeDab(r, x + rand(-0.3, 0.3) * cr, y + cr * 0.42, cr * rand(0.5, 0.7), cr * rand(0.16, 0.24), 4, { ragged: true }));
      for (let i = 0; i < 4; i++) dabs.push(makeDab(r, x + rand(-0.35, 0.35) * cr, y + rand(-0.12, 0.18) * cr, cr * rand(0.5, 0.78), cr * rand(0.26, 0.38), r() < 0.55 ? 2 : r() < 0.7 ? 3 : 1, { ragged: r() < 0.6 }));
      for (let i = 0; i < 3; i++) dabs.push(makeDab(r, x + rand(-0.45, 0.15) * cr, y - cr * rand(0.22, 0.4), cr * rand(0.3, 0.55), cr * rand(0.14, 0.22), r() < 0.6 ? 0 : 1));
      for (let i = 0; i < 3; i++) {
        const side = r() < 0.5 ? -1 : 1;
        dabs.push(makeDab(r, x + side * cr * rand(0.7, 0.95), y + rand(-0.1, 0.35) * cr, cr * rand(0.1, 0.18), cr * rand(0.07, 0.12), r() < 0.6 ? 5 : 4, { fleck: true, rot: rand(0, Math.PI) }));
      }
      clumps.push({ x, y, r: cr, dabs });
    }
  }

  // dark curved twigs on top, peeking between clumps, each with a fork or two
  const peeks = [];
  let guard = 0;
  while (peeks.length < 9 && guard++ < 800) {
    const x = cx + rand(-R * 0.75, R * 0.75);
    const y = cy + rand(-R * 0.55, R * 0.75) * FLAT;
    if (!inside(x, y, 0.78)) continue;
    if (peeks.some((q) => Math.hypot(q.x - x, q.y - y) < R * 0.28)) continue;
    const len = R * rand(0.12, 0.2);
    const a = -Math.PI / 2 + (x < cx ? -1 : 1) * rand(0.25, 0.8);
    const bend = rand(-0.5, 0.5);
    const forks = Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({ t: rand(0.35, 0.7), a: a + (r() < 0.5 ? -1 : 1) * rand(0.5, 0.9), len: len * rand(0.35, 0.55) }));
    peeks.push({ x, y, len, a, bend, forks, width: Math.max(1.6, R * rand(0.009, 0.013)) });
  }

  // individual leaves (or blossoms, or snow tufts) on the clump tops and around the edge
  const leaves = [];
  guard = 0;
  while (leaves.length < 150 && guard++ < 6000) {
    const edge = r() < 0.45;
    const x = cx + rand(-R * 1.1, R * 1.1);
    const y = cy + rand(-R * 1.1, R * 1.1) * FLAT;
    if (edge ? !inside(x, y, 1.08) || inside(x, y, 0.86) : !inside(x, y, 0.9)) continue;
    const size = R * rand(0.035, 0.06);
    leaves.push({ x, y, len: size, wid: size * rand(0.42, 0.55), rot: rand(-Math.PI, Math.PI), color: edge ? (r() < 0.6 ? 4 : 5) : Math.floor(r() * 4), petals: 5 });
  }

  // grass: short curved blades in a patch under the tree, densest near the trunk
  const grass = [];
  for (let i = 0; i < 260; i++) {
    const spread = (r() + r() + r()) / 3 - 0.5; // bell-shaped around the trunk
    const x = cx + spread * R * 2.1;
    const y = groundY + rand(-5, 9) * (R / 220) * (1 - Math.abs(spread));
    grass.push({ x, y, h: rand(6, 17) * (R / 220) * (1.1 - Math.abs(spread)), lean: rand(-0.5, 0.5), shade: Math.floor(r() * 3), w: rand(1, 1.8) });
  }
  const flowers = Array.from({ length: 14 }, () => ({ x: cx + rand(-1, 1) * R * 0.9, y: groundY + rand(-3, 6) * (R / 220), s: rand(1.5, 2.6) * (R / 220), c: Math.floor(r() * 3) }));

  // ragged splatter just past the outline, plus a few specks
  const splatter = [];
  guard = 0;
  while (splatter.length < 230 && guard++ < 6000) {
    const l = lobes[1 + Math.floor(r() * (lobes.length - 1))];
    const a = rand(0, Math.PI * 2);
    const d = l.r * rand(0.9, 1.14);
    const x = l.x + Math.cos(a) * d;
    const y = l.y + Math.sin(a) * d * FLAT;
    if (inside(x, y, 0.88)) continue;
    const s = rand(3, 10) * (R / 240);
    splatter.push(makeDab(r, x, y, s, s * rand(0.4, 0.75), r() < 0.55 ? 5 : r() < 0.6 ? 4 : 3, { fleck: true, rot: rand(0, Math.PI) }));
  }
  const specks = Array.from({ length: 70 }, () => ({
    x: cx + rand(-R * 1.1, R * 1.1),
    y: cy + rand(-R * 1.05, R * 1.05) * FLAT,
    s: rand(0.8, 2) * (R / 240),
  })).filter((p) => inside(p.x, p.y, 1.12));

  // trunk: tapered, a gentle lean, flared roots
  const trunk = { baseY: groundY, topY: trunkTop.y, x: cx, topX: trunkTop.x, baseW: R * 0.24, topW: R * 0.12, lean: rand(-R * 0.03, R * 0.03), streaks: Array.from({ length: 9 }, () => ({ t0: rand(0.05, 0.6), t1: rand(0.6, 0.98), off: rand(-0.35, 0.35), light: r() < 0.5 })) };

  // perches for butterflies: tops of the highest clumps, spread across the crown
  const perches = [];
  for (const c of [...clumps].sort((a, b) => a.y - b.y)) {
    if (perches.length >= 8) break;
    const p = { x: c.x, y: c.y - c.r * 0.5 };
    if (perches.every((q) => Math.abs(q.x - p.x) > R * 0.22 || Math.abs(q.y - p.y) > R * 0.25)) perches.push(p);
  }

  return {
    w,
    h,
    R,
    cx,
    cy,
    groundY,
    under,
    branches,
    clumps,
    peeks,
    splatter,
    specks,
    trunk,
    perches,
    leaves,
    grass,
    flowers,
    canopy: { x: cx - R * 1.05, y: cy - R * FLAT * 1.05, w: R * 2.1, h: R * FLAT * 2.1 },
    // where the snowman stands, and the strip of ground you can roll snow on
    snowmanX: Math.min(w - R * 0.25, cx + R * 0.78),
    ground: { y: groundY, x0: Math.max(8, cx - R * 1.3), x1: Math.min(w - 8, cx + R * 1.3) },
  };
}

function drawDab(g, d, palette) {
  const n = d.verts.length;
  const pts = d.verts.map((k, i) => {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * d.rx * k;
    const y = Math.sin(a) * d.ry * k;
    const c = Math.cos(d.rot);
    const s = Math.sin(d.rot);
    return [d.x + x * c - y * s, d.y + x * s + y * c];
  });
  g.globalAlpha = d.alpha;
  g.fillStyle = palette[d.color];
  g.beginPath();
  if (d.fleck) {
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    return;
  }
  // smooth closed curve through the midpoints: soft but still crisp-edged, like gouache
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let m = mid(pts[n - 1], pts[0]);
  g.moveTo(m[0], m[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    m = mid(p, q);
    g.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  g.closePath();
  g.fill();
}

function strokeBranch(g, b, color) {
  // tapered: several passes, thinner toward the tip
  const steps = 14;
  let prev = b.from;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * b.from.x + 2 * (1 - t) * t * b.ctrl.x + t * t * b.to.x;
    const y = (1 - t) * (1 - t) * b.from.y + 2 * (1 - t) * t * b.ctrl.y + t * t * b.to.y;
    g.lineWidth = Math.max(1.2, b.width * (1 - t * 0.8));
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(prev.x, prev.y);
    g.lineTo(x, y);
    g.stroke();
    prev = { x, y };
  }
}

/** A single leaf (pointed, with a midrib), blossom (five petals) or snow tuft, centred on 0,0. */
export function drawLeafShape(g, shape, len, wid, color) {
  if (shape === 'blossom') {
    g.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.beginPath();
      g.ellipse(Math.cos(a) * len * 0.45, Math.sin(a) * len * 0.45, len * 0.42, len * 0.32, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#f3c77d';
    g.beginPath();
    g.arc(0, 0, len * 0.2, 0, Math.PI * 2);
    g.fill();
    return;
  }
  if (shape === 'snow') {
    g.fillStyle = 'rgba(150, 175, 205, 0.45)';
    g.beginPath();
    g.ellipse(0, wid * 0.35, len * 0.9, wid * 0.7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(0, 0, len * 0.9, wid * 0.75, 0, 0, Math.PI * 2);
    g.fill();
    return;
  }
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-len, 0);
  g.quadraticCurveTo(0, -wid * 1.25, len, 0);
  g.quadraticCurveTo(0, wid * 1.25, -len, 0);
  g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  g.lineWidth = Math.max(0.5, wid * 0.14);
  g.beginPath();
  g.moveTo(-len * 0.85, 0);
  g.lineTo(len * 0.7, 0);
  g.stroke();
}

function drawGrass(g, plan, season, only = 1) {
  const cols = SEASONS[season].grass;
  plan.grass.forEach((b, i) => {
    if (only < 1 && (i * 7919) % 100 > only * 100) return;
    g.strokeStyle = cols[b.shade % cols.length];
    g.lineWidth = b.w;
    g.beginPath();
    g.moveTo(b.x, b.y);
    g.quadraticCurveTo(b.x + b.lean * b.h * 0.3, b.y - b.h * 0.6, b.x + b.lean * b.h, b.y - b.h);
    g.stroke();
  });
}

function drawSnowDrift(g, plan) {
  const { cx, groundY, R } = plan;
  const w = R * 1.15;
  g.save();
  g.translate(cx, groundY + R * 0.02);
  g.scale(1, 0.12);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, w);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.65, 'rgba(240, 245, 250, 0.95)');
  grad.addColorStop(1, 'rgba(225, 233, 242, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, w, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Paint `plan` onto a cleared, transparent context using `season`'s colours. */
export function paintTree(g, plan, season) {
  const palette = SEASONS[season].leaves;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // ground wash: a soft ellipse that fades out well before the panel edge
  const gw = plan.R * 1.05;
  g.save();
  g.translate(plan.cx, plan.groundY);
  g.scale(1, 0.13);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, gw);
  grad.addColorStop(0, SEASONS[season].ground);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, gw, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // trunk
  const t = plan.trunk;
  const left = (k) => t.x - (t.baseW / 2) * (1 - k) - (t.topW / 2) * k + t.lean * k * k;
  const right = (k) => t.x + (t.baseW / 2) * (1 - k) + (t.topW / 2) * k + t.lean * k * k;
  const yAt = (k) => t.baseY + (t.topY - t.baseY) * k;
  g.fillStyle = BARK.base;
  g.beginPath();
  g.moveTo(left(0) - t.baseW * 0.35, t.baseY + 2); // root flare
  g.quadraticCurveTo(left(0.05), yAt(0.04), left(0.15), yAt(0.15));
  for (let k = 0.15; k <= 1.001; k += 0.05) g.lineTo(left(k), yAt(k));
  for (let k = 1; k >= 0.15; k -= 0.05) g.lineTo(right(k), yAt(k));
  g.quadraticCurveTo(right(0.05), yAt(0.04), right(0) + t.baseW * 0.35, t.baseY + 2);
  g.closePath();
  g.fill();
  for (const s of t.streaks) {
    g.strokeStyle = s.light ? BARK.light : BARK.dark;
    g.lineWidth = Math.max(1, t.topW * 0.12);
    g.globalAlpha = 0.7;
    g.beginPath();
    for (let k = s.t0; k <= s.t1; k += 0.05) {
      const x = (left(k) + right(k)) / 2 + ((right(k) - left(k)) / 2) * s.off;
      if (k === s.t0) g.moveTo(x, yAt(k));
      else g.lineTo(x, yAt(k));
    }
    g.stroke();
  }
  g.globalAlpha = 1;

  for (const d of plan.under) drawDab(g, d, palette);
  for (const b of plan.branches) strokeBranch(g, b, BARK.base);
  for (const c of plan.clumps) for (const d of c.dabs) drawDab(g, d, palette);

  // twigs peeking through
  g.globalAlpha = 0.92;
  g.strokeStyle = BARK.twig;
  for (const p of plan.peeks) {
    const ex = p.x + Math.cos(p.a) * p.len;
    const ey = p.y + Math.sin(p.a) * p.len;
    const mx = (p.x + ex) / 2 + Math.cos(p.a + Math.PI / 2) * p.len * p.bend * 0.4;
    const my = (p.y + ey) / 2 + Math.sin(p.a + Math.PI / 2) * p.len * p.bend * 0.4;
    g.lineWidth = p.width;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.quadraticCurveTo(mx, my, ex, ey);
    g.stroke();
    g.lineWidth = p.width * 0.75;
    for (const f of p.forks) {
      const t = f.t;
      const fx = (1 - t) * (1 - t) * p.x + 2 * (1 - t) * t * mx + t * t * ex;
      const fy = (1 - t) * (1 - t) * p.y + 2 * (1 - t) * t * my + t * t * ey;
      g.beginPath();
      g.moveTo(fx, fy);
      g.quadraticCurveTo(fx + Math.cos(f.a) * f.len * 0.6, fy + Math.sin(f.a) * f.len * 0.4, fx + Math.cos(f.a) * f.len, fy + Math.sin(f.a) * f.len);
      g.stroke();
    }
  }

  // individual leaves / blossoms / snow tufts
  const shape = SEASONS[season].leaf;
  g.globalAlpha = 0.95;
  for (const l of plan.leaves) {
    g.save();
    g.translate(l.x, l.y);
    g.rotate(shape === 'snow' ? 0 : l.rot);
    drawLeafShape(g, shape, shape === 'blossom' ? l.len * 0.8 : l.len, l.wid, palette[shape === 'snow' ? Math.min(l.color, 1) : l.color]);
    g.restore();
  }

  for (const d of plan.splatter) drawDab(g, d, palette);
  g.globalAlpha = 0.7;
  g.fillStyle = palette[5];
  for (const s of plan.specks) g.fillRect(s.x, s.y, s.s, s.s);

  // grass under the tree (in winter, a snow drift with a few blades poking through)
  g.globalAlpha = 1;
  g.lineCap = 'round';
  if (SEASONS[season].snowGround) {
    drawSnowDrift(g, plan);
    drawGrass(g, plan, season, 0.12);
  } else {
    drawGrass(g, plan, season);
    const fc = SEASONS[season].flowers;
    if (fc.length) {
      for (const f of plan.flowers) {
        g.fillStyle = fc[f.c % fc.length];
        g.beginPath();
        g.arc(f.x, f.y - 3, f.s, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  g.restore();
}
