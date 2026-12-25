// Painted characters for the scene under the tree: a zebu cow, her calf, a
// spotted deer, a peacock and small birds. Soft cartoon style: flat fills with a thin darker
// outline around each silhouette.
//
// Everything is drawn in "units" (the scene scales them so 100 units = the tree's radius), with
// the origin on the ground under the character. Animals face right; pass dir -1 to flip.

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

function ell(g, x, y, rx, ry, rot = 0) {
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
}

// a limb from (x0,y0) to (x1,y1), w0 wide at the start and w1 at the end, round at both ends
function taperPath(g, x0, y0, w0, x1, y1, w1) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  g.moveTo(x0 + (nx * w0) / 2, y0 + (ny * w0) / 2);
  g.lineTo(x1 + (nx * w1) / 2, y1 + (ny * w1) / 2);
  g.lineTo(x1 - (nx * w1) / 2, y1 - (ny * w1) / 2);
  g.lineTo(x0 - (nx * w0) / 2, y0 - (ny * w0) / 2);
  g.closePath();
  // the end caps wind the same way as the quad, so overlaps add up instead of cancelling
  // into holes under the nonzero fill rule
  g.moveTo(x0 + w0 / 2, y0);
  g.arc(x0, y0, w0 / 2, 0, TAU, true);
  g.moveTo(x1 + w1 / 2, y1);
  g.arc(x1, y1, w1 / 2, 0, TAU, true);
}

function curvePath(g, pts, w0, w1, steps = 10) {
  // a tapered quadratic curve (tails, horns, necks), as a chain of tapered segments
  const [p0, p1, p2] = pts;
  let prev = p0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0];
    const y = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1];
    taperPath(g, prev[0], prev[1], lerp(w0, w1, (i - 1) / steps), x, y, lerp(w0, w1, t));
    prev = [x, y];
  }
}

// Paints a list of parts twice: first every silhouette in the outline colour, a little
// fatter, then the fills on top. So only the outside edge of the animal gets a line.
function paintParts(g, parts, outline, lw) {
  g.fillStyle = outline;
  g.strokeStyle = outline;
  g.lineWidth = lw * 2;
  g.lineJoin = 'round';
  for (const p of parts) {
    if (p.noOutline) continue;
    g.save();
    if (p.at) p.at(g);
    g.beginPath();
    p.path(g);
    g.fill();
    g.stroke();
    g.restore();
  }
  for (const p of parts) {
    g.save();
    if (p.at) p.at(g);
    g.beginPath();
    p.path(g);
    g.fillStyle = p.fill;
    g.fill();
    if (p.after) p.after(g);
    g.restore();
  }
}

function drawEye(g, e, closed, colors, px) {
  if (closed) {
    g.strokeStyle = colors.outline;
    g.lineWidth = Math.max(px, e.r * 0.35);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(e.x, e.y - e.r * 0.2, e.r * 1.05, 0.25, Math.PI - 0.25);
    g.stroke();
    if (e.lashes) {
      for (let i = 0; i < 3; i++) {
        const a = 0.6 + i * 0.75;
        g.beginPath();
        g.moveTo(e.x + Math.cos(a) * e.r * 1.05, e.y - e.r * 0.2 + Math.sin(a) * e.r * 1.05);
        g.lineTo(e.x + Math.cos(a) * e.r * 1.6, e.y - e.r * 0.2 + Math.sin(a) * e.r * 1.6);
        g.stroke();
      }
    }
    return;
  }
  g.fillStyle = '#fffdf8';
  g.beginPath();
  ell(g, e.x, e.y, e.r * 1.2, e.r, -0.1);
  g.fill();
  g.fillStyle = colors.eye;
  g.beginPath();
  ell(g, e.x + e.r * 0.25, e.y + e.r * 0.05, e.r * 0.8, e.r * 0.85);
  g.fill();
  g.fillStyle = '#1b1210';
  g.beginPath();
  ell(g, e.x + e.r * 0.35, e.y + e.r * 0.08, e.r * 0.42, e.r * 0.46);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  ell(g, e.x + e.r * 0.05, e.y - e.r * 0.3, e.r * 0.24, e.r * 0.24);
  g.fill();
  g.strokeStyle = colors.outline;
  g.lineWidth = Math.max(px * 0.8, e.r * 0.22);
  g.lineCap = 'round';
  g.beginPath();
  g.ellipse(e.x, e.y, e.r * 1.2, e.r, -0.1, Math.PI * 1.05, Math.PI * 1.95);
  g.stroke();
  if (e.lashes) {
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * (1.08 + i * 0.13);
      g.beginPath();
      g.moveTo(e.x + Math.cos(a) * e.r * 1.2, e.y + Math.sin(a) * e.r);
      g.lineTo(e.x + Math.cos(a) * e.r * 1.75 - e.r * 0.25, e.y + Math.sin(a) * e.r * 1.6);
      g.stroke();
    }
  }
  if (e.brow) {
    g.strokeStyle = e.brow;
    g.lineWidth = Math.max(px, e.r * 0.32);
    g.beginPath();
    g.arc(e.x + e.r * 0.1, e.y + e.r * 0.4, e.r * 1.9, Math.PI * 1.28, Math.PI * 1.62);
    g.stroke();
  }
}

