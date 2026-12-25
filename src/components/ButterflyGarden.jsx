import React, { useEffect, useRef } from 'react';
import { butterflies } from '../critters';

const BUTTERFLIES_CONFIG = [
  {
    id: 'yellow',
    src: '/images/butterflies/yellow-flap.png',
    width: 42,
    height: 42,
    landingAnchor: 32,
    flapDuration: 520,
    speed: 130, // px per second
    turnSpeed: 3.2,
    color: '#eab308',
  },
  {
    id: 'blue',
    src: '/images/butterflies/blue-flap.png',
    width: 40,
    height: 40,
    landingAnchor: 30,
    flapDuration: 560,
    speed: 120,
    turnSpeed: 3.0,
    color: '#3b82f6',
  },
  {
    id: 'coral',
    src: '/images/butterflies/coral-flap.png',
    width: 42,
    height: 42,
    landingAnchor: 32,
    flapDuration: 540,
    speed: 125,
    turnSpeed: 3.1,
    color: '#f97316',
  },
];

const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
const randomRange = (min, max) => min + Math.random() * (max - min);
// Frame-rate independent smoothing factor: same feel at 60 Hz and 120 Hz.
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

const PERCH_SELECTOR = '.project-hover-target, [data-butterfly-perch], h1, h2, a.shimmer-text, nav a, .badge';

function getPerchPosition(element, butterfly) {
  const rect = element.getBoundingClientRect();
  return {
    x: clamp(rect.left + rect.width * 0.5 - butterfly.width * 0.5, 12, window.innerWidth - butterfly.width - 12),
    y: clamp(rect.top - butterfly.landingAnchor + 6, 8, window.innerHeight - butterfly.height - 8),
  };
}

const randomCruiseTarget = () => ({
  x: randomRange(60, window.innerWidth - 60),
  y: randomRange(60, window.innerHeight * 0.8),
});

