import React, { useEffect, useRef, useState } from 'react';
import { ZAP_TARGETS } from './thunderbolt';

// Winter, under the tree:
// - snow falls across the whole page (one fixed canvas, which also draws the shots and shards)
// - drag across the snow under the tree to roll a snowball; it grows as it rolls and leaves a
//   track. Three balls stack into a snowman (base, body, head), then he gets a face, a scarf,
//   headphones and twig arms
// - "hand him blasters" puts a toy snow blaster in each hand; his arms follow the mouse, and a
//   click on a card fires a snowball that shatters it. Cards rebuild themselves after a moment.

const STAGE_HINTS = [
  'drag across the snow to roll a snowball',
  'nice. now a smaller one for his body',
  'and a little one for his head',
];
const SIZES = [0.2, 0.15, 0.11]; // max radius per ball, as a share of the tree radius
const REBUILD_MS = 4200;
const UI_SELECTOR = 'nav, .navbar, .tree-seasons, .winter-ui, .snow-ground, .cursor-menu';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
  g.fill();
}

function drawBall(g, x, y, r, rot) {
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.7, '#eef3f8');
  grad.addColorStop(1, '#c4d3e3');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  // lumps of packed snow, which turn as the ball rolls
  g.fillStyle = 'rgba(160, 182, 208, 0.32)';
  for (let i = 0; i < 3; i++) {
    const a = rot + i * 2.1;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, r * 0.13, r * 0.09, a, 0, Math.PI * 2);
    g.fill();
  }
}

function drawBlaster(g, s, flash) {
  g.fillStyle = '#334155';
  roundRect(g, -s * 0.15, -s * 0.05, s * 0.42, s * 0.85, s * 0.1); // grip
  g.fillStyle = '#fb923c';
  roundRect(g, -s * 0.5, -s * 0.55, s * 1.75, s * 0.72, s * 0.22); // body
  g.fillStyle = '#14b8a6';
  roundRect(g, s * 1.15, -s * 0.42, s * 0.9, s * 0.42, s * 0.1); // barrel
  g.fillStyle = '#e0f2fe';
  g.beginPath();
  g.arc(s * 0.3, -s * 0.72, s * 0.3, 0, Math.PI * 2); // snow tank
  g.fill();
  g.strokeStyle = '#7dd3fc';
  g.lineWidth = Math.max(1, s * 0.08);
  g.stroke();
  if (flash > 0) {
    g.fillStyle = `rgba(255, 255, 255, ${flash})`;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rr = (i % 2 ? 0.35 : 0.8) * s * (0.6 + flash * 0.6);
      g.lineTo(s * 2.15 + Math.cos(a) * rr, -s * 0.21 + Math.sin(a) * rr);
    }
    g.fill();
  }
}

// Break a card's box into triangles that fly away from where it was hit.
function makeShards(el, hitX, hitY) {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  // the card's own background if it has a solid one, else the page's card surface
  const rootStyle = getComputedStyle(document.documentElement);
  let fill = cs.backgroundColor;
  const alpha = /rgba?\(([^)]+)\)/.exec(fill || '')?.[1].split(',')[3];
  if (!fill || fill === 'transparent' || (alpha !== undefined && parseFloat(alpha) < 0.6)) {
    const night = document.documentElement.dataset.theme === 'night';
    fill = rootStyle.getPropertyValue('--surface').trim() || (night ? '#18181b' : '#ffffff');
  }
  const stroke = rootStyle.getPropertyValue('--line-2').trim() || 'rgba(120, 120, 130, 0.45)';
  const cell = clamp(Math.min(r.width, r.height) / 4, 26, 60);
  const cols = Math.max(2, Math.ceil(r.width / cell));
  const rows = Math.max(2, Math.ceil(r.height / cell));
  const pt = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const edgeX = i === 0 || i === cols;
      const edgeY = j === 0 || j === rows;
      pt.push([
        r.left + (r.width * i) / cols + (edgeX ? 0 : (Math.random() - 0.5) * cell * 0.7),
        r.top + (r.height * j) / rows + (edgeY ? 0 : (Math.random() - 0.5) * cell * 0.7),
      ]);
    }
  }
  const at = (i, j) => pt[j * (cols + 1) + i];
  const shards = [];
  const reach = Math.hypot(r.width, r.height);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i + 1, j + 1);
      const d = at(i, j + 1);
      const tris = Math.random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      for (const tri of tris) {
        const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
        const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const dx = cx - hitX;
        const dy = cy - hitY;
        const dist = Math.hypot(dx, dy) || 1;
        const push = (380 + Math.random() * 420) * (1 - (dist / reach) * 0.55);
        shards.push({
          x: cx,
          y: cy,
          pts: tri.map(([x, y]) => [x - cx, y - cy]),
          vx: (dx / dist) * push + (Math.random() - 0.5) * 120,
          vy: (dy / dist) * push - 180 - Math.random() * 260,
          rot: 0,
          spin: (Math.random() - 0.5) * 10,
          life: 1.4 + Math.random() * 0.5,
          age: 0,
          fill,
          stroke,
        });
      }
    }
  }
  return shards;
}

