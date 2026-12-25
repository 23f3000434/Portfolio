import React, { useCallback, useEffect, useRef, useState } from 'react';
import { emitBansuri } from '../bansuri';
import { BHUPALI, BHUPALI_BPM, SWARAS, createBansuri, noteFreq, noteLabel } from '../lib/bansuri-synth';

// A playable bansuri along the bottom of the Hobbies page.
// - Pick it up (click a hole, or "let it play"), then play with the keyboard:
//   A S D F G H J K = Sa Re Ga Ma Pa Dha Ni Sa, Q–I an octave up, Z–M an octave down,
//   Shift for the komal / tivra notes. Esc puts it down.
// - Or press and slide across the holes with a mouse or finger.
// - While it's in your hands the lofi pauses and the site's letter shortcuts step aside.

const ROWS = [
  { octave: 0, codes: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'] },
  { octave: 1, codes: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'] },
  { octave: -1, codes: ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'] },
];
const KEYMAP = {};
ROWS.forEach(({ octave, codes }) => codes.forEach((code, index) => (KEYMAP[code] = { index, octave })));
const KEY_LETTER = ROWS[0].codes.map((c) => c.slice(3));
const OCTAVES = [
  { value: -1, label: 'low' },
  { value: 0, label: 'mid' },
  { value: 1, label: 'high' },
];

export default function BansuriDock() {
  const [held, setHeld] = useState(false);
  const [active, setActive] = useState(null);
  const [octave, setOctave] = useState(0);
  const [auto, setAuto] = useState(false);
  const [pops, setPops] = useState([]);

  const heldRef = useRef(false);
  const synth = useRef(null);
  const stack = useRef([]); // notes being held down, newest last; the newest one sounds
  const lofi = useRef({ wasPlaying: false, guard: null });
  const autoTimer = useRef(null);
  const holesRef = useRef([]);
  const pointerDown = useRef(false);
  const octaveRef = useRef(0);
  octaveRef.current = octave;
  const popId = useRef(0);

  const sound = useCallback((n) => {
    const freq = noteFreq(n.index, n.octave, n.alt);
    synth.current?.noteOn(freq);
    const label = noteLabel(n.index, n.alt);
    const note = { index: n.index, octave: n.octave, label, freq };
    setActive(note);
    emitBansuri('noteon', note);
    const id = ++popId.current;
    setPops((p) => [...p.slice(-5), { id, index: n.index, label, octave: n.octave }]);
  }, []);

  const press = useCallback(
    (n) => {
      stack.current = stack.current.filter((s) => s.code !== n.code);
      stack.current.push(n);
      sound(n);
    },
    [sound],
  );

  const release = useCallback(
    (code) => {
      const top = stack.current[stack.current.length - 1];
      stack.current = stack.current.filter((s) => s.code !== code);
      if (!top || top.code !== code) return;
      const next = stack.current[stack.current.length - 1];
      if (next) {
        sound(next);
      } else {
        synth.current?.noteOff();
        setActive(null);
        emitBansuri('noteoff');
      }
    },
    [sound],
  );

  const stopAuto = useCallback(() => {
    clearTimeout(autoTimer.current);
    autoTimer.current = null;
    setAuto(false);
    release('auto');
  }, [release]);

  const pickUp = useCallback(() => {
    if (heldRef.current) {
      synth.current?.resume();
      return;
    }
    heldRef.current = true;
    setHeld(true);
    if (!synth.current) synth.current = createBansuri();
    synth.current?.resume();
    const audio = document.getElementById('bg-lofi-audio');
    if (audio) {
      lofi.current.wasPlaying = !audio.paused;
      audio.pause();
      // keep it quiet while the flute plays, even if something tries to start it
      lofi.current.guard = () => audio.pause();
      audio.addEventListener('play', lofi.current.guard);
    }
    document.documentElement.classList.add('bansuri-held');
    emitBansuri('pickup');
  }, []);

  const putDown = useCallback(() => {
    if (!heldRef.current) return;
    clearTimeout(autoTimer.current);
    autoTimer.current = null;
    setAuto(false);
    stack.current = [];
    synth.current?.noteOff();
    setActive(null);
    emitBansuri('noteoff');
    heldRef.current = false;
    setHeld(false);
    const audio = document.getElementById('bg-lofi-audio');
    if (audio && lofi.current.guard) {
      audio.removeEventListener('play', lofi.current.guard);
      lofi.current.guard = null;
      if (lofi.current.wasPlaying) audio.play().catch(() => {});
    }
    document.documentElement.classList.remove('bansuri-held');
    emitBansuri('putdown');
  }, []);

  const startAuto = useCallback(() => {
    pickUp();
    setAuto(true);
    const beat = 60000 / BHUPALI_BPM;
    let i = 0;
    const step = () => {
      const [index, oct, beats] = BHUPALI[i % BHUPALI.length];
      const [nextIndex, nextOct] = BHUPALI[(i + 1) % BHUPALI.length];
      i++;
      const dur = beats * beat;
      if (index === null) {
        release('auto');
      } else {
        press({ code: 'auto', index, octave: oct, alt: false });
        // re-tongue long notes and repeated notes; slur the quick ones
        if (beats >= 1.5 || (nextIndex === index && nextOct === oct)) {
          setTimeout(() => autoTimer.current && release('auto'), dur - 60);
        }
      }
      autoTimer.current = setTimeout(step, dur);
    };
    step();
  }, [pickUp, press, release]);

  // keyboard: capture phase, so the navbar's letter shortcuts don't also fire while playing
  useEffect(() => {
    const typing = (e) => e.target.closest?.('input, textarea, select, [contenteditable="true"]');
    const onDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      if (e.code === 'Escape' && heldRef.current) {
        putDown();
        e.stopPropagation();
        return;
      }
      const m = KEYMAP[e.code];
      if (!m || !heldRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (autoTimer.current) stopAuto();
      synth.current?.resume();
      press({ code: e.code, index: m.index, octave: m.octave, alt: e.shiftKey });
    };
    const onUp = (e) => {
      const m = KEYMAP[e.code];
      if (!m || !heldRef.current) return;
      e.stopPropagation();
      release(e.code);
    };
    const onBlur = () => {
      if (!heldRef.current) return;
      stack.current = stack.current.filter((s) => s.code === 'auto');
      if (!stack.current.length) {
        synth.current?.noteOff();
        setActive(null);
        emitBansuri('noteoff');
      }
    };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [press, release, putDown, stopAuto]);

  // leaving the page puts the flute down
  useEffect(
    () => () => {
      putDown();
      synth.current?.close();
      synth.current = null;
    },
    [putDown],
  );

  // mouse / touch: press a hole, slide across the others
  const holeAt = (clientX) => {
    let best = 0;
    let bestD = Infinity;
    holesRef.current.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const d = Math.abs(clientX - (r.left + r.width / 2));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  const pointerNote = (e) => {
    const index = holeAt(e.clientX);
    const oct = octaveRef.current;
    return { code: 'pointer', index, octave: index === 7 && oct === 1 ? 1 : oct, alt: false };
  };
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    pickUp();
    if (autoTimer.current) stopAuto();
    pointerDown.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    press(pointerNote(e));
  };
  const onPointerMove = (e) => {
    if (!pointerDown.current) return;
    const n = pointerNote(e);
    const cur = stack.current.find((s) => s.code === 'pointer');
    if (cur && cur.index === n.index) return;
    press(n);
  };
  const onPointerUp = () => {
    if (!pointerDown.current) return;
    pointerDown.current = false;
    release('pointer');
  };

  const status = !held
    ? 'click a hole to pick it up'
    : auto
      ? 'playing raag bhupali · press any note to take over'
      : active
        ? `${active.label}${active.octave > 0 ? ' (high)' : active.octave < 0 ? ' (low)' : ''}`
        : 'in your hands · play with the keyboard';

  return (
    <div className={`bansuri-dock${held ? ' is-held' : ''}`} role="group" aria-label="Playable bansuri">
      <div className="bansuri-dock__head">
        <span className="bansuri-dock__title">bansuri</span>
        <span className="bansuri-dock__status" aria-live="polite">
          {status}
        </span>
      </div>

      <div
        className="bansuri-flute"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-label="Flute holes: press and slide to play"
      >
        <span className="bansuri-flute__blow" aria-hidden="true" />
        {SWARAS.map((s, i) => {
          const on = active && active.index === i;
          return (
            <span
              key={i}
              ref={(el) => (holesRef.current[i] = el)}
              className={`bansuri-hole${on ? ' is-on' : ''}${on && active.octave > 0 ? ' is-high' : ''}${on && active.octave < 0 ? ' is-low' : ''}`}
            >
              <kbd className="bansuri-hole__key">{KEY_LETTER[i]}</kbd>
              <span className="bansuri-hole__pit" />
              <span className="bansuri-hole__name">{i === 7 ? 'Sa′' : s.label}</span>
              {pops
                .filter((p) => p.index === i)
                .map((p) => (
                  <span
                    key={p.id}
                    className="bansuri-pop"
                    onAnimationEnd={() => setPops((all) => all.filter((q) => q.id !== p.id))}
                  >
                    {p.label}
                  </span>
                ))}
            </span>
          );
        })}
      </div>

      <div className="bansuri-dock__controls">
        <div className="bansuri-octave" role="radiogroup" aria-label="Octave for mouse and touch">
          {OCTAVES.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={octave === o.value}
              className={octave === o.value ? 'is-active' : ''}
              onClick={() => setOctave(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <button type="button" className="bansuri-btn" onClick={auto ? stopAuto : startAuto}>
          {auto ? '■ stop' : '▶ let it play'}
        </button>
        {held && (
          <button type="button" className="bansuri-btn" onClick={putDown} title="Put the flute down [Esc]">
            put down
          </button>
        )}
      </div>

      <p className="bansuri-dock__legend">
        <kbd>A</kbd>–<kbd>K</kbd> middle · <kbd>Q</kbd>–<kbd>I</kbd> high · <kbd>Z</kbd>–<kbd>M</kbd> low · hold <kbd>Shift</kbd> for komal / tivra · <kbd>Esc</kbd> put down
      </p>
    </div>
  );
}