export default function ButterflyGarden() {
  const elementsRef = useRef([]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let animFrameId;
    let lastTime = performance.now();
    const activePerches = new Set();

    const states = BUTTERFLIES_CONFIG.map((b, idx) => {
      // Spawn from an offscreen edge
      const side = idx % 3;
      const startX = side === 0 ? -b.width - 20 : side === 1 ? window.innerWidth + 20 : randomRange(100, window.innerWidth - 100);
      const startY = side === 2 ? -b.height - 20 : randomRange(80, window.innerHeight * 0.6);
      const facing = side === 1 ? -1 : 1;

      return {
        config: b,
        // x/y is the flight path; the wing-beat bob is added only when drawing, so it never
        // accumulates into the path (it used to, and its size depended on the frame rate).
        x: startX,
        y: startY,
        vx: side === 0 ? 100 : side === 1 ? -100 : 0,
        vy: side === 2 ? 80 : 30,
        takeoffV: null,
        facing,
        facingVis: facing, // eased toward facing, so turns read as a quick rotate, not a mirror snap
        angle: 0,
        bobPhase: Math.random() * Math.PI * 2,
        bobRate: 4.2,
        bobAmp: 4,
        mode: 'wandering', // 'wandering' | 'approaching' | 'resting' | 'takeoff'
        target: randomCruiseTarget(),
        perchElement: null,
        perchPos: null,
        restTimer: 0,
        wanderTimer: randomRange(1.5, 3.5),
        takeoffTimer: 0,
        el: null,
      };
    });

    const findAvailablePerch = () => {
      const perches = Array.from(document.querySelectorAll(PERCH_SELECTOR)).filter((elem) => {
        if (activePerches.has(elem)) return false;
        const r = elem.getBoundingClientRect();
        return (
          r.width > 16 &&
          r.height > 10 &&
          r.bottom > 40 &&
          r.top < window.innerHeight - 40 &&
          r.right > 20 &&
          r.left < window.innerWidth - 20
        );
      });
      if (perches.length === 0) return null;
      // the tree is their favourite spot: pick one of its perches more often than not
      const tree = perches.filter((el) => el.dataset.butterflyPerch?.startsWith('tree-'));
      const pool = tree.length && Math.random() < 0.6 ? tree : perches;
      return pool[Math.floor(Math.random() * pool.length)];
    };

    const setVisualState = (s, value) => {
      if (s.el && s.el.dataset.state !== value) s.el.dataset.state = value;
    };

    const takeOff = (s, vx, vy) => {
      if (s.perchElement) activePerches.delete(s.perchElement);
      s.perchElement = null;
      s.mode = 'takeoff';
      s.takeoffTimer = 0.55;
      s.takeoffV = { vx, vy };
      setVisualState(s, 'taking-off');
    };

    const tick = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Read phase: every layout read happens before any style write, so the browser
      // never has to recompute layout in the middle of the frame.
      for (const s of states) {
        const live = s.perchElement && s.perchElement.isConnected;
        s.perchPos = live && (s.mode === 'resting' || s.mode === 'approaching')
          ? getPerchPosition(s.perchElement, s.config)
          : null;
      }

      states.forEach((s, idx) => {
        const el = elementsRef.current[idx];
        if (!el) return;
        s.el = el;
        const b = s.config;
        let bobTarget = 4.5;
        let bobRateTarget = 4.2;

        if (s.mode === 'resting') {
          if (!s.perchPos) {
            takeOff(s, randomRange(-90, 90), -randomRange(80, 120));
          } else {
            // stay attached to the perch as the page scrolls
            s.x = s.perchPos.x;
            s.y = s.perchPos.y;
            s.vx = 0;
            s.vy = 0;
            bobTarget = 1.2;
            bobRateTarget = 3.4;

            s.restTimer -= dt;
            if (s.restTimer <= 0) {
              takeOff(s, (Math.random() > 0.5 ? 1 : -1) * randomRange(70, 120), -randomRange(80, 140));
            }
          }
        } else if (s.mode === 'takeoff') {
          // ramp up to the take-off velocity over ~0.15s instead of jumping to it
          const k = ease(14, dt);
          s.vx += (s.takeoffV.vx - s.vx) * k;
          s.vy += (s.takeoffV.vy - s.vy) * k;
          s.takeoffV.vy += dt * 60; // level out
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.takeoffTimer -= dt;
          if (s.takeoffTimer <= 0) {
            s.mode = 'wandering';
            s.wanderTimer = randomRange(3.0, 6.0);
            s.target = randomCruiseTarget();
            setVisualState(s, 'flying');
          }
        } else if (s.mode === 'approaching') {
          if (!s.perchPos) {
            if (s.perchElement) activePerches.delete(s.perchElement);
            s.perchElement = null;
            s.mode = 'wandering';
            s.wanderTimer = randomRange(2.0, 4.0);
          } else {
            const dx = s.perchPos.x - s.x;
            const dy = s.perchPos.y - s.y;
            const dist = Math.hypot(dx, dy);

            if (dist < 36) {
              // Final glide: ease onto the perch instead of snapping the last few pixels.
              const k = ease(7, dt);
              const nx = s.x + dx * k;
              const ny = s.y + dy * k;
              s.vx = (nx - s.x) / Math.max(dt, 1e-3);
              s.vy = (ny - s.y) / Math.max(dt, 1e-3);
              s.x = nx;
              s.y = ny;
              bobTarget = 1.2 + 3.3 * (dist / 36);

              if (dist < 0.8) {
                s.mode = 'resting';
                s.restTimer = randomRange(4.0, 7.5);
                setVisualState(s, 'resting');
              }
            } else {
              const speed = b.speed * clamp(dist / 90, 0.5, 1.15);
              const k = ease(b.turnSpeed, dt);
              s.vx += ((dx / dist) * speed - s.vx) * k;
              s.vy += ((dy / dist) * speed - s.vy) * k;
              s.x += s.vx * dt;
              s.y += s.vy * dt;
            }
          }
        } else {
          // wandering
          s.wanderTimer -= dt;
          const dx = s.target.x - s.x;
          const dy = s.target.y - s.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 50 || s.wanderTimer <= 0) {
            // 65% chance to go land on something, otherwise cruise somewhere new
            const perch = Math.random() < 0.65 ? findAvailablePerch() : null;
            if (perch) {
              s.perchElement = perch;
              activePerches.add(perch);
              s.mode = 'approaching';
            } else {
              s.target = randomCruiseTarget();
              s.wanderTimer = randomRange(3.0, 5.5);
            }
          }

          const k = ease(b.turnSpeed, dt);
          const d = Math.max(dist, 1);
          s.vx += ((dx / d) * b.speed - s.vx) * k;
          s.vy += ((dy / d) * b.speed - s.vy) * k;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
        }

        // Soft push back from the screen edges (not while perched)
        if (s.mode !== 'resting') {
          const margin = 20;
          if (s.x < margin) s.vx += dt * 150;
          if (s.x > window.innerWidth - b.width - margin) s.vx -= dt * 150;
          if (s.y < margin) s.vy += dt * 150;
          if (s.y > window.innerHeight - b.height - margin) s.vy -= dt * 150;
        }

        // Facing, with a dead zone so small sideways wobbles don't flip it back and forth
        if (s.vx > 22) s.facing = 1;
        else if (s.vx < -22) s.facing = -1;
        s.facingVis += (s.facing - s.facingVis) * ease(10, dt);
        const sx = Math.sign(s.facingVis || s.facing) * Math.max(Math.abs(s.facingVis), 0.08);

        // Bank into climbs and dives; level out when perched
        const targetAngle = s.mode === 'resting'
          ? 0
          : clamp((s.vy / (Math.abs(s.vx) + 20)) * 24 * s.facing, -18, 18);
        s.angle += (targetAngle - s.angle) * ease(5, dt);

        // Wing-beat bob, eased between flight and rest
        s.bobAmp += (bobTarget - s.bobAmp) * ease(4, dt);
        s.bobRate += (bobRateTarget - s.bobRate) * ease(3, dt);
        s.bobPhase += dt * s.bobRate;
        const drawY = s.y + Math.sin(s.bobPhase) * s.bobAmp;

        el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${drawY.toFixed(2)}px, 0) rotate(${s.angle.toFixed(2)}deg) scaleX(${sx.toFixed(3)})`;
      });

      animFrameId = requestAnimationFrame(tick);
    };

    animFrameId = requestAnimationFrame(tick);

    // Startle: a cursor coming close to a perched butterfly makes it fly off
    const handleMouseMove = (e) => {
      for (const s of states) {
        if (s.mode !== 'resting') continue;
        const cx = s.x + s.config.width / 2;
        const cy = s.y + s.config.height / 2;
        if (Math.hypot(e.clientX - cx, e.clientY - cy) < 45) {
          takeOff(s, (e.clientX < cx ? 1 : -1) * randomRange(120, 180), -randomRange(100, 160));
        }
      }
    };

    // Shared with the cursor character, which chases perched butterflies.
    const scare = (s, fromX, fromY) => {
      if (s.mode !== 'resting' && s.mode !== 'approaching') return;
      const cx = s.x + s.config.width / 2;
      takeOff(s, (cx >= fromX ? 1 : -1) * randomRange(130, 190), -randomRange(120, 170));
    };
    butterflies.list = states;
    butterflies.scare = scare;

    // A thunderbolt strike startles every butterfly near it, perched or flying.
    const handleZap = (e) => {
      const { x, y } = e.detail;
      for (const s of states) {
        const cx = s.x + s.config.width / 2;
        const cy = s.y + s.config.height / 2;
        if (Math.hypot(cx - x, cy - y) > 240) continue;
        if (s.mode === 'resting' || s.mode === 'approaching') scare(s, x, y);
        else {
          s.vx += (cx >= x ? 1 : -1) * 160;
          s.vy -= 120;
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('pikachu-zap', handleZap);

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('pikachu-zap', handleZap);
      butterflies.list = [];
      butterflies.scare = null;
      activePerches.clear();
    };
  }, []);


  return (
    <div className="butterfly-garden" aria-hidden="true">
      {BUTTERFLIES_CONFIG.map((b, idx) => (
        <div
          key={b.id}
          ref={(el) => (elementsRef.current[idx] = el)}
          className="butterfly"
          data-butterfly={b.id}
          data-state="flying"
          data-facing="1"
          style={{
            '--butterfly-sheet': `url(${b.src})`,
            '--butterfly-width': `${b.width}px`,
            '--butterfly-height': `${b.height}px`,
            '--butterfly-flap-duration': `${b.flapDuration}ms`,
          }}
        >
          <span className="butterfly__sprite" />
        </div>
      ))}
    </div>
  );
}
