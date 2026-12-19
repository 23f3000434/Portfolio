import React, { useEffect, useRef, useState } from 'react';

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
const FOLLOW_SPEED = 0.14;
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

    const mouse = { x: -100, y: -100 };
    const follower = { x: -100, y: -100 };
    let angle = 0;
    let flipped = false;
    let moving = false;
    let visible = false;
    let hasMoved = false;
    let frame;

    const show = (next) => {
      if (visible !== next) {
        visible = next;
        setIsVisible(next);
      }
    };

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!hasMoved) {
        hasMoved = true;
        follower.x = e.clientX;
        follower.y = e.clientY;
      }
      show(true);
    };
    const handleMouseLeave = () => show(false);

    const update = () => {
      const dx = mouse.x - follower.x;
      const dy = mouse.y - follower.y;
      follower.x += FOLLOW_SPEED * dx;
      follower.y += FOLLOW_SPEED * dy;

      const nowMoving = Math.hypot(dx, dy) > 0.5;
      if (nowMoving) {
        if (Math.abs(dx) > 0.5) flipped = dx < 0;
        // Angle of travel relative to the way the sprite faces: when moving left the sprite is
        // mirrored, so measure against -x and negate, giving a smooth tilt instead of ±180°.
        const deg = (180 / Math.PI) * Math.atan2(dy, Math.abs(dx));
        const target = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, flipped ? -deg : deg));
        angle += (target - angle) * 0.2;
      }
      if (nowMoving !== moving) {
        moving = nowMoving;
        setIsMoving(nowMoving);
      }

      if (containerRef.current) {
        containerRef.current.style.transform = `translate3d(${follower.x}px, ${follower.y}px, 0)`;
      }
      if (imgRef.current) {
        imgRef.current.style.transform = `rotate(${angle.toFixed(1)}deg)${flipped ? ' scaleX(-1)' : ''}`;
      }

      frame = requestAnimationFrame(update);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', handleMouseLeave);
    frame = requestAnimationFrame(update);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave);
      cancelAnimationFrame(frame);
    };
  }, [enabled]);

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
