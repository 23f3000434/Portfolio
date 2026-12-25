import React, { useEffect, useRef } from 'react';

// Night-mode fireflies, drawn on one canvas.
// - Each firefly drifts on a smooth path (a sum of slow sines steers its heading) and blinks
//   on its own rhythm: a soft rise, a short glow, a slow fade, then darkness.
// - Rest the cursor and nearby fireflies come and circle it. Move fast and they scatter.
// - Click (or tap) and the fireflies flash in sync, rippling out from the click, the way real
//   fireflies synchronise.
// - Each has a depth: far ones are smaller, dimmer, slower, and drift less when you scroll.

const SPRITE_SIZE = 64;
const GATHER_RADIUS = 320;
const SCATTER_SPEED = 1400; // cursor px/s above which nearby fireflies flee
const RIPPLE_SPEED = 900; // px/s the click flash travels outward

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
// exponential smoothing that behaves the same at 60 Hz and 120 Hz
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

function makeSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = SPRITE_SIZE;
  const g = c.getContext('2d');
  const r = SPRITE_SIZE / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 252, 220, 1)');
  grad.addColorStop(0.12, 'rgba(236, 255, 150, 0.95)');
  grad.addColorStop(0.3, 'rgba(190, 255, 90, 0.35)');
  grad.addColorStop(0.6, 'rgba(150, 230, 60, 0.08)');
  grad.addColorStop(1, 'rgba(150, 230, 60, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return c;
}

// Blink shape over one cycle (0..1): rise, hold, fade, dark.
function glowAt(t) {
  if (t < 0.12) return Math.sin((t / 0.12) * (Math.PI / 2)) ** 2;
  if (t < 0.22) return 1;
  if (t < 0.45) return Math.cos(((t - 0.22) / 0.23) * (Math.PI / 2)) ** 2;
  return 0;
}

function spawn(w, h) {
  const z = rand(0.45, 1);
  return {
    x: rand(0, w),
    y: rand(0, h),
    vx: 0,
    vy: 0,
    z,
    speed: rand(14, 26) * z,
    heading: rand(0, Math.PI * 2),
    // two slow sines per firefly make its wandering path
    f1: rand(0.15, 0.35),
    f2: rand(0.5, 0.9),
    p1: rand(0, Math.PI * 2),
    p2: rand(0, Math.PI * 2),
    period: rand(3.2, 6.5),
    cycle: Math.random(),
    flashDelay: -1, // seconds until a click ripple reaches it
    orbit: rand(0, Math.PI * 2),
    orbitRadius: rand(34, 90),
    orbitSpeed: rand(0.5, 1.1) * (Math.random() < 0.5 ? -1 : 1),
    // most fireflies keep to the tree (see [data-firefly-home]); each has its own spot in it
    homebody: Math.random() < 0.7,
    hx: rand(0.08, 0.92),
    hy: rand(0.1, 0.95),
  };
}