// ---------------------------------------------------------------------------------------------
// four-legged animals (cow, calf, deer) share one rig

export const COW = {
  body: { rx: 24, ry: 11.5, y: 29 },
  legW: 4.4,
  legs: [
    { x: 18, far: true, front: true, phase: Math.PI },
    { x: -14, far: true, phase: 0 },
    { x: 14, front: true, phase: 0 },
    { x: -18, phase: Math.PI },
  ],
  neck: { dx: 17, dy: -7, w0: 15, w1: 9.5 },
  head: { rx: 6.8, ry: 6, rot: 0.6, snout: { dx: 6.2, rx: 6.2, ry: 4.7 }, muzzle: { x: 10.6, y: 1, rx: 3.7, ry: 4 } },
  eye: { x: 0.6, y: -1.6, r: 1.75, lashes: true, brow: '#7a4b2e' },
  ear: { x: -4.4, y: -2.2, len: 7.5, wid: 2.9, rot: Math.PI * 0.93 },
  horns: { base: [-1.4, -5.2], ctrl: [-0.6, -12.5], tip: [-5.6, -15.5], w0: 3, w1: 0.9 },
  hump: { x: 11, y: -10, rx: 8.5, ry: 6.8 },
  dewlap: true,
  bell: true,
  tail: { len: 17, tuft: '#6d4a32' },
  colors: {
    body: '#dcb27f', shade: '#c79763', belly: '#efd6ae', leg: '#d3a873', legFar: '#b58a59',
    hoof: '#4d3426', outline: '#8b6440', muzzle: '#7a4a33', earIn: '#e8a68f', horn: '#5c3649',
    hornFar: '#462838', eye: '#6b3a1f',
  },
};

export const CALF = {
  body: { rx: 13.5, ry: 7.4, y: 20 },
  legW: 3,
  legs: [
    { x: 10, far: true, front: true, phase: Math.PI },
    { x: -7.5, far: true, phase: 0 },
    { x: 7.5, front: true, phase: 0 },
    { x: -10, phase: Math.PI },
  ],
  neck: { dx: 8.5, dy: -6.5, w0: 8.5, w1: 6.5 },
  head: { rx: 6.4, ry: 6.2, rot: 0.32, snout: { dx: 4.6, rx: 4.6, ry: 3.8 }, muzzle: { x: 8.2, y: 1.2, rx: 3, ry: 2.9 } },
  eye: { x: 1.4, y: -1.3, r: 2.2, lashes: true, brow: '#8a5634' },
  ear: { x: -3.6, y: -2.8, len: 7, wid: 3.4, rot: Math.PI * 0.86 },
  tail: { len: 9, tuft: '#e3b4a6' },
  colors: {
    body: '#f7e6dc', shade: '#ebcabc', belly: '#fff5ef', leg: '#f1dbcf', legFar: '#dfbfb1',
    hoof: '#b98877', outline: '#c29483', muzzle: '#e99f8b', earIn: '#f3a9a4', eye: '#8a4b2b',
  },
};