export default function WinterWorld({ plan, artRef }) {
  const canvasRef = useRef(null);
  const [stage, setStage] = useState(0);
  const [armed, setArmed] = useState(false);
  const world = useRef({ balls: [], rolling: null, trail: [], puffs: [], deco: 0, arms: 0, recoil: [0, 0], flash: [0, 0], hand: 0, aim: null });
  const planRef = useRef(plan);
  planRef.current = plan;
  const armedRef = useRef(false);
  armedRef.current = armed;
  const fx = useRef({ shots: [], shards: [], splats: [], broken: new Map() });

  const sizes = (p) => SIZES.map((s) => Math.max(6 + s * 30, p.R * s));
  const stackPos = (p, balls, i) => {
    let y = p.groundY;
    for (let k = 0; k <= i; k++) {
      const r = balls[k].r;
      y -= k === 0 ? r * 0.92 : balls[k - 1].r * 0.78 + r * 0.82;
    }
    return { x: p.snowmanX, y };
  };

  // the snowman, his blasters and everything on the full-page snow canvas: one loop for all
  useEffect(() => {
    const art = artRef.current;
    const local = canvasRef.current;
    if (!art || !local) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lg = local.getContext('2d');

    const page = document.createElement('canvas');
    page.className = 'winter-fx';
    page.setAttribute('aria-hidden', 'true');
    document.body.appendChild(page);
    const pg = page.getContext('2d');
    let pw = 0;
    let ph = 0;
    let flakes = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      pw = window.innerWidth;
      ph = window.innerHeight;
      page.width = Math.round(pw * dpr);
      page.height = Math.round(ph * dpr);
      pg.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = reduced ? 0 : Math.round(clamp((pw * ph) / 7000, 60, 220));
      flakes = Array.from({ length: n }, () => {
        const z = Math.random();
        return { x: Math.random() * pw, y: Math.random() * ph, z, r: 0.7 + z * 2, vy: 22 + z * 48, sway: Math.random() * 6.28, amp: 8 + Math.random() * 18 };
      });
    };
    resize();
    window.addEventListener('resize', resize);

    let raf;
    let last = performance.now();
    let time = 0;
    let lw = 0;
    let lh = 0;

    const tick = (now) => {
      // the first frame can be stamped a little before the loop started: never step backwards
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      time += dt;
      const w = world.current;
      const p = planRef.current;
      const box = art.getBoundingClientRect();

      // ---- local canvas: tracks, snowballs, snowman ----
      if (lw !== p.w || lh !== p.h) {
        lw = p.w;
        lh = p.h;
        local.width = Math.round(lw * dpr);
        local.height = Math.round(lh * dpr);
        lg.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      lg.clearRect(0, 0, lw, lh);
      lg.lineCap = 'round';

      // tracks rolled into the snow
      lg.strokeStyle = '#dbe4ee';
      for (const t of w.trail) {
        lg.lineWidth = t.w;
        lg.beginPath();
        lg.moveTo(t.x0, p.groundY + 2);
        lg.lineTo(t.x1, p.groundY + 2);
        lg.stroke();
      }

      const balls = w.balls;
      if (balls.length) {
        // shadow under the snowman
        lg.fillStyle = 'rgba(120, 145, 175, 0.25)';
        lg.beginPath();
        lg.ellipse(p.snowmanX, p.groundY + 2, balls[0].r * 1.1, balls[0].r * 0.22, 0, 0, Math.PI * 2);
        lg.fill();
      }

      // balls flying onto the stack
      const pos = balls.map((b, i) => {
        b.t = Math.min(1, b.t + dt / 0.55);
        const to = stackPos(p, balls, i);
        const k = easeOut(b.t);
        const lift = Math.sin(b.t * Math.PI) * (i === 0 ? 10 : 40);
        return { x: b.fromX + (to.x - b.fromX) * k, y: b.fromY + (to.y - b.fromY) * k - lift, r: b.r, rot: b.rot + (to.x - b.fromX) / b.r * k };
      });
      const done = balls.length === 3 && balls.every((b) => b.t >= 1);
      w.deco = done ? Math.min(1, w.deco + dt * 2.5) : 0;
      w.arms = armedRef.current && done ? Math.min(1, w.arms + dt * 4) : Math.max(0, w.arms - dt * 4);

      // aim, in this canvas's coordinates
      const aim = w.aim ? { x: w.aim.x - box.left, y: w.aim.y - box.top } : null;
      const body = pos[1];
      const head = pos[2];
      const arms = [];
      if (done) {
        for (const side of [-1, 1]) {
          const sx = body.x + side * body.r * 0.82;
          const sy = body.y - body.r * 0.25;
          const rest = side < 0 ? -Math.PI + 0.55 : -0.55;
          let a = rest;
          if (w.arms > 0 && aim) {
            const want = Math.atan2(aim.y - sy, aim.x - sx);
            let d = want - rest;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            a = rest + d * w.arms;
          }
          const i = side < 0 ? 0 : 1;
          w.recoil[i] = Math.max(0, w.recoil[i] - dt * 6);
          w.flash[i] = Math.max(0, w.flash[i] - dt * 9);
          const L = body.r * 1.25 * w.deco * (1 - w.recoil[i] * 0.18);
          arms.push({ i, sx, sy, a, L, hx: sx + Math.cos(a) * L, hy: sy + Math.sin(a) * L });
        }
      }
      w.armsNow = arms;

      pos.forEach((b) => drawBall(lg, b.x, b.y, b.r, b.rot));

      // twig arms (in front, so both blasters show)
      lg.strokeStyle = '#5b4632';
      for (const arm of arms) {
        lg.lineWidth = Math.max(2, body.r * 0.09);
        lg.beginPath();
        lg.moveTo(arm.sx, arm.sy);
        lg.lineTo(arm.hx, arm.hy);
        lg.stroke();
        if (w.arms < 0.5) {
          // little fingers
          lg.lineWidth = Math.max(1.4, body.r * 0.06);
          for (const f of [-0.6, 0.5]) {
            lg.beginPath();
            lg.moveTo(arm.hx, arm.hy);
            lg.lineTo(arm.hx + Math.cos(arm.a + f) * arm.L * 0.22, arm.hy + Math.sin(arm.a + f) * arm.L * 0.22);
            lg.stroke();
          }
        }
      }


      if (w.deco > 0) {
        const k = easeOut(w.deco);
        const hr = head.r;
        const look = aim && w.arms > 0 ? clamp((aim.x - head.x) / 300, -1, 1) : 0.4;
        lg.globalAlpha = k;
        // scarf
        lg.fillStyle = '#e11d48';
        roundRect(lg, head.x - hr * 0.95, head.y + hr * 0.62, hr * 1.9, hr * 0.38, hr * 0.18);
        roundRect(lg, head.x + hr * (look > 0 ? -0.75 : 0.35), head.y + hr * 0.8, hr * 0.38, hr * 1.1, hr * 0.12);
        lg.fillStyle = '#fda4af';
        for (let s = -2; s <= 2; s++) lg.fillRect(head.x + s * hr * 0.36 - hr * 0.05, head.y + hr * 0.64, hr * 0.1, hr * 0.34);
        // coal buttons
        lg.fillStyle = '#1f2937';
        for (let s = 0; s < 3; s++) {
          lg.beginPath();
          lg.arc(body.x, body.y - body.r * 0.35 + s * body.r * 0.36, Math.max(1.5, body.r * 0.08), 0, Math.PI * 2);
          lg.fill();
        }
        // eyes, looking where he's aiming
        for (const s of [-1, 1]) {
          lg.beginPath();
          lg.arc(head.x + s * hr * 0.32 + look * hr * 0.1, head.y - hr * 0.15, Math.max(1.4, hr * 0.1), 0, Math.PI * 2);
          lg.fill();
        }
        // smile
        for (let s = -2; s <= 2; s++) {
          lg.beginPath();
          lg.arc(head.x + s * hr * 0.17 + look * hr * 0.08, head.y + hr * 0.34 + Math.abs(s) * -hr * 0.05, Math.max(1, hr * 0.055), 0, Math.PI * 2);
          lg.fill();
        }
        // carrot
        const dir = look >= 0 ? 1 : -1;
        lg.fillStyle = '#f97316';
        lg.beginPath();
        lg.moveTo(head.x + look * hr * 0.1, head.y - hr * 0.02);
        lg.lineTo(head.x + look * hr * 0.1 + dir * hr * (0.45 + 0.35 * k), head.y + hr * 0.1);
        lg.lineTo(head.x + look * hr * 0.1, head.y + hr * 0.16);
        lg.fill();
        // lofi headphones
        lg.strokeStyle = '#334155';
        lg.lineWidth = Math.max(2, hr * 0.14);
        lg.beginPath();
        lg.arc(head.x, head.y - hr * 0.05, hr * 1.02, Math.PI * 1.08, Math.PI * 1.92);
        lg.stroke();
        lg.fillStyle = '#475569';
        for (const s of [-1, 1]) roundRect(lg, head.x + s * hr * 0.98 - hr * 0.18, head.y - hr * 0.3, hr * 0.36, hr * 0.55, hr * 0.14);
        lg.globalAlpha = 1;
      }

      // blasters in his hands
      if (w.arms > 0 && body) {
        const s = body.r * 0.42 * easeOut(w.arms);
        for (const arm of arms) {
          lg.save();
          lg.translate(arm.hx, arm.hy);
          lg.rotate(arm.a);
          const flip = Math.cos(arm.a) < 0 ? -1 : 1;
          lg.scale(1, flip);
          drawBlaster(lg, s, w.flash[arm.i]);
          lg.restore();
          arm.muzzle = {
            x: arm.hx + Math.cos(arm.a) * s * 2.15 - Math.sin(arm.a) * -s * 0.21 * flip,
            y: arm.hy + Math.sin(arm.a) * s * 2.15 + Math.cos(arm.a) * -s * 0.21 * flip,
          };
        }
      }

      // the ball being rolled
      if (w.rolling) drawBall(lg, w.rolling.x, p.groundY - w.rolling.r * 0.92, w.rolling.r, w.rolling.rot);

      // puffs of snow
      lg.fillStyle = '#ffffff';
      for (let i = w.puffs.length - 1; i >= 0; i--) {
        const q = w.puffs[i];
        q.age += dt;
        if (q.age > q.life) {
          w.puffs.splice(i, 1);
          continue;
        }
        q.vy += 500 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        lg.globalAlpha = 1 - q.age / q.life;
        lg.beginPath();
        lg.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        lg.fill();
      }
      lg.globalAlpha = 1;

      // ---- page canvas: snowfall, shots, shards ----
      const f = fx.current;
      pg.clearRect(0, 0, pw, ph);
      const wind = Math.sin(time * 0.25) * 14;
      for (const fl of flakes) {
        fl.y += fl.vy * dt;
        fl.sway += dt * (0.8 + fl.z);
        fl.x += (wind * (0.4 + fl.z) + Math.cos(fl.sway) * fl.amp * 0.6) * dt;
        if (fl.y > ph + 6) {
          fl.y = -6;
          fl.x = Math.random() * pw;
        }
        if (fl.x < -10) fl.x += pw + 20;
        else if (fl.x > pw + 10) fl.x -= pw + 20;
        // a cool shadow so the flakes show on the light page as well as the dark one
        pg.fillStyle = 'rgba(120, 146, 180, 0.28)';
        pg.beginPath();
        pg.arc(fl.x + 0.6, fl.y + 0.8, fl.r, 0, Math.PI * 2);
        pg.fill();
        pg.fillStyle = `rgba(255, 255, 255, ${0.55 + fl.z * 0.4})`;
        pg.beginPath();
        pg.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
        pg.fill();
      }

      for (let i = f.shots.length - 1; i >= 0; i--) {
        const s = f.shots[i];
        s.t += dt / s.dur;
        const k = Math.min(1, s.t);
        const x = s.x0 + (s.tx - s.x0) * k;
        const y = s.y0 + (s.ty - s.y0) * k - Math.sin(k * Math.PI) * s.arc;
        pg.fillStyle = '#ffffff';
        pg.strokeStyle = 'rgba(120, 146, 180, 0.8)';
        pg.lineWidth = 1.2;
        pg.beginPath();
        pg.arc(x, y, 5.5, 0, Math.PI * 2);
        pg.fill();
        pg.stroke();
        if (k >= 1) {
          f.shots.splice(i, 1);
          land(s);
        }
      }

      for (let i = f.shards.length - 1; i >= 0; i--) {
        const s = f.shards[i];
        s.age += dt;
        if (s.age > s.life || s.y > ph + 200) {
          f.shards.splice(i, 1);
          continue;
        }
        s.vy += 1500 * dt;
        s.vx *= 1 - dt * 0.6;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.spin * dt;
        pg.save();
        pg.globalAlpha = Math.min(1, (s.life - s.age) * 2.5);
        pg.translate(s.x, s.y);
        pg.rotate(s.rot);
        pg.beginPath();
        s.pts.forEach(([x, y], j) => (j ? pg.lineTo(x, y) : pg.moveTo(x, y)));
        pg.closePath();
        pg.shadowColor = 'rgba(30, 40, 60, 0.18)';
        pg.shadowBlur = 6;
        pg.shadowOffsetY = 3;
        pg.fillStyle = s.fill;
        pg.fill();
        pg.shadowColor = 'transparent';
        pg.strokeStyle = s.stroke;
        pg.lineWidth = 1;
        pg.stroke();
        pg.restore();
      }

      for (let i = f.splats.length - 1; i >= 0; i--) {
        const q = f.splats[i];
        q.age += dt;
        if (q.age > q.life) {
          f.splats.splice(i, 1);
          continue;
        }
        q.vy += 700 * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        pg.globalAlpha = 1 - q.age / q.life;
        pg.fillStyle = '#ffffff';
        pg.beginPath();
        pg.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        pg.fill();
      }
      pg.globalAlpha = 1;

      raf = requestAnimationFrame(tick);
    };

    const splat = (x, y, n) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 80 + Math.random() * 260;
        fx.current.splats.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 1.5 + Math.random() * 3, age: 0, life: 0.5 + Math.random() * 0.4 });
      }
    };

    // a snowball arrives: shatter the card it was aimed at, or just splat
    const land = (s) => {
      splat(s.tx, s.ty, 18);
      const el = s.el;
      if (!el || !el.isConnected || fx.current.broken.has(el)) return;
      fx.current.shards.push(...makeShards(el, s.tx, s.ty));
      el.classList.add('is-shattered');
      const timer = setTimeout(() => {
        el.classList.remove('is-shattered');
        el.classList.add('is-reforming');
        setTimeout(() => el.classList.remove('is-reforming'), 650);
        fx.current.broken.delete(el);
      }, REBUILD_MS);
      fx.current.broken.set(el, timer);
    };
    world.current.fire = (x, y) => {
      const w = world.current;
      const arm = w.armsNow?.find((a) => a.i === w.hand) || w.armsNow?.[0];
      if (!arm?.muzzle) return;
      w.hand = 1 - w.hand;
      w.recoil[arm.i] = 1;
      w.flash[arm.i] = 1;
      const box = art.getBoundingClientRect();
      const x0 = box.left + arm.muzzle.x;
      const y0 = box.top + arm.muzzle.y;
      const dist = Math.hypot(x - x0, y - y0);
      const hit = document.elementFromPoint(x, y)?.closest(ZAP_TARGETS);
      fx.current.shots.push({ x0, y0, tx: x, ty: y, t: 0, dur: clamp(dist / 1700, 0.15, 0.55), arc: dist * 0.1, el: hit });
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      page.remove();
      for (const [el, timer] of fx.current.broken) {
        clearTimeout(timer);
        el.classList.remove('is-shattered');
      }
      fx.current = { shots: [], shards: [], splats: [], broken: new Map() };
    };
  }, [artRef]);

  // armed: aim with the mouse, click a card to fire, Esc to put the blasters down
  useEffect(() => {
    const root = document.documentElement;
    if (!armed) return;
    root.classList.add('snowman-armed');
    const onMove = (e) => (world.current.aim = { x: e.clientX, y: e.clientY });
    const onClick = (e) => {
      if (e.target.closest?.(UI_SELECTOR)) return;
      e.preventDefault();
      e.stopPropagation();
      world.current.aim = { x: e.clientX, y: e.clientY };
      world.current.fire?.(e.clientX, e.clientY);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setArmed(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKey);
    return () => {
      root.classList.remove('snowman-armed');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('click', onClick, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [armed]);

  // rolling snowballs on the ground strip
  const toLocal = (e) => {
    const box = artRef.current.getBoundingClientRect();
    return e.clientX - box.left;
  };
  const onDown = (e) => {
    if (stage >= 3 || e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const max = sizes(plan)[stage];
    const x = clamp(toLocal(e), plan.ground.x0, plan.ground.x1);
    world.current.rolling = { x, r: max * 0.28, rot: 0, lastX: x };
  };
  const onMove = (e) => {
    const w = world.current;
    const roll = w.rolling;
    if (!roll) return;
    const cap = Math.min(sizes(plan)[stage], stage ? w.balls[stage - 1].r * 0.84 : Infinity);
    const x = clamp(toLocal(e), plan.ground.x0 + roll.r, plan.ground.x1 - roll.r);
    const dx = x - roll.lastX;
    if (!dx) return;
    w.trail.push({ x0: roll.lastX, x1: x, w: Math.max(3, roll.r * 0.45) });
    if (w.trail.length > 240) w.trail.shift();
    roll.rot += dx / roll.r;
    roll.r = Math.min(cap, roll.r + Math.abs(dx) * 0.045);
    roll.x = x;
    roll.lastX = x;
  };
  const onUp = () => {
    const w = world.current;
    const roll = w.rolling;
    if (!roll) return;
    w.rolling = null;
    const max = sizes(plan)[stage];
    const y = plan.groundY - roll.r * 0.92;
    if (roll.r < max * 0.5) {
      // too small: it crumbles
      for (let i = 0; i < 14; i++) {
        const a = -Math.random() * Math.PI;
        w.puffs.push({ x: roll.x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 140, r: 1.5 + Math.random() * 2.5, age: 0, life: 0.6 });
      }
      return;
    }
    w.balls.push({ r: roll.r, fromX: roll.x, fromY: y, rot: roll.rot, t: 0 });
    setStage(w.balls.length);
  };

  const melt = () => {
    const w = world.current;
    setArmed(false);
    for (let i = 0; i < 30; i++) {
      const a = -Math.random() * Math.PI;
      w.puffs.push({ x: plan.snowmanX + (Math.random() - 0.5) * 40, y: plan.groundY - Math.random() * 80, vx: Math.cos(a) * 120, vy: Math.sin(a) * 160, r: 2 + Math.random() * 3, age: 0, life: 0.8 });
    }
    w.balls = [];
    w.trail = [];
    w.deco = 0;
    setStage(0);
  };

  const groundTop = plan.groundY - sizes(plan)[0] * 1.9;
  const hint = armed ? 'click any card to fire · esc to stop' : STAGE_HINTS[stage];

  return (
    <>
      <canvas ref={canvasRef} className="tree-art__snowman" aria-hidden="true" />
      {stage < 3 && (
        <div
          className="snow-ground"
          style={{ left: plan.ground.x0, width: plan.ground.x1 - plan.ground.x0, top: groundTop, height: plan.groundY + 16 - groundTop }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-label="Snow: drag across it to roll a snowball"
        />
      )}
      <div className="winter-ui">
        {hint && <span className="winter-ui__hint">{hint}</span>}
        {stage >= 3 && (
          <>
            <button type="button" className="winter-ui__btn is-primary" onClick={() => setArmed((a) => !a)}>
              {armed ? 'put the blasters down' : 'hand him blasters'}
            </button>
            <button type="button" className="winter-ui__btn" onClick={melt}>
              melt
            </button>
          </>
        )}
      </div>
    </>
  );
}