export default function FireflyField() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const sprite = makeSprite();

    let w = 0;
    let h = 0;
    let flies = [];
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(clamp((w * h) / 42000, 10, 30));
      const homeEl = document.querySelector('[data-firefly-home]')?.getBoundingClientRect();
      while (flies.length < count) {
        const fly = spawn(w, h);
        // homebodies start in the tree, so the canopy glows from the first frame
        if (fly.homebody && homeEl && homeEl.width > 40 && homeEl.bottom > 0) {
          fly.x = homeEl.left + fly.hx * homeEl.width;
          fly.y = homeEl.top + fly.hy * homeEl.height;
        }
        flies.push(fly);
      }
      flies.length = count;
    };
    resize();

    const mouse = { x: -9999, y: -9999, speed: 0, lastMove: 0, present: false };
    let lastScrollY = window.scrollY;
    let home = null;
    let placedHome = false;
    let homeClock = 0;
    const readHome = () => {
      const el = document.querySelector('[data-firefly-home]');
      const r = el?.getBoundingClientRect();
      // only while the tree is mostly on screen (on phones it scrolls away with the banner)
      home = r && r.width > 40 && r.bottom > r.height * 0.5 && r.top < h - r.height * 0.5 ? r : null;
    };
    let last = performance.now();
    let time = 0;
    let raf;

    const tick = (now) => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      time += dt;

      // the cursor's speed decays when it stops getting mousemove events
      mouse.speed *= 1 - ease(6, dt);
      const cursorResting = mouse.present && now - mouse.lastMove > 350;

      homeClock -= dt;
      if (homeClock <= 0) {
        homeClock = 0.5;
        readHome();
        // on first load the tree may appear a moment after the fireflies: move them in once
        if (home && !placedHome && time < 3) {
          placedHome = true;
          for (const f of flies) {
            if (!f.homebody) continue;
            f.x = home.left + f.hx * home.width;
            f.y = home.top + f.hy * home.height;
          }
        }
      }

      // scroll parallax: near fireflies move with the page more than far ones
      const scrollDy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      for (const f of flies) {
        f.y -= scrollDy * 0.35 * f.z;

        // wandering heading from two slow sines; always smooth
        const wander = Math.sin(time * f.f1 + f.p1) * 1.1 + Math.sin(time * f.f2 + f.p2) * 0.45;
        let desiredVx = Math.cos(f.heading + wander) * f.speed;
        let desiredVy = Math.sin(f.heading + wander) * f.speed * 0.7; // fireflies drift more sideways than up/down
        let steer = 1.2;

        const dx = mouse.x - f.x;
        const dy = mouse.y - f.y;
        const dist = Math.hypot(dx, dy);

        if (mouse.present && dist < GATHER_RADIUS * 0.8 && mouse.speed > SCATTER_SPEED) {
          // scatter
          desiredVx = (-dx / dist) * 160;
          desiredVy = (-dy / dist) * 160;
          steer = 5;
        } else if (cursorResting && dist < GATHER_RADIUS) {
          // circle the resting cursor, each on its own orbit
          f.orbit += f.orbitSpeed * dt;
          const tx = mouse.x + Math.cos(f.orbit) * f.orbitRadius;
          const ty = mouse.y + Math.sin(f.orbit) * f.orbitRadius * 0.75;
          desiredVx = (tx - f.x) * 1.4;
          desiredVy = (ty - f.y) * 1.4;
          steer = 2.2;
        }

        // homebodies drift back to their spot in the canopy when they stray from it
        if (home && f.homebody && steer === 1.2) {
          const tx = home.left + f.hx * home.width;
          const ty = home.top + f.hy * home.height;
          const away = Math.hypot(tx - f.x, ty - f.y);
          if (away > Math.min(home.width, home.height) * 0.28) {
            desiredVx = ((tx - f.x) / away) * f.speed * 1.6 + desiredVx * 0.3;
            desiredVy = ((ty - f.y) / away) * f.speed * 1.6 + desiredVy * 0.3;
          }
        }

        // drift back when off-screen
        const m = 40;
        if (f.x < -m) desiredVx = Math.abs(desiredVx) + 20;
        if (f.x > w + m) desiredVx = -Math.abs(desiredVx) - 20;
        if (f.y < -m) desiredVy = Math.abs(desiredVy) + 20;
        if (f.y > h + m) desiredVy = -Math.abs(desiredVy) - 20;
        // and come back in on the far side if a long scroll carried them far away
        if (f.y < -h * 0.5) f.y += h * 1.4;
        if (f.y > h * 1.5) f.y -= h * 1.4;

        const k = ease(steer, dt);
        f.vx += (desiredVx - f.vx) * k;
        f.vy += (desiredVy - f.vy) * k;
        f.x += f.vx * dt;
        f.y += f.vy * dt;

        // blink cycle, or a synced flash when a click ripple arrives
        if (f.flashDelay >= 0) {
          f.flashDelay -= dt;
          if (f.flashDelay < 0) f.cycle = 0;
        }
        f.cycle = (f.cycle + dt / f.period) % 1;
        const glow = glowAt(f.cycle);
        const alpha = (0.07 + glow * 0.93) * (0.55 + f.z * 0.45);
        if (alpha < 0.02) continue;

        const size = (10 + glow * 16) * f.z + 6;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onMove = (e) => {
      const now = performance.now();
      const elapsed = Math.max((now - mouse.lastMove) / 1000, 0.008);
      const moved = mouse.present ? Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) : 0;
      mouse.speed = Math.max(mouse.speed, moved / elapsed);
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.lastMove = now;
      mouse.present = true;
    };
    const onLeave = () => {
      mouse.present = false;
    };
    const ripple = (x, y) => {
      for (const f of flies) {
        f.flashDelay = Math.hypot(f.x - x, f.y - y) / RIPPLE_SPEED;
      }
    };
    const onPointerDown = (e) => ripple(e.clientX, e.clientY);
    // a thunderbolt strike sets them all flashing from where it landed
    const onZap = (e) => ripple(e.detail.x, e.detail.y);

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pikachu-zap', onZap);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pikachu-zap', onZap);
    };
  }, []);

  return <canvas ref={canvasRef} className="firefly-field" aria-hidden="true" />;
}