export const DEER = {
  body: { rx: 16, ry: 7.6, y: 31 },
  legW: 2.5,
  legs: [
    { x: 13, far: true, front: true, phase: Math.PI },
    { x: -9, far: true, phase: 0 },
    { x: 10.5, front: true, phase: 0 },
    { x: -12, phase: Math.PI },
  ],
  neck: { dx: 8.5, dy: -18, w0: 8, w1: 5 },
  head: { rx: 4.6, ry: 3.9, rot: 0.5, snout: { dx: 4.4, rx: 4, ry: 2.6 }, muzzle: { x: 8, y: 0.6, rx: 1.5, ry: 1.4 } },
  eye: { x: 0.6, y: -0.9, r: 1.45, lashes: true },
  ear: { x: -2.2, y: -2.8, len: 6.8, wid: 2.7, rot: -Math.PI * 0.62 },
  tail: { len: 6, tuft: null, short: true },
  spots: [
    [-10, -3.5], [-6, -5.2], [-2, -4], [2, -5.4], [6, -4.2], [10, -3], [-12, 0], [-8, -1],
    [-3.5, -0.6], [1, -1.6], [5.5, -0.8], [-5, 2], [0, 1.8], [8, -6],
  ],
  colors: {
    body: '#eab95c', shade: '#d49e45', belly: '#f8e8b8', leg: '#e2ae54', legFar: '#c69140',
    hoof: '#5a3a2c', outline: '#a7752f', muzzle: '#4a3024', earIn: '#f3cda3', eye: '#3a2a20',
  },
};

/**
 * s: walk (phase, radians), moving (0..1), lie (0..1), dir (1 | -1), blink (true = eyes shut),
 * tail (seconds, for the swish), ear (0..1 flick), nod (0..1 head down), px (one screen pixel in units)
 */
