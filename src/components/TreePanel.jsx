import React, { useEffect, useRef, useState } from 'react';
import { SEASONS, drawLeafShape, paintTree, planTree } from '../lib/tree-painter';
import { useTheme } from '../theme';
import WinterWorld from './WinterWorld';
import FluteScene from './FluteScene';

// The big painted tree on the left of the layout (a banner across the top on small screens).
// - One canvas per season, all painted from the same plan, so switching crossfades the colours
//   while every clump stays in place. The choice is remembered.
// - Petals (spring) or leaves (summer, autumn) drift down and settle on the grass; winter has its
//   own snow (WinterWorld). Not with reduced motion.
// - Invisible perch spots on the crown give the butterflies somewhere to land, and a box around
//   the canopy tells the night fireflies where to gather.

const SEASON_KEY = 'tree-season';
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
const FALL_RATE = { spring: 3.4, summer: 1.6, autumn: 3 }; // per second
const MAX_FALLING = 48;
const MAX_SETTLED = 36;
const SEED = 11;

function readSeason() {
  try {
    const s = localStorage.getItem(SEASON_KEY);
    return SEASONS[s] ? s : 'spring';
  } catch {
    return 'spring';
  }
}

function useFallingPetals(canvasRef, plan, season, active) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !plan || !active || !FALL_RATE[season]) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = canvas.getContext('2d');
    const palette = SEASONS[season].leaves;
    const colours = SEASONS[season].fall.map((i) => palette[i]);
    const rate = FALL_RATE[season];
    const scale = Math.max(0.6, plan.R / 240);
    const falling = [];
    const settled = [];
    let raf;
    let last = performance.now();
    let spawnClock = 0;
    let gust = 0;

    const spawn = () => {
      const c = plan.clumps[Math.floor(Math.random() * plan.clumps.length)];
      const petal = season === 'spring' && Math.random() < 0.8;
      falling.push({
        x: c.x + (Math.random() - 0.5) * c.r * 1.4,
        y: c.y + c.r * 0.2,
        vx: (Math.random() - 0.35) * 16,
        vy: 16 + Math.random() * 18,
        size: (petal ? 3.2 : 5) * scale + Math.random() * 2.5 * scale,
        petal,
        spin: Math.random() * Math.PI * 2,
        spinRate: 1.5 + Math.random() * 2.5,
        sway: Math.random() * Math.PI * 2,
        colour: colours[Math.floor(Math.random() * colours.length)],
        // where it will come to rest on the grass
        restY: plan.groundY + (Math.random() - 0.3) * 8 * scale,
      });
    };

    const draw = (p, alpha, flat) => {
      g.save();
      g.globalAlpha = alpha;
      g.translate(p.x, p.y);
      g.rotate(p.spin * 0.5);
      g.scale(flat ? 1 : Math.cos(p.spin), flat ? 0.45 : 1); // flutters while falling; lies flat after
      if (p.petal) {
        g.fillStyle = p.colour;
        g.beginPath();
        g.ellipse(0, 0, p.size, p.size * 0.62, 0, 0, Math.PI * 2);
        g.fill();
      } else {
        drawLeafShape(g, 'leaf', p.size, p.size * 0.5, p.colour);
      }
      g.restore();
    };

    const tick = (now) => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      // now and then a gust shakes a flurry loose
      gust = Math.max(0, gust - dt * 0.5);
      if (Math.random() < dt * 0.08) gust = 1;
      spawnClock += dt * rate * (1 + gust * 2.5);
      while (spawnClock > 1) {
        spawnClock -= 1;
        if (falling.length < MAX_FALLING) spawn();
      }
      g.clearRect(0, 0, plan.w, plan.h);
      for (let i = settled.length - 1; i >= 0; i--) {
        const p = settled[i];
        p.age += dt;
        const fade = Math.min(1, (p.life - p.age) / 1.2);
        if (fade <= 0) {
          settled.splice(i, 1);
          continue;
        }
        draw(p, 0.9 * fade, true);
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        const p = falling[i];
        p.sway += dt * 1.6;
        p.spin += dt * p.spinRate;
        p.x += (p.vx + Math.sin(p.sway) * 18 + gust * 22) * dt;
        p.y += p.vy * dt;
        if (p.y >= p.restY) {
          falling.splice(i, 1);
          p.y = p.restY;
          p.age = 0;
          p.life = 3 + Math.random() * 4;
          settled.push(p);
          if (settled.length > MAX_SETTLED) settled.shift();
          continue;
        }
        draw(p, 0.9, false);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      g.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [canvasRef, plan, season, active]);
}

