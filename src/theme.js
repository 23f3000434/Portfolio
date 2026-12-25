import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

// Day/night theme. The choice lives on <html data-theme>, set before first paint by the
// inline script in index.html (same rules as resolveTheme below, so there is no flash).
// With no saved choice the visitor's own clock decides: night from 7pm to 6am.

const STORAGE_KEY = 'theme';
const EVENT = 'themechange';

export function isNightHour(date = new Date()) {
  const h = date.getHours();
  return h >= 19 || h < 6;
}

export function resolveTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'night' || saved === 'day') return saved;
  } catch {
    // storage blocked: fall through to the clock
  }
  return isNightHour() ? 'night' : 'day';
}

export function getTheme() {
  return document.documentElement.dataset.theme === 'night' ? 'night' : 'day';
}

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Switch theme. When `origin` (an element or {x, y}) is given and the browser supports
 * view transitions, the new theme grows out of that point as a circle.
 */
export function setTheme(theme, origin) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // not persisted; still switch for this visit
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduced || !origin) {
    apply(theme);
    return;
  }

  let x;
  let y;
  if (origin instanceof Element) {
    const r = origin.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  } else {
    ({ x, y } = origin);
  }
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  // flushSync so React has rendered the new theme before the "after" snapshot is taken.
  const transition = document.startViewTransition(() => flushSync(() => apply(theme)));
  transition.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    })
    .catch(() => {});
}

export function toggleTheme(origin) {
  setTheme(getTheme() === 'night' ? 'day' : 'night', origin);
}

const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme, () => 'day');
}