export function drawQuad(g, cfg, s) {
  const C = cfg.colors;
  const { rx, ry } = cfg.body;
  const lw = Math.max(s.px * 0.9, 0.45);
  const drop = s.lie * (cfg.body.y - ry * 1.05);
  const bob = s.moving * Math.abs(Math.sin(s.walk)) * 0.8;
  const by = -cfg.body.y + drop - bob; // body centre
  const hipY = by + ry * 0.35;
  const legLen = cfg.body.y - ry * 0.35;

  g.save();
  g.scale(s.dir, 1);

  g.fillStyle = 'rgba(45, 35, 25, 0.16)';
  g.beginPath();
  ell(g, 2, 0.4, rx * 1.2, 2.8 + s.lie);
  g.fill();

  const parts = [];
  const leg = (L) => ({
    fill: L.far ? C.legFar : C.leg,
    path: (c) => {
      const len = legLen * (1 - s.lie * 0.9);
      const a = s.moving * Math.sin(s.walk + L.phase) * 0.45;
      const lift = s.moving * Math.max(0, Math.sin(s.walk + L.phase + 1.4)) * 0.6;
      const kx = L.x + Math.sin(a) * len * 0.5;
      const ky = hipY + Math.cos(a) * len * 0.5;
      const b = a + (L.front ? lift : -lift);
      const fx = kx + Math.sin(b) * len * 0.5;
      const fy = ky + Math.cos(b) * len * 0.5;
      taperPath(c, L.x, hipY, cfg.legW * 1.4, kx, ky, cfg.legW);
      taperPath(c, kx, ky, cfg.legW, fx, fy, cfg.legW * 0.82);
    },
  });
  const hooves = (L) => ({
    fill: C.hoof,
    noOutline: true,
    path: (c) => {
      if (s.lie > 0.6) return;
      const len = legLen * (1 - s.lie * 0.9);
      const a = s.moving * Math.sin(s.walk + L.phase) * 0.45;
      const lift = s.moving * Math.max(0, Math.sin(s.walk + L.phase + 1.4)) * 0.6;
      const b = a + (L.front ? lift : -lift);
      const fx = L.x + Math.sin(a) * len * 0.5 + Math.sin(b) * len * 0.5;
      const fy = hipY + Math.cos(a) * len * 0.5 + Math.cos(b) * len * 0.5;
      ell(c, fx + 0.3, fy + cfg.legW * 0.1, cfg.legW * 0.55, cfg.legW * 0.42);
    },
  });

  cfg.legs.filter((L) => L.far).forEach((L) => parts.push(leg(L), hooves(L)));

  // tail, swishing
  const tailBase = [-rx * 0.96, by - ry * 0.45];
  const swish = Math.sin(s.tail * 2.2) * 0.25 + Math.sin(s.tail * 0.7) * 0.15;
  const tl = cfg.tail.len;
  const tailEnd = cfg.tail.short
    ? [tailBase[0] - 2.5, tailBase[1] + tl * 0.8]
    : s.lie > 0.5
      ? [tailBase[0] - tl * 0.5, Math.min(-1, tailBase[1] + tl * 0.8)]
      : [tailBase[0] - 2 + Math.sin(swish) * tl * 0.35, tailBase[1] + tl * 0.95];
  parts.push({
    fill: cfg.tail.short ? '#fff2d8' : C.shade,
    path: (c) => curvePath(c, [tailBase, [tailBase[0] - 4, tailBase[1] + tl * 0.3], tailEnd], cfg.tail.short ? 3.4 : 1.6, cfg.tail.short ? 2.2 : 1.1, 8),
  });
  if (cfg.tail.tuft) {
    parts.push({ fill: cfg.tail.tuft, path: (c) => ell(c, tailEnd[0], tailEnd[1] + 1, 1.6, 2.6, swish * 0.4) });
  }

  // hump (zebu), body, neck
  if (cfg.hump) parts.push({ fill: C.body, path: (c) => ell(c, cfg.hump.x, by + cfg.hump.y, cfg.hump.rx, cfg.hump.ry, -0.15) });
  const neckBase = [rx * 0.66, by - ry * 0.3];
  const nod = s.nod || 0;
  const headPt = [
    neckBase[0] + cfg.neck.dx + Math.sin(s.walk * 2) * 0.5 * s.moving,
    neckBase[1] + cfg.neck.dy + nod * 4 + Math.abs(Math.sin(s.walk)) * 0.6 * s.moving,
  ];
  parts.push({
    fill: C.body,
    path: (c) => ell(c, 0, by, rx, ry),
    after: (c) => {
      // belly light, haunch shade, spots
      c.save();
      c.beginPath();
      ell(c, 0, by, rx, ry);
      c.clip();
      c.fillStyle = C.belly;
      c.beginPath();
      ell(c, 1, by + ry * 0.85, rx * 0.85, ry * 0.5);
      c.fill();
      c.globalAlpha = 0.55;
      c.fillStyle = C.shade;
      c.beginPath();
      ell(c, -rx * 0.62, by + ry * 0.1, rx * 0.4, ry * 0.95);
      c.fill();
      c.restore();
      if (cfg.spots) {
        c.fillStyle = 'rgba(255, 250, 230, 0.9)';
        for (const [sx, sy] of cfg.spots) {
          c.beginPath();
          ell(c, sx, by + sy, 0.85, 0.7);
          c.fill();
        }
      }
    },
  });
  if (cfg.hump) {
    parts.push({ fill: C.body, noOutline: true, path: (c) => ell(c, cfg.hump.x, by + cfg.hump.y + 1.5, cfg.hump.rx * 0.92, cfg.hump.ry * 0.85, -0.15) });
  }
  parts.push({
    fill: C.body,
    path: (c) => taperPath(c, neckBase[0], neckBase[1], cfg.neck.w0, headPt[0], headPt[1], cfg.neck.w1),
  });
  if (cfg.dewlap) {
    parts.push({
      fill: C.belly,
      path: (c) => {
        c.moveTo(neckBase[0] - 2, by + ry * 0.55);
        c.quadraticCurveTo(neckBase[0] + 6, by + ry * 1.25, headPt[0] - 1, headPt[1] + 4.5);
        c.lineTo(headPt[0] - 3, headPt[1]);
        c.lineTo(neckBase[0] - 4, by);
        c.closePath();
      },
    });
  }

  cfg.legs.filter((L) => !L.far).forEach((L) => parts.push(leg(L), hooves(L)));
  // lying down: the folded foreleg shows in front of the chest
  if (s.lie > 0.4) {
    const fl = cfg.legs.find((L) => L.front && !L.far);
    parts.push({
      fill: C.leg,
      path: (c) => taperPath(c, fl.x - 1, -cfg.legW * 0.6, cfg.legW * 1.1, fl.x + legLen * 0.38 * s.lie, -cfg.legW * 0.5, cfg.legW * 0.85),
    });
  }

  // head
  const H = cfg.head;
  const headRot = H.rot + nod * 0.35;
  const atHead = (c) => {
    c.translate(headPt[0], headPt[1]);
    c.rotate(headRot);
  };
  const E = cfg.ear;
  const earRot = E.rot + (s.ear || 0) * 0.5 * Math.sign(E.rot);
  const earPath = (c, scale) => {
    c.translate(E.x, E.y);
    c.rotate(earRot);
    ell(c, E.len * 0.5, 0, E.len * 0.55 * scale, E.wid * 0.5 * scale);
  };
  if (cfg.horns) {
    const h = cfg.horns;
    parts.push({ fill: C.hornFar, at: atHead, path: (c) => curvePath(c, [[h.base[0] + 2.6, h.base[1] + 0.4], [h.ctrl[0] + 2.8, h.ctrl[1]], [h.tip[0] + 3.4, h.tip[1] + 0.6]], h.w0, h.w1, 8) });
  }
  parts.push({
    fill: C.body,
    at: atHead,
    path: (c) => {
      ell(c, 0, 0, H.rx, H.ry);
      ell(c, H.snout.dx, H.ry * 0.25, H.snout.rx, H.snout.ry);
    },
    after: (c) => {
      c.fillStyle = C.muzzle;
      c.beginPath();
      ell(c, H.muzzle.x, H.muzzle.y, H.muzzle.rx, H.muzzle.ry);
      c.fill();
      c.fillStyle = 'rgba(30, 15, 10, 0.55)';
      c.beginPath();
      ell(c, H.muzzle.x + H.muzzle.rx * 0.35, H.muzzle.y - H.muzzle.ry * 0.15, H.muzzle.rx * 0.22, H.muzzle.ry * 0.16, 0.4);
      c.fill();
      // a little smile
      c.strokeStyle = C.outline;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(H.muzzle.x - H.muzzle.rx * 0.6, H.muzzle.y + H.muzzle.ry * 0.25, H.muzzle.rx * 0.7, 0.4, 1.5);
      c.stroke();
      drawEye(c, cfg.eye, s.blink, C, lw);
    },
  });
  parts.push({
    fill: C.body,
    at: (c) => {
      atHead(c);
    },
    path: (c) => earPath(c, 1),
    after: (c) => {
      c.fillStyle = C.earIn;
      c.beginPath();
      ell(c, E.len * 0.55, 0, E.len * 0.38, E.wid * 0.28);
      c.fill();
    },
  });
  if (cfg.horns) {
    const h = cfg.horns;
    parts.push({ fill: C.horn, at: atHead, path: (c) => curvePath(c, [h.base, h.ctrl, h.tip], h.w0, h.w1, 8) });
  }

  paintParts(g, parts, C.outline, lw);

  // the neck strap and bell, over everything
  if (cfg.bell) {
    const t = 0.55;
    const nx = lerp(neckBase[0], headPt[0], t);
    const ny = lerp(neckBase[1], headPt[1], t);
    const a = Math.atan2(headPt[1] - neckBase[1], headPt[0] - neckBase[0]) + Math.PI / 2;
    const half = cfg.neck.w0 * 0.42;
    g.strokeStyle = '#3d2a22';
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(nx - Math.cos(a) * half, ny - Math.sin(a) * half);
    g.lineTo(nx + Math.cos(a) * half, ny + Math.sin(a) * half);
    g.stroke();
    const bx = nx + Math.cos(a) * half;
    const byy = ny + Math.sin(a) * half + 1.8 + Math.sin(s.walk * 2) * 0.4 * s.moving;
    g.fillStyle = '#d9a640';
    g.beginPath();
    ell(g, bx, byy, 1.6, 1.9);
    g.fill();
    g.fillStyle = '#8a6420';
    g.beginPath();
    ell(g, bx, byy + 1.2, 0.6, 0.45);
    g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------------------------------------

/** s: dir, walk, moving, fan (0..1), t (seconds), blink, px */
export function drawPeacock(g, s) {
  const lw = Math.max(s.px * 0.9, 0.45);
  g.save();
  g.scale(s.dir, 1);
  const bob = s.moving * Math.abs(Math.sin(s.walk)) * 0.8;
  const base = [-3.5, -13 - bob]; // where the train meets the body

  g.fillStyle = 'rgba(30, 40, 45, 0.15)';
  g.beginPath();
  ell(g, -8 + s.fan * 6, 0.4, 20 - s.fan * 8, 2.4);
  g.fill();

  // the train: closed, it trails on the ground; open, it fans up in a half circle behind
  const N = 26;
  const f = s.fan;
  const feathers = [];
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const closed = Math.PI - 0.2 + (k - 0.5) * 0.2;
    const open = Math.PI * 0.98 + k * Math.PI * 0.95;
    const quiver = Math.sin(s.t * 34 + i * 1.7) * 0.012 * f;
    const a = lerp(closed, open, f) + quiver;
    const len = lerp(36 + Math.sin(i * 2.3) * 3, 31 + (i % 2) * 3, f);
    feathers.push({ a, len });
  }
  if (f < 0.98) {
    g.globalAlpha = 1 - f;
    g.fillStyle = '#466f38';
    g.beginPath();
    g.moveTo(base[0], base[1] - 1.5);
    g.quadraticCurveTo(-22, base[1] + 2, -38, -0.8);
    g.lineTo(-36, 0.4);
    g.quadraticCurveTo(-20, 0, base[0] + 1, base[1] + 4);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }
  g.lineCap = 'round';
  for (const fe of feathers) {
    const ex = base[0] + Math.cos(fe.a) * fe.len;
    const ey = Math.min(0, base[1] + Math.sin(fe.a) * fe.len);
    g.strokeStyle = '#5f8a3c';
    g.lineWidth = 2.2 + f * 1.4;
    g.beginPath();
    g.moveTo(base[0], base[1]);
    g.lineTo(ex, ey);
    g.stroke();
  }
  for (const fe of feathers) {
    const ex = base[0] + Math.cos(fe.a) * fe.len;
    const ey = Math.min(-0.8, base[1] + Math.sin(fe.a) * fe.len);
    const sz = 1.2 + f * 0.6;
    g.save();
    g.translate(ex, ey);
    g.rotate(fe.a);
    g.fillStyle = '#3f7d3a';
    g.beginPath();
    ell(g, 0, 0, 3 * sz, 2.3 * sz);
    g.fill();
    g.fillStyle = '#c9a33a';
    g.beginPath();
    ell(g, 0.2, 0, 2.1 * sz, 1.65 * sz);
    g.fill();
    g.fillStyle = '#2a73b8';
    g.beginPath();
    ell(g, 0.35, 0, 1.4 * sz, 1.1 * sz);
    g.fill();
    g.fillStyle = '#13244a';
    g.beginPath();
    ell(g, 0.5, 0, 0.75 * sz, 0.65 * sz);
    g.fill();
    g.restore();
  }

  // legs
  const legY = -9 - bob;
  g.strokeStyle = '#8e8a84';
  g.lineWidth = 1.1;
  for (const [x, ph] of [[-0.5, 0], [2, Math.PI]]) {
    const a = s.moving * Math.sin(s.walk + ph) * 0.5;
    const fx = x + Math.sin(a) * 9;
    g.beginPath();
    g.moveTo(x, legY);
    g.lineTo(fx, -0.4);
    g.lineTo(fx + 1.8, -0.2);
    g.stroke();
  }

  // body, wing, neck, head
  const headBob = s.moving * Math.sin(s.walk * 2) * 1.4;
  const head = [6.5 + headBob, -32 - bob];
  const parts = [
    { fill: '#1c5ea5', path: (c) => ell(c, 0.5, -14.5 - bob, 7.8, 6, -0.35) },
    { fill: '#1f6eb8', path: (c) => curvePath(c, [[3.5, -18 - bob], [5.5, -25 - bob], head], 5.4, 2.8, 8) },
    { fill: '#2178c4', path: (c) => ell(c, head[0], head[1], 2.4, 2.2) },
  ];
  paintParts(g, parts, '#123b6a', lw);
  // barred wing
  g.fillStyle = '#b39a67';
  g.beginPath();
  ell(g, -1.6, -13.8 - bob, 5.2, 3.5, -0.25);
  g.fill();
  g.strokeStyle = '#6f5a36';
  g.lineWidth = 0.55;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(-5 + i * 2.2, -16.4 - bob + i * 0.3);
    g.lineTo(-4 + i * 2.2, -11.6 - bob + i * 0.3);
    g.stroke();
  }
  // face: white stripe, eye, beak
  g.fillStyle = '#ffffff';
  g.beginPath();
  ell(g, head[0] + 0.5, head[1] - 0.2, 1.3, 0.55, -0.2);
  g.fill();
  g.fillStyle = '#111';
  g.beginPath();
  ell(g, head[0] + 0.9, head[1] - 0.3, 0.42, s.blink ? 0.1 : 0.42);
  g.fill();
  g.fillStyle = '#9a8f7c';
  g.beginPath();
  g.moveTo(head[0] + 2.2, head[1] - 0.6);
  g.lineTo(head[0] + 4.4, head[1] + 0.3);
  g.lineTo(head[0] + 2.1, head[1] + 0.8);
  g.closePath();
  g.fill();
  // crest
  g.strokeStyle = '#1f4f86';
  g.lineWidth = 0.4;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 - 0.5 + i * 0.22;
    const ex = head[0] - 0.4 + Math.cos(a) * 4.2;
    const ey = head[1] - 1.6 + Math.sin(a) * 4.2;
    g.beginPath();
    g.moveTo(head[0] - 0.4, head[1] - 1.6);
    g.lineTo(ex, ey);
    g.stroke();
    g.fillStyle = '#2a7fd0';
    g.beginPath();
    ell(g, ex, ey, 0.55, 0.55);
    g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------------------------------------

export const BIRD_KINDS = {
  parakeet: { body: '#83d05c', wing: '#5eaa44', head: '#8fd866', beak: '#d8413a', tail: 9, ring: true },
  sparrow: { body: '#b88b5f', wing: '#87603c', head: '#8d9097', beak: '#3b3b3b', tail: 4, bib: true },
  myna: { body: '#6b4c3a', wing: '#3f2d24', head: '#262021', beak: '#f2c230', tail: 4.5, eyeRing: true },
};

/** s: kind, dir, flying (bool), flap (phase), puff (0..1), peck (0..1), px */
export function drawBird(g, s) {
  const K = BIRD_KINDS[s.kind];
  g.save();
  g.scale(s.dir, 1);
  const puff = 1 + s.puff * 0.3;
  const by = -3;
  // tail
  g.strokeStyle = K.wing;
  g.lineCap = 'round';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-2.5, by + 0.3);
  g.lineTo(-2.5 - K.tail, by + (s.flying ? 0 : K.tail * 0.35));
  g.stroke();
  if (s.flying) {
    const a = Math.sin(s.flap) * 1.1;
    g.fillStyle = K.wing;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(-1, by - 0.4);
      g.lineTo(-1 - 3 * Math.cos(a), by - 0.4 + side * 0 - 5.5 * Math.sin(a) * (side > 0 ? 1 : 0.6));
      g.lineTo(2, by - 0.4);
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = K.body;
  g.beginPath();
  ell(g, 0, by, 3.3 * puff, 2.3 * puff, -0.12);
  g.fill();
  if (!s.flying) {
    g.fillStyle = K.wing;
    g.beginPath();
    ell(g, -0.8, by - 0.2, 2.4 * puff, 1.4 * puff, -0.2);
    g.fill();
  }
  const peck = s.peck || 0;
  const hx = 2.8 + peck * 1;
  const hy = by - 1.9 * puff + peck * 2.2;
  g.fillStyle = K.head;
  g.beginPath();
  ell(g, hx, hy, 1.75, 1.6);
  g.fill();
  if (K.bib) {
    g.fillStyle = '#2b2522';
    g.beginPath();
    ell(g, hx + 0.6, hy + 1.4, 0.9, 0.7);
    g.fill();
  }
  if (K.ring) {
    g.strokeStyle = '#2a2a2a';
    g.lineWidth = 0.35;
    g.beginPath();
    g.arc(hx - 0.2, hy + 0.2, 1.65, 0.6, 2.2);
    g.stroke();
  }
  if (K.eyeRing) {
    g.fillStyle = '#f2c230';
    g.beginPath();
    ell(g, hx + 0.5, hy - 0.2, 0.75, 0.75);
    g.fill();
  }
  g.fillStyle = '#121212';
  g.beginPath();
  ell(g, hx + 0.5, hy - 0.25, 0.38, 0.38);
  g.fill();
  g.fillStyle = K.beak;
  g.beginPath();
  g.moveTo(hx + 1.5, hy - 0.5);
  g.lineTo(hx + 3, hy + 0.2);
  g.lineTo(hx + 1.4, hy + 0.6);
  g.closePath();
  g.fill();
  if (!s.flying) {
    g.strokeStyle = '#8a7a66';
    g.lineWidth = 0.45;
    g.beginPath();
    g.moveTo(-0.3, by + 2);
    g.lineTo(-0.5, 0);
    g.moveTo(0.9, by + 2);
    g.lineTo(0.9, 0);
    g.stroke();
  }
  g.restore();
}

/** A floating ♪ from the flute. */
export function drawNote(g, n) {
  g.save();
  g.globalAlpha = n.alpha;
  g.translate(n.x, n.y);
  g.rotate(n.rot);
  g.fillStyle = n.color;
  g.font = `${n.size}px Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n.glyph, 0, 0);
  g.restore();
}
