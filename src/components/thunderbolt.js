// Pikachu's thunderbolt: one full-screen canvas, driven from the cursor's animation loop
// (no loop of its own). Draws the charge-up sparks, the bolt, and the impact sparks.

export const ZAP_TARGETS = [
  '.achievement-card',
  '.project-card',
  '.card',
  '.blog-list-item',
  '[data-butterfly-perch^="photo-"]',
  '[data-butterfly-perch^="book-"]',
  '[data-butterfly-perch="flute-video-card"]',
].join(', ');

const STRIKE_MS = 420;
const rand = (min, max) => min + Math.random() * (max - min);

// Jagged line from (x1,y1) to (x2,y2) by midpoint displacement.
function boltPoints(x1, y1, x2, y2, roughness) {
  const pts = [[x1, y1]];
  const split = (ax, ay, bx, by, d) => {
    if (d < 2.5) {
      pts.push([bx, by]);
      return;
    }
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const off = rand(-d, d);
    const mx = (ax + bx) / 2 + (-(by - ay) / len) * off;
    const my = (ay + by) / 2 + ((bx - ax) / len) * off;
    split(ax, ay, mx, my, d / 2);
    split(mx, my, bx, by, d / 2);
  };
  split(x1, y1, x2, y2, roughness);
  return pts;
}

function makeBolt(x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const main = boltPoints(x1, y1, x2, y2, Math.min(60, len * 0.18 + 8));
  const branches = [];
  const count = Math.min(4, Math.floor(len / 90) + 1);
  for (let i = 0; i < count; i++) {
    const [bx, by] = main[Math.floor(rand(0.2, 0.8) * main.length)];
    const ang = Math.atan2(y2 - y1, x2 - x1) + rand(-1.1, 1.1);
    const bl = rand(25, 70);
    branches.push(boltPoints(bx, by, bx + Math.cos(ang) * bl, by + Math.sin(ang) * bl, 12));
  }
  return { main, branches };
}

function stroke(ctx, pts, width, color, blur) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.shadowBlur = blur;
  ctx.shadowColor = '#facc15';
  ctx.stroke();
}

/** Nearest visible card to (x, y) and the point on it to strike. */
function findTarget(x, y) {
  let best = null;
  for (const el of document.querySelectorAll(ZAP_TARGETS)) {
    const r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20 || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) continue;
    // closest point on the card, pulled slightly inside its edge
    const px = Math.min(Math.max(x, r.left + 6), r.right - 6);
    const py = Math.min(Math.max(y, r.top + 6), r.bottom - 6);
    const d = Math.hypot(px - x, py - y);
    if (!best || d < best.d) best = { el, x: px, y: py, d };
  }
  return best;
}

function shake(el, power) {
  el.style.setProperty('--zap-power', power.toFixed(2));
  el.classList.remove('zapped');
  void el.offsetWidth; // restart the animation if it is still running from a previous zap
  el.classList.add('zapped');
  el.addEventListener('animationend', () => el.classList.remove('zapped'), { once: true });
}

