import React, { useEffect, useRef, useState } from 'react';
import { butterflies } from '../critters';
import { createThunderLayer } from './thunderbolt';

export const CURSOR_OPTIONS = [
  { id: 'pikachu', name: 'Pikachu', moveSrc: '/cursors-move/pikachu.gif', stopSrc: '/cursors-stop/pikachu-stop.gif' },
  { id: 'mario', name: 'Mario', moveSrc: '/cursors-move/mario.gif', stopSrc: '/cursors-stop/mario-stop.gif' },
  { id: 'luffy', name: 'Luffy', moveSrc: '/cursors-move/luffy.gif', stopSrc: '/cursors-stop/luffy-stop.gif' },
  { id: 'sonic', name: 'Sonic', moveSrc: '/cursors-move/sonic.gif', stopSrc: '/cursors-stop/sonic-stop.gif' },
  { id: 'amongus', name: 'Among Us', moveSrc: '/cursors-move/amongus.gif', stopSrc: '/cursors-stop/amongus-stop.gif' },
  { id: 'none', name: 'None', moveSrc: null, stopSrc: null },
];

const STORAGE_KEY = 'cursor-type';
const CHANGE_EVENT = 'cursor-change';
const DEFAULT_CURSOR = 'pikachu';
// 0.14 of the remaining distance per 60 Hz frame, as a rate so it feels the same at 120 Hz
const FOLLOW_RATE = 9;
// Chasing butterflies (all characters)
const IDLE_BEFORE_CHASE_MS = 1500; // only when the mouse has been still this long
const CHASE_RADIUS = 300;
const CHASE_COOLDOWN_MS = 7000;
const RUN_SPEED = 340; // px/s
const POUNCE_S = 0.45;
// Thunderbolt (Pikachu only): hold still this long to start charging, full charge after CHARGE_MS more
const HOLD_DELAY_MS = 220;
const CHARGE_MS = 900;
const MIN_ZAP = 0.12;
const MAX_TILT_DEG = 45;

const readCursorType = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_CURSOR;
  } catch {
    return DEFAULT_CURSOR;
  }
};

/** The chosen cursor character, persisted in localStorage and kept in sync across components. */
export function useCursorType() {
  const [cursorType, setCursorTypeState] = useState(readCursorType);

  useEffect(() => {
    const sync = () => setCursorTypeState(readCursorType());
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);

  const setCursorType = (id) => {
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // storage unavailable (private mode): still update this session
    }
    setCursorTypeState(id);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };

  return [cursorType, setCursorType];
}

