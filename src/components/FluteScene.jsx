import React, { useEffect, useRef } from 'react';
import { bansuri, onBansuri } from '../bansuri';
import { CALF, COW, DEER, drawBird, drawNote, drawPeacock, drawQuad } from '../lib/meadow-art';
import { BODY_X, GROUND_Y, SPRITE_H, SPRITE_W, createPixelFlutist, flutePose } from '../lib/pixel-flutist';
import { useTheme } from '../theme';

// The scene under the tree, on every page: a flute player sits at the trunk. When someone plays
// the bansuri (on the Hobbies page) he lifts it to his lips, notes drift out, and the longer the
// music goes on, the more company he gets: birds land in the crown, a cow and her calf walk in
// and settle beside him, a peacock arrives and fans its tail, and a deer comes last. When the
// music stops they stay a while, then wander off one by one.

const TAU = Math.PI * 2;
const SILENCE_BEFORE_LEAVING = 18; // seconds
const SPRITE_SRC = '/images/flutist-sprite.png';
const PIXEL = 0.9; // one sprite pixel, in units

const ease = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

export default function FluteScene({ plan, season }) {
  const ref = useRef(null);
  const theme = useTheme();
  const live = useRef({ season, theme });
  live.current = { season, theme };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !plan) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(plan.w * dpr);
    canvas.height = Math.round(plan.h * dpr);
    const g = canvas.getContext('2d');

    const u = plan.R / 100; // 1 unit in CSS pixels
    const px = 1 / u; // 1 CSS pixel in units
    const G = plan.groundY;
    const X = (k) => plan.cx + k * u;
    const clampX = (x, margin) => Math.max(margin, Math.min(plan.w - margin, x));
    const offLeft = -60 * u;
    const offRight = plan.w + 60 * u;

    const S = PIXEL * u; // one sprite pixel in CSS pixels
    let flutist = null;
    const sheet = new Image();
    sheet.onload = () => {
      flutist = createPixelFlutist(sheet);
    };
    sheet.src = SPRITE_SRC;

    const guy = { x: X(-26), y: G + 4, lift: 0, open: 0, tilt: 0, sway: 0, blinkIn: 3, blinkFor: 0 };
    const spritePoint = ([sx, sy]) => [guy.x + (sx - BODY_X) * S, guy.y + (sy - GROUND_Y) * S];
    const actors = [
      { id: 'cow', kind: 'quad', cfg: COW, at: 6, leave: 4, spot: clampX(X(-104), 30 * u), y: G + 6, from: offLeft, speed: 13, stride: 17, scale: 0.85 },
      { id: 'calf', kind: 'quad', cfg: CALF, at: 7.5, leave: 3, spot: clampX(X(-112), 15 * u), y: G + 9, from: offLeft, speed: 15, stride: 11, scale: 0.85 },
      { id: 'peacock', kind: 'peacock', at: 13, leave: 2, spot: clampX(X(46), 10 * u), y: G + 6, from: offRight, speed: 11, stride: 8, scale: 0.88 },
      { id: 'deer', kind: 'quad', cfg: DEER, at: 21, leave: 1, spot: clampX(X(98), 24 * u), y: G - 3, from: offRight, speed: 17, stride: 15, scale: 0.82 },
    ].map((a) => ({
      ...a,
      state: 'away',
      x: a.from,
      dir: a.from < a.spot ? 1 : -1,
      walk: Math.random() * TAU,
      moving: 0,
      lie: 0,
      fan: 0,
      settledFor: 0,
      t: Math.random() * 10,
      blinkIn: 2 + Math.random() * 3,
      blinkFor: 0,
      ear: 0,
      earIn: 3 + Math.random() * 4,
      hop: -1,
      hopIn: 2 + Math.random() * 3,
      alpha: 0,
    }));

    const perches = plan.perches.slice(0, 5);
    const kinds = ['parakeet', 'sparrow', 'myna', 'parakeet', 'sparrow'];
    const birds = perches.map((p, i) => ({
      i,
      kind: kinds[i],
      at: 1.2 + i * 1.3,
      leave: 12 + i * 0.9,
      perch: { x: p.x + (i % 2 ? 4 : -4), y: p.y + 3 },
      state: 'away',
      t: 0,
      flap: Math.random() * TAU,
      dir: 1,
      peck: 0,
      hopIn: 2 + Math.random() * 4,
      from: null,
      to: null,
    }));

    const notes = [];
    const spawnNote = () => {
      if (notes.length > 24) return;
      const fluteEnd = spritePoint(flutePose(guy.lift).B);
      notes.push({
        x: fluteEnd[0] + (Math.random() - 0.5) * 6 * u,
        y: fluteEnd[1] - 2 * u,
        vx: (-6 - Math.random() * 6) * u,
        vy: (-12 - Math.random() * 6) * u,
        age: 0,
        life: 2.4 + Math.random() * 1.2,
        sway: Math.random() * TAU,
        glyph: Math.random() < 0.6 ? '♪' : '♫',
        size: (7 + Math.random() * 4) * u,
        rot: (Math.random() - 0.5) * 0.4,
        alpha: 0,
        color: '',
      });
    };

    let musicTime = 0;
    let silence = 999;
    let sinceSpawn = 0;
    const off = onBansuri((type) => {
      if (type === 'noteon') {
        spawnNote();
        sinceSpawn = 0;
        birds.forEach((b) => {
          if (b.state === 'perched' && Math.random() < 0.5) b.peck = 1;
        });
      }
    });

    const startBird = (b) => {
      const side = b.i % 2 ? 1 : -1;
      b.from = { x: side > 0 ? plan.w + 20 : -20, y: b.perch.y - 60 * u - Math.random() * 40 * u };
      b.to = { ...b.perch };
      b.ctrl = { x: (b.from.x + b.to.x) / 2, y: Math.min(b.from.y, b.to.y) - 30 * u };
      b.state = 'arriving';
      b.t = 0;
      b.dir = b.to.x > b.from.x ? 1 : -1;
    };
    const leaveBird = (b) => {
      const side = b.i % 2 ? -1 : 1;
      b.from = { x: b.x, y: b.y };
      b.to = { x: side > 0 ? plan.w + 30 : -30, y: b.y - 90 * u };
      b.ctrl = { x: b.x + side * 40 * u, y: b.y - 50 * u };
      b.state = 'leaving';
      b.t = 0;
      b.dir = side;
    };

    let raf;
    let last = performance.now();
    let idleClock = 0;
    let time = 0;

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      let dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      time += dt;
      const { season: seasonNow, theme: themeNow } = live.current;
      const night = themeNow === 'night';

      const playing = !!bansuri.note || now - bansuri.lastNoteAt < 1400;
      if (playing) {
        musicTime += dt;
        silence = 0;
      } else {
        silence += dt;
      }

      // quiet and nothing moving: redraw rarely
      const busy = bansuri.held || guy.lift > 0.01 || notes.length || actors.some((a) => a.state !== 'away') || birds.some((b) => b.state !== 'away');
      if (!busy) {
        idleClock += dt;
        if (idleClock < 0.1) return;
        dt = idleClock; // catch up on the frames skipped while idle
        idleClock = 0;
      }

      // --- the flute player
      guy.lift = reduce ? (bansuri.held ? 1 : 0) : ease(guy.lift, bansuri.held ? 1 : 0, 4, dt);
      if (bansuri.note) guy.open = bansuri.note.index % 7;
      const pitch = bansuri.note ? (bansuri.note.index + bansuri.note.octave * 7 - 3.5) / 7 : 0;
      guy.tilt = reduce ? 0 : ease(guy.tilt, playing ? pitch * 0.06 + Math.sin(time * 1.1) * 0.03 : 0, 3, dt);
      guy.sway = reduce ? 0 : ease(guy.sway, playing ? Math.sin(time * 1.4) * 0.04 : 0, 2.5, dt);
      guy.blinkIn -= dt;
      if (guy.blinkIn <= 0) {
        guy.blinkFor = 0.13;
        guy.blinkIn = 2.8 + Math.random() * 3.5;
      }
      guy.blinkFor = Math.max(0, guy.blinkFor - dt);
      if (bansuri.note && !reduce) {
        sinceSpawn += dt;
        if (sinceSpawn > 0.65) {
          sinceSpawn = 0;
          spawnNote();
        }
      }

      // --- animals arrive, settle and leave
      for (const a of actors) {
        a.t += dt;
        if ((a.state === 'away' || a.state === 'leaving') && musicTime >= a.at && silence < 2) {
          a.state = 'arriving';
          a.dir = a.x < a.spot ? 1 : -1;
          if (reduce) {
            a.x = a.spot;
            a.state = 'settled';
          }
        }
        if ((a.state === 'arriving' || a.state === 'settled') && silence > SILENCE_BEFORE_LEAVING + a.leave * 2.5) {
          a.state = 'leaving';
          if (reduce) a.state = 'away';
        }

        let target = a.x;
        if (a.state === 'arriving') target = a.spot;
        if (a.state === 'leaving') target = a.from;
        const canWalk = a.lie < 0.05;
        const dist = target - a.x;
        const walking = (a.state === 'arriving' || a.state === 'leaving') && Math.abs(dist) > 0.5 && canWalk;
        if (walking) {
          a.dir = Math.sign(dist);
          const step = Math.min(Math.abs(dist), a.speed * u * dt * Math.min(1, 0.3 + a.moving));
          a.x += a.dir * step;
          a.walk += ((a.speed / a.stride) * TAU * dt) * Math.min(1, 0.3 + a.moving);
        }
        a.moving = ease(a.moving, walking ? 1 : 0, 5, dt);
        if (a.state === 'arriving' && !walking && Math.abs(dist) <= 0.5) {
          a.state = 'settled';
          a.settledFor = 0;
        }
        if (a.state === 'leaving' && Math.abs(a.from - a.x) <= 0.5) a.state = 'away';
        if (a.state === 'settled') {
          a.settledFor += dt;
          // face the flute player once settled
          a.dir = a.x < guy.x ? 1 : -1;
        }

        a.alpha = reduce ? ease(a.alpha, a.state === 'away' ? 0 : 1, 3, dt) : a.state === 'away' ? 0 : 1;

        // cow lies down; peacock fans while the music plays; calf hops now and then
        if (a.id === 'cow') a.lie = ease(a.lie, a.state === 'settled' && a.settledFor > 1 ? 1 : 0, 2.2, dt);
        if (a.id === 'cow' && a.state === 'leaving' && a.lie < 0.05) a.lie = 0;
        if (a.id === 'peacock') {
          const open = a.state === 'settled' && a.settledFor > 1.2 && silence < 3;
          a.fan = reduce ? (open ? 1 : 0) : ease(a.fan, open ? 1 : 0, 1.6, dt);
        }
        if (a.id === 'calf' && a.state === 'settled' && playing && !reduce) {
          a.hopIn -= dt;
          if (a.hopIn <= 0 && a.hop < 0) {
            a.hop = 0;
            a.hopIn = 3 + Math.random() * 4;
          }
        }
        if (a.hop >= 0) {
          a.hop += dt / 0.42;
          if (a.hop >= 1) a.hop = -1;
        }
        a.blinkIn -= dt;
        if (a.blinkIn <= 0) {
          a.blinkFor = 0.14;
          a.blinkIn = 2.5 + Math.random() * 3.5;
        }
        a.blinkFor = Math.max(0, a.blinkFor - dt);
        a.earIn -= dt;
        if (a.earIn <= 0) {
          a.ear = 1;
          a.earIn = 3 + Math.random() * 5;
        }
        a.ear = Math.max(0, a.ear - dt * 4);
      }

      // --- birds
      for (const b of birds) {
        if ((b.state === 'away' || b.state === 'leaving') && musicTime >= b.at && silence < 2) {
          if (reduce) {
            b.state = 'perched';
            b.x = b.perch.x;
            b.y = b.perch.y;
          } else startBird(b);
        }
        if ((b.state === 'perched' || b.state === 'arriving') && silence > b.leave) {
          if (reduce) b.state = 'away';
          else leaveBird(b);
        }
        b.flap += dt * 22;
        if (b.state === 'arriving' || b.state === 'leaving') {
          b.t = Math.min(1, b.t + dt / (b.state === 'arriving' ? 2.4 : 1.6));
          const t = b.state === 'arriving' ? 1 - (1 - b.t) * (1 - b.t) : b.t * b.t;
          b.x = (1 - t) * (1 - t) * b.from.x + 2 * (1 - t) * t * b.ctrl.x + t * t * b.to.x;
          b.y = (1 - t) * (1 - t) * b.from.y + 2 * (1 - t) * t * b.ctrl.y + t * t * b.to.y;
          if (b.t >= 1) b.state = b.state === 'arriving' ? 'perched' : 'away';
        }
        if (b.state === 'perched') {
          b.hopIn -= dt;
          if (b.hopIn <= 0) {
            b.dir = -b.dir;
            b.hopIn = 2 + Math.random() * 4;
          }
          b.peck = Math.max(0, b.peck - dt * 3);
        }
      }

      if (actors.every((a) => a.state === 'away') && birds.every((b) => b.state === 'away') && silence > SILENCE_BEFORE_LEAVING) musicTime = 0;

      // --- notes drift up and fade
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.age += dt;
        if (n.age > n.life) {
          notes.splice(i, 1);
          continue;
        }
        n.sway += dt * 2.2;
        n.x += (n.vx + Math.sin(n.sway) * 8 * u) * dt;
        n.y += n.vy * dt;
        n.alpha = Math.min(1, n.age / 0.25) * Math.min(1, (n.life - n.age) / 0.8) * 0.85;
        n.color = night ? '#f6e7b8' : '#7a5638';
      }

      // --- draw, back to front
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, plan.w, plan.h);
      const doze = night && silence > 4;
      const items = [
        { y: guy.y, draw: () => drawGuy() },
        ...actors.filter((a) => a.state !== 'away' || a.alpha > 0.01).map((a) => ({ y: a.y, draw: () => drawActor(a, doze) })),
      ].sort((p, q) => p.y - q.y);
      items.forEach((it) => it.draw());

      const puff = seasonNow === 'winter' ? 1 : 0;
      for (const b of birds) {
        if (b.state === 'away') continue;
        g.save();
        g.translate(b.x, b.y);
        g.scale(u * 1.1, u * 1.1);
        drawBird(g, { kind: b.kind, dir: b.dir, flying: b.state !== 'perched', flap: b.flap, puff, peck: Math.sin(b.peck * Math.PI), px });
        g.restore();
      }
      notes.forEach((n) => drawNote(g, n));

      function drawGuy() {
        if (!flutist) return;
        g.fillStyle = 'rgba(40, 30, 20, 0.2)';
        g.beginPath();
        g.ellipse(guy.x, guy.y - S, 30 * S, 4 * S, 0, 0, TAU);
        g.fill();
        const sprite = flutist.render({
          lift: guy.lift,
          open: guy.open,
          // eyes close while he plays; otherwise he blinks now and then
          eyesClosed: guy.lift > 0.7 || (!reduce && guy.blinkFor > 0),
          headDx: Math.round(guy.sway * 25),
          hat: seasonNow === 'winter',
        });
        const snap = (v) => Math.round(v * dpr) / dpr;
        const [x0, y0] = spritePoint([0, 0]);
        g.imageSmoothingEnabled = false;
        g.drawImage(sprite, snap(x0), snap(y0), snap(SPRITE_W * S), snap(SPRITE_H * S));
        g.imageSmoothingEnabled = true;
      }

      function drawActor(a, dozing) {
        g.save();
        g.globalAlpha = a.alpha;
        const hopY = a.hop >= 0 ? -Math.sin(a.hop * Math.PI) * 4 * u : 0;
        g.translate(a.x, a.y + hopY);
        g.scale(u * a.scale, u * a.scale);
        const asleep = dozing && a.state === 'settled';
        if (a.kind === 'peacock') {
          drawPeacock(g, { dir: a.dir, walk: a.walk, moving: a.moving, fan: a.fan, t: a.t, blink: asleep || a.blinkFor > 0, px: px / a.scale });
        } else {
          drawQuad(g, a.cfg, {
            dir: a.dir,
            walk: a.walk,
            moving: a.moving,
            lie: a.lie,
            blink: asleep || a.blinkFor > 0,
            tail: a.t,
            ear: a.ear,
            nod: asleep ? 0.6 : 0,
            px: px / a.scale,
          });
        }
        g.restore();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      off();
    };
  }, [plan]);

  return <canvas ref={ref} className="tree-art__scene" aria-hidden="true" />;
}