export function createThunderLayer() {
  const canvas = document.createElement('canvas');
  canvas.className = 'thunder-layer';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let w = 0;
  let h = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  let strike = null; // { from, to, power, age, bolt, nextFlicker }
  let sparks = [];
  let chargeSparks = [];
  let chargeTimer = 0;
  let dirty = false;

  return {
    /** Fire at the nearest card from (x, y). power is 0..1 from the charge. */
    strike(x, y, power) {
      const target = findTarget(x, y);
      let to;
      let from = { x, y };
      if (target && target.d > 36) {
        to = { x: target.x, y: target.y };
      } else if (target) {
        // standing on the card already: call the lightning down from the sky onto it
        to = { x: target.x, y: target.y };
        from = { x: target.x + rand(-60, 60), y: -10 };
      } else {
        // nothing to hit: strike the ground just below
        to = { x: x + rand(-30, 30), y: Math.min(h - 4, y + 120) };
      }
      strike = { from, to, power, age: 0, bolt: makeBolt(from.x, from.y, to.x, to.y), nextFlicker: 70 };
      for (let i = 0; i < 10 + power * 14; i++) {
        const a = rand(0, Math.PI * 2);
        const v = rand(80, 260) * (0.6 + power * 0.6);
        sparks.push({ x: to.x, y: to.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rand(0.25, 0.55), age: 0 });
      }
      if (target) shake(target.el, 0.5 + power * 0.8);
      window.dispatchEvent(new CustomEvent('pikachu-zap', { detail: { x: to.x, y: to.y, power } }));
    },

    /**
     * Draw one frame. charge = { x, y, level } while charging, else null.
     * Returns quickly without touching the canvas when there is nothing to draw.
     */
    render(dt, charge) {
      const busy = charge || strike || sparks.length;
      if (!busy) {
        if (dirty) {
          ctx.clearRect(0, 0, w, h);
          dirty = false;
        }
        return;
      }
      dirty = true;
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (charge) {
        const { x, y, level } = charge;
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 20 + level * 26);
        glow.addColorStop(0, `rgba(253, 224, 71, ${0.28 * level})`);
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = glow;
        ctx.shadowBlur = 0;
        ctx.fillRect(x - 60, y - 60, 120, 120);

        // little arcs crackling around Pikachu, re-rolled every ~60ms
        chargeTimer -= dt;
        if (chargeTimer <= 0) {
          chargeTimer = 0.06;
          chargeSparks = [];
          const n = 2 + Math.round(level * 5);
          for (let i = 0; i < n; i++) {
            const a = rand(0, Math.PI * 2);
            const r1 = rand(12, 18);
            const r2 = r1 + rand(8, 12 + level * 14);
            chargeSparks.push(boltPoints(x + Math.cos(a) * r1, y + Math.sin(a) * r1, x + Math.cos(a + rand(-0.4, 0.4)) * r2, y + Math.sin(a + rand(-0.4, 0.4)) * r2, 6));
          }
        }
        for (const s of chargeSparks) stroke(ctx, s, 1.4, `rgba(254, 240, 138, ${0.55 + level * 0.45})`, 8);
      } else {
        chargeSparks = [];
      }

      if (strike) {
        strike.age += dt * 1000;
        if (strike.age >= strike.nextFlicker && strike.age < STRIKE_MS * 0.6) {
          // re-roll the shape a couple of times: lightning flickers
          strike.nextFlicker += 80;
          strike.bolt = makeBolt(strike.from.x, strike.from.y, strike.to.x, strike.to.y);
        }
        const t = strike.age / STRIKE_MS;
        if (t >= 1) {
          strike = null;
        } else {
          const flicker = t < 0.6 ? (Math.random() < 0.85 ? 1 : 0.35) : 1 - (t - 0.6) / 0.4;
          if (t < 0.12) {
            ctx.shadowBlur = 0;
            ctx.fillStyle = `rgba(255, 250, 210, ${0.16 * strike.power * (1 - t / 0.12)})`;
            ctx.fillRect(0, 0, w, h);
          }
          const width = 2.2 + strike.power * 2.8;
          // dark amber edge first, so the bolt still reads on the light day background
          stroke(ctx, strike.bolt.main, width + 2, `rgba(180, 83, 9, ${0.55 * flicker})`, 0);
          stroke(ctx, strike.bolt.main, width, `rgba(250, 204, 21, ${0.9 * flicker})`, 22);
          stroke(ctx, strike.bolt.main, width * 0.4, `rgba(255, 255, 255, ${flicker})`, 6);
          for (const b of strike.bolt.branches) stroke(ctx, b, width * 0.45, `rgba(253, 224, 71, ${0.75 * flicker})`, 12);
        }
      }

      if (sparks.length) {
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#facc15';
        ctx.lineWidth = 1.6;
        sparks = sparks.filter((s) => {
          s.age += dt;
          if (s.age >= s.life) return false;
          s.vy += 520 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          ctx.strokeStyle = `rgba(254, 240, 138, ${1 - s.age / s.life})`;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
          ctx.stroke();
          return true;
        });
      }
      ctx.shadowBlur = 0;
    },

    destroy() {
      window.removeEventListener('resize', resize);
      canvas.remove();
    },
  };
}