export default function TreePanel() {
  const theme = useTheme();
  const [season, setSeason] = useState(readSeason);
  const [plan, setPlan] = useState(null);
  const artRef = useRef(null);
  const canvasRefs = useRef({});
  const petalRef = useRef(null);
  const painted = useRef({}); // season -> plan it was painted with

  // re-plan when the panel changes size
  useEffect(() => {
    const art = artRef.current;
    let timer;
    const measure = () => {
      const r = art.getBoundingClientRect();
      if (r.width < 50 || r.height < 50) return;
      setPlan(planTree(r.width, r.height, SEED));
    };
    measure();
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(measure, 120);
    });
    ro.observe(art);
    return () => {
      ro.disconnect();
      clearTimeout(timer);
    };
  }, []);

  // paint: the visible season right away, the others when the browser is idle
  useEffect(() => {
    if (!plan) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const paint = (s) => {
      if (painted.current[s] === plan) return;
      const c = canvasRefs.current[s];
      if (!c) return;
      c.width = Math.round(plan.w * dpr);
      c.height = Math.round(plan.h * dpr);
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, plan.w, plan.h);
      paintTree(g, plan, s);
      painted.current[s] = plan;
    };
    paint(season);
    const later = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    const cancel = window.cancelIdleCallback || clearTimeout;
    const ids = SEASON_ORDER.filter((s) => s !== season).map((s) => later(() => paint(s)));

    const pc = petalRef.current;
    pc.width = Math.round(plan.w * dpr);
    pc.height = Math.round(plan.h * dpr);
    pc.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    return () => ids.forEach((id) => cancel(id));
  }, [plan, season]);

  useFallingPetals(petalRef, plan, season, true);

  // lets the page react to the season (winter cools the page and grounds the butterflies)
  useEffect(() => {
    document.documentElement.dataset.season = season;
    return () => delete document.documentElement.dataset.season;
  }, [season]);

  const choose = (s) => {
    setSeason(s);
    try {
      localStorage.setItem(SEASON_KEY, s);
    } catch {
      // not persisted
    }
  };

  return (
    <aside className="tree-panel" aria-label="A painted tree">
      <div ref={artRef} className="tree-art" data-season={season}>
        {SEASON_ORDER.map((s) => (
          <canvas
            key={s}
            ref={(el) => (canvasRefs.current[s] = el)}
            className="tree-art__layer"
            data-active={s === season}
            aria-hidden="true"
          />
        ))}
        <canvas ref={petalRef} className="tree-art__petals" aria-hidden="true" />

        {plan && (
          <>
            {plan.perches.map((p, i) => (
              <span
                key={i}
                className="tree-perch"
                data-butterfly-perch={`tree-${i}`}
                style={{ left: p.x - 12, top: p.y }}
              />
            ))}
            <FluteScene plan={plan} season={season} />
            {season === 'winter' && <WinterWorld plan={plan} artRef={artRef} />}
            <span
              className="tree-firefly-home"
              data-firefly-home
              style={{ left: plan.canopy.x, top: plan.canopy.y, width: plan.canopy.w, height: plan.canopy.h }}
            />
          </>
        )}
      </div>

      <div className="tree-seasons" role="radiogroup" aria-label="Tree season">
        {SEASON_ORDER.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={s === season}
            className={`tree-seasons__btn${s === season ? ' is-active' : ''}`}
            onClick={() => choose(s)}
            title={`${SEASONS[s].label} tree`}
          >
            <span className="tree-seasons__dot" style={{ background: SEASONS[s].leaves[3] }} />
            {SEASONS[s].label}
          </button>
        ))}
      </div>
      <p className="tree-hint">
        hold <kbd>1</kbd>–<kbd>9</kbd> and he plays
      </p>
    </aside>
  );
}
