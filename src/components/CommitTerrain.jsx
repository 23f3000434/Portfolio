import React, { useEffect, useRef, useState } from 'react';
import { buildField, contourSegments, levelsFor } from '../lib/terrain';
import TopographyCanvas from './TopographyCanvas';

// Background for /projects: a contour map made from the last year of GitHub contributions
// (see src/lib/terrain.js for how commits become terrain). If the data can't be loaded it
// falls back to the original procedural topography lines.

const GITHUB_URL = 'https://github.com/23f3000434';
const RISE_MS = 1100; // contour levels appear bottom-up over this long on load
const HOVER_RADIUS = 60;
const SUMMITS = 3; // always label this many of the busiest weeks

const formatWeek = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function useContributions() {
  const [state, setState] = useState({ status: 'loading', data: null });
  useEffect(() => {
    let cancelled = false;
    fetch('/api/contributions')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`))))
      .then((data) => {
        if (!Array.isArray(data?.weeks) || !data.weeks.length) throw new Error('no data');
        if (!cancelled) setState({ status: 'ready', data });
      })
      .catch(() => !cancelled && setState({ status: 'failed', data: null }));
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

function TerrainCanvas({ data }) {
  const canvasRef = useRef(null);
  const tipRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const tip = tipRef.current;
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let offsetX = 0; // the canvas starts right of the tree panel
    let levels = []; // { path: Path2D, index: boolean }
    let peaks = [];
    let summits = [];
    let ink = '24, 24, 27';
    let halo = '252, 250, 247';
    let font = 'ui-monospace, monospace';
    const start = performance.now();
    const mouse = { x: -1, y: -1 };
    const lean = { x: 0, y: 0 };
    let hovered = null;
    let raf = 0;

    const readTheme = () => {
      const cs = getComputedStyle(document.documentElement);
      ink = cs.getPropertyValue('--terrain-ink').trim() || ink;
      halo = cs.getPropertyValue('--terrain-halo').trim() || halo;
      font = cs.getPropertyValue('--font-mono').trim() || font;
      schedule();
    };

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const box = canvas.getBoundingClientRect();
      w = box.width;
      h = box.height;
      offsetX = box.left;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const field = buildField(data, w, h);
      levels = levelsFor(field).map((level, k) => {
        const seg = contourSegments(field, level);
        const path = new Path2D();
        for (let i = 0; i < seg.length; i += 4) {
          path.moveTo(seg[i], seg[i + 1]);
          path.lineTo(seg[i + 2], seg[i + 3]);
        }
        return { path, index: (k + 1) % 5 === 0 };
      });
      peaks = field.peaks;
      summits = [...peaks].filter((p) => p.total > 0).sort((a, b) => b.total - a.total).slice(0, SUMMITS);
      schedule();
    };

    const label = (text, x, y, alpha) => {
      ctx.font = `10px ${font}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(${halo}, ${alpha})`;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = `rgba(${ink}, ${alpha})`;
      ctx.fillText(text, x, y);
    };

    const draw = (now) => {
      raf = 0;
      const rise = reducedMotion ? 1 : Math.min(1, (now - start) / RISE_MS);
      const target = reducedMotion || mouse.x < 0 ? { x: 0, y: 0 } : { x: (mouse.x / w - 0.5) * -14, y: (mouse.y / h - 0.5) * -10 };
      lean.x += (target.x - lean.x) * 0.12;
      lean.y += (target.y - lean.y) * 0.12;
      const settling = Math.abs(target.x - lean.x) > 0.05 || Math.abs(target.y - lean.y) > 0.05;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(lean.x, lean.y);

      levels.forEach((lv, k) => {
        // each level fades in a little after the one below it: the terrain rises
        const appear = Math.min(1, Math.max(0, rise * (levels.length + 4) - k) / 4);
        if (appear <= 0) return;
        ctx.lineWidth = lv.index ? 1.3 : 0.75;
        ctx.strokeStyle = `rgba(${ink}, ${(lv.index ? 0.26 : 0.13) * appear})`;
        ctx.stroke(lv.path);
      });

      if (rise >= 1) {
        for (const s of summits) {
          if (hovered === s) continue;
          label(`▲ ${s.total}`, s.x, s.y - 8, 0.55);
        }
        if (hovered) {
          ctx.fillStyle = `rgba(${ink}, 0.7)`;
          ctx.beginPath();
          ctx.arc(hovered.x, hovered.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // The hover label is a DOM tooltip above the page (the canvas is under the cards), kept on screen.
      if (hovered && rise >= 1) {
        const commits = `${hovered.total} contribution${hovered.total === 1 ? '' : 's'}`;
        const text = `▲ ${commits} · week of ${formatWeek(hovered.start)}`;
        if (tip.textContent !== text) tip.textContent = text;
        const tw = tip.offsetWidth;
        const x = offsetX + Math.min(Math.max(hovered.x + lean.x - tw / 2, 8), w - tw - 8);
        tip.style.transform = `translate3d(${x.toFixed(1)}px, ${(hovered.y + lean.y - 30).toFixed(1)}px, 0)`;
        tip.style.opacity = '1';
      } else {
        tip.style.opacity = '0';
      }
      ctx.restore();

      if (rise < 1 || settling) schedule();
    };

    function schedule() {
      if (!raf) raf = requestAnimationFrame(draw);
    }

    const onMove = (e) => {
      mouse.x = e.clientX - offsetX;
      mouse.y = e.clientY;
      // hit-test against the peaks, in terrain coordinates
      const mx = e.clientX - offsetX - lean.x;
      const my = e.clientY - lean.y;
      let best = null;
      let bestD = HOVER_RADIUS;
      for (const p of peaks) {
        if (!p.total) continue;
        const d = Math.hypot(p.x - mx, p.y - my);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      // only when the pointer is over open background, not over a card or text
      const overContent = e.target instanceof Element && e.target.closest('.project-card, header, a, button, nav, footer');
      hovered = overContent ? null : best;
      schedule();
    };

    let resizeTimer;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    };

    readTheme();
    build();
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('themechange', readTheme);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('themechange', readTheme);
    };
  }, [data]);

  return (
    <>
      <canvas ref={canvasRef} className="commit-terrain" aria-hidden="true" />
      <div ref={tipRef} className="commit-terrain__tip" aria-hidden="true" />
    </>
  );
}

export default function CommitTerrain() {
  const { status, data } = useContributions();
  if (status === 'failed') return <TopographyCanvas />;
  if (status !== 'ready') return null;

  return (
    <>
      <TerrainCanvas data={data} />
      <a className="commit-terrain__legend" href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
        ▲ this terrain is my last year on GitHub · {data.total} contributions · hover a peak
      </a>
    </>
  );
}