export default function CustomCursor() {
  const [cursorType] = useCursorType();
  const selected = CURSOR_OPTIONS.find((c) => c.id === cursorType) || CURSOR_OPTIONS[0];
  const enabled = Boolean(selected.moveSrc);

  const containerRef = useRef(null);
  const imgRef = useRef(null);
  // Only these two change React output (which GIF, and opacity), so they are the only state.
  // Position and rotation are written straight to the DOM each frame.
  const [isMoving, setIsMoving] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!enabled || window.matchMedia('(pointer: coarse)').matches) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canZap = selected.id === 'pikachu' && !reducedMotion;
    const canChase = !reducedMotion;
    const thunder = canZap ? createThunderLayer() : null;

    const mouse = { x: -100, y: -100 };
    const follower = { x: -100, y: -100 };
    let angle = 0;
    let flipped = false;
    let moving = false;
    let visible = false;
    let hasMoved = false;
    let frame;
    let last = performance.now();

    // 'follow' the mouse | 'chase' a perched butterfly | 'pounce' on it | 'return' to the mouse
    let mode = 'follow';
    let chaseTarget = null;
    let pounceT = 0;
    let lastActivity = performance.now();
    let chaseCooldownUntil = 0;

    // Thunderbolt charge: press and hold still, release to fire.
    let press = null; // { x, y, t }
    let charging = false;
    let chargeLevel = 0;

    const show = (next) => {
      if (visible !== next) {
        visible = next;
        setIsVisible(next);
      }
    };

    const stopChase = () => {
      if (mode === 'chase' || mode === 'pounce') mode = 'return';
      chaseTarget = null;
    };

    const endCharge = () => {
      press = null;
      if (charging) {
        charging = false;
        chargeLevel = 0;
        document.documentElement.classList.remove('is-charging');
        if (imgRef.current) imgRef.current.style.filter = '';
      }
    };

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      lastActivity = performance.now();
      stopChase();
      if (!hasMoved) {
        hasMoved = true;
        follower.x = e.clientX;
        follower.y = e.clientY;
      }
      // moving while pressed means selecting or dragging, not charging
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) endCharge();
      show(true);
    };
    const handleMouseLeave = () => {
      show(false);
      endCharge();
    };

    const handleMouseDown = (e) => {
      lastActivity = performance.now();
      stopChase();
      // no thunderbolt while rolling snow or while the snowman is armed
      const busy = document.documentElement.classList.contains('snowman-armed') || e.target.closest?.('.snow-ground, .bansuri-dock');
      if (canZap && !busy && e.button === 0) press = { x: e.clientX, y: e.clientY, t: performance.now() };
    };

    // After a zap, swallow the click that follows so a link under the cursor doesn't open.
    const swallowClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const handleMouseUp = () => {
      if (charging && chargeLevel >= MIN_ZAP) {
        thunder.strike(follower.x, follower.y, chargeLevel);
        window.addEventListener('click', swallowClick, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallowClick, true), 300);
      }
      endCharge();
    };

    const findPerchedButterfly = () => {
      let best = null;
      for (const s of butterflies.list) {
        if (s.mode !== 'resting') continue;
        const bx = s.x + s.config.width / 2;
        const by = s.y + s.config.height / 2;
        const d = Math.hypot(bx - follower.x, by - follower.y);
        if (d < CHASE_RADIUS && d > 40 && (!best || d < best.d)) best = { s, d };
      }
      return best && best.s;
    };

    // Run at a steady speed toward (tx, ty); returns the remaining distance.
    const runToward = (tx, ty, dt) => {
      const dx = tx - follower.x;
      const dy = ty - follower.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01) {
        const step = Math.min(dist, RUN_SPEED * dt);
        follower.x += (dx / dist) * step;
        follower.y += (dy / dist) * step;
      }
      return dist;
    };

    const update = (now) => {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      const prevX = follower.x;
      const prevY = follower.y;
      let hop = 0;

      if (charging || (press && now - press.t > HOLD_DELAY_MS)) {
        if (!charging) {
          charging = true;
          document.documentElement.classList.add('is-charging');
          window.getSelection()?.removeAllRanges();
        }
        chargeLevel = Math.min(1, (now - press.t - HOLD_DELAY_MS) / CHARGE_MS);
      }

      if (
        canChase &&
        visible &&
        mode === 'follow' &&
        !press &&
        now - lastActivity > IDLE_BEFORE_CHASE_MS &&
        now > chaseCooldownUntil
      ) {
        const target = findPerchedButterfly();
        if (target) {
          chaseTarget = target;
          mode = 'chase';
        }
      }

      if (mode === 'chase') {
        if (!chaseTarget || chaseTarget.mode !== 'resting') {
          mode = 'return'; // it flew off on its own
        } else {
          // stand just under the butterfly, then pounce
          const tx = chaseTarget.x + chaseTarget.config.width / 2;
          const ty = chaseTarget.y + chaseTarget.config.height + 10;
          if (runToward(tx, ty, dt) < 24) {
            butterflies.scare?.(chaseTarget, follower.x, follower.y);
            mode = 'pounce';
            pounceT = 0;
            chaseCooldownUntil = now + CHASE_COOLDOWN_MS;
          }
        }
      } else if (mode === 'pounce') {
        pounceT += dt;
        hop = -Math.sin(Math.min(pounceT / POUNCE_S, 1) * Math.PI) * 22;
        if (pounceT >= POUNCE_S) mode = 'return';
      } else if (mode === 'return') {
        if (runToward(mouse.x, mouse.y, dt) < 10) mode = 'follow';
      } else {
        follower.x += (mouse.x - follower.x) * (1 - Math.exp(-FOLLOW_RATE * dt));
        follower.y += (mouse.y - follower.y) * (1 - Math.exp(-FOLLOW_RATE * dt));
      }

      // face and tilt along the direction actually travelled this frame
      const dx = follower.x - prevX;
      const dy = follower.y - prevY;
      const nowMoving = mode !== 'follow' || Math.hypot(mouse.x - follower.x, mouse.y - follower.y) > 0.5;
      if (Math.hypot(dx, dy) > 0.05) {
        if (Math.abs(dx) > 0.05) flipped = dx < 0;
        // Angle of travel relative to the way the sprite faces: when moving left the sprite is
        // mirrored, so measure against -x and negate, giving a smooth tilt instead of ±180°.
        const deg = (180 / Math.PI) * Math.atan2(dy, Math.abs(dx));
        const target = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, flipped ? -deg : deg));
        angle += (target - angle) * (1 - Math.exp(-13 * dt));
      } else if (mode === 'pounce') {
        angle += (0 - angle) * (1 - Math.exp(-13 * dt));
      }
      if (nowMoving !== moving) {
        moving = nowMoving;
        setIsMoving(nowMoving);
      }

      // charging: tremble and glow
      const jitter = charging ? chargeLevel * 1.6 : 0;
      const jx = jitter ? (Math.random() - 0.5) * 2 * jitter : 0;
      const jy = jitter ? (Math.random() - 0.5) * 2 * jitter : 0;
      if (containerRef.current) {
        containerRef.current.style.transform = `translate3d(${(follower.x + jx).toFixed(2)}px, ${(follower.y + jy + hop).toFixed(2)}px, 0)`;
      }
      if (imgRef.current) {
        imgRef.current.style.transform = `rotate(${angle.toFixed(1)}deg)${flipped ? ' scaleX(-1)' : ''}`;
        if (charging) {
          imgRef.current.style.filter = `drop-shadow(0 0 ${(3 + chargeLevel * 9).toFixed(1)}px rgba(250, 204, 21, ${(0.5 + chargeLevel * 0.5).toFixed(2)}))`;
        }
      }

      thunder?.render(dt, charging ? { x: follower.x, y: follower.y, level: chargeLevel } : null);
      frame = requestAnimationFrame(update);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('blur', endCharge);
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);
    frame = requestAnimationFrame(update);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('blur', endCharge);
      window.removeEventListener('click', swallowClick, true);
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
      cancelAnimationFrame(frame);
      endCharge();
      thunder?.destroy();
    };
  }, [enabled, selected.id]);


  if (!enabled) return null;

  return (
    <div
      ref={containerRef}
      className="custom-cursor-follower"
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 9999,
        pointerEvents: 'none',
        width: '38px',
        height: '38px',
        marginLeft: '-19px',
        marginTop: '-19px',
        opacity: isVisible ? 1 : 0,
        transition: 'opacity 200ms ease',
        willChange: 'transform',
      }}
    >
      <img
        ref={imgRef}
        src={isMoving ? selected.moveSrc : selected.stopSrc}
        alt=""
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.12))',
          display: 'block',
        }}
      />
    </div>
  );
}
