import React, { useEffect, useState, useRef } from 'react';
import { CURSOR_OPTIONS, useCursorType } from './CustomCursor';
import { Link } from './ui';
import { toggleTheme, useTheme } from '../theme';

const RESUME_URL = '/AshitoshJagtapResume.pdf';

// Each item is both a nav link and a keyboard shortcut.
const NAV_ITEMS = [
  { key: 'h', label: 'home', path: '/', isActive: (p) => p === '/' },
  { key: 'p', label: 'projects', path: '/projects', isActive: (p) => p.startsWith('/projects') },
  { key: 'b', label: 'blog & memes', path: '/blog', isActive: (p) => p.startsWith('/blog') },
  { key: 'k', label: 'hobbies', path: '/hobbies', isActive: (p) => p.startsWith('/hobbies') },
];

// Play/pause the background lofi track. The 'play'/'pause' listeners below keep the
// button state in sync, so this needs nothing from React and can't go stale.
function toggleSound() {
  const audio = document.getElementById('bg-lofi-audio');
  if (!audio) return;

  if (audio.paused) {
    audio.volume = 0.35;
    audio.play().catch((err) => console.warn('Audio play error:', err));
  } else {
    audio.pause();
  }
}

const openResume = () => window.open(RESUME_URL, '_blank');

function ThemeToggle() {
  const theme = useTheme();
  const night = theme === 'night';
  return (
    <button
      type="button"
      id="theme-toggle"
      onClick={(e) => toggleTheme(e.currentTarget)}
      className={`sound-toggle-btn theme-toggle${night ? ' sound-on' : ''}`}
      title={night ? 'Switch to day [n]' : 'Switch to night [n]'}
      aria-label={night ? 'Switch to day mode' : 'Switch to night mode'}
    >
      <span className="theme-toggle__icon" aria-hidden="true">{night ? '☾' : '☀'}</span>
      <span className="utility-label">{night ? 'night' : 'day'}</span>
    </button>
  );
}

function CursorMenu() {
  const [cursorType, setCursorType] = useCursorType();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div ref={menuRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`sound-toggle-btn ${cursorType !== 'none' ? 'sound-on' : ''}`}
        title="Interactive Character Cursor"
        aria-label="Interactive Character Cursor"
        aria-expanded={open}
      >
        <span style={{ fontSize: '11px' }}>⚡</span>
        <span className="utility-label">{cursorType === 'none' ? 'pika off' : cursorType}</span>
      </button>

      {open && (
        <div className="cursor-menu">
          <div className="cursor-menu__heading">SELECT CURSOR</div>
          {CURSOR_OPTIONS.map((c) => {
            const active = cursorType === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCursorType(c.id);
                  setOpen(false);
                }}
                className={`cursor-menu__item${active ? ' cursor-menu__item--active' : ''}`}
              >
                {c.moveSrc ? (
                  <img src={c.moveSrc} alt="" className="cursor-menu__icon" />
                ) : (
                  <span className="cursor-menu__none">✕</span>
                )}
                <span>{c.name}</span>
                {active && <span className="cursor-menu__check">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Navbar({ currentPath, onNavigate, soundEnabled, setSoundEnabled }) {
  // Keep the button in sync with the audio element, whoever starts or stops it.
  useEffect(() => {
    const audio = document.getElementById('bg-lofi-audio');
    if (!audio) return;

    const onPlay = () => setSoundEnabled(true);
    const onPause = () => setSoundEnabled(false);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, [setSoundEnabled]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const t = e.target;
      if (
        t instanceof HTMLInputElement ||
        t instanceof HTMLTextAreaElement ||
        t instanceof HTMLSelectElement ||
        t.isContentEditable ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      const item = NAV_ITEMS.find((n) => n.key === key);
      if (item) onNavigate(item.path);
      else if (key === 'm') toggleSound();
      else if (key === 'r') openResume();
      else if (key === 'n') toggleTheme(document.getElementById('theme-toggle'));
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onNavigate]);

  return (
    <nav className="site-nav">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.key}
          to={item.path}
          onNavigate={onNavigate}
          className={`nav-link${item.isActive(currentPath) ? ' active' : ''}`}
          title={`Shortcut: [${item.key}]`}
        >
          <span className="nav-link__key">[{item.key}]</span>
          {item.label}
        </Link>
      ))}

      <a
        href={RESUME_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="nav-link nav-link--resume"
        title="Shortcut: [r]"
      >
        <span className="nav-link__key">[r]</span>
        resume
      </a>

      {/* Right-aligned utility controls */}
      <div className="nav-utilities">
        <ThemeToggle />
        <CursorMenu />

        <button
          type="button"
          onClick={toggleSound}
          className={`sound-toggle-btn ${soundEnabled ? 'sound-on' : ''}`}
          title={soundEnabled ? 'Mute lofi music [m]' : 'Play lofi music [m]'}
          aria-label={soundEnabled ? 'Mute lofi music' : 'Play lofi music'}
          style={{ gap: '5px' }}
        >
          {soundEnabled ? (
            <span className="visualizer" aria-hidden="true">
              <span className="visualizer-bar" />
              <span className="visualizer-bar" />
              <span className="visualizer-bar" />
            </span>
          ) : (
            <span className="sound-off-dot" />
          )}
          <span className="utility-label">{soundEnabled ? 'lofi on' : 'lofi off'}</span>
        </button>
      </div>
    </nav>
  );
}
