import { useEffect } from 'react';
import { emitBansuri } from '../bansuri';

// Hold any number key from 1 to 9 and the lofi plays, and the flute player under the tree lifts
// his flute and plays along; let go and it stops. The track resumes where it left off, so each
// hold carries the song on. Each key gives him a different fingering, so his fingers move as you
// change keys. The scene listens on the bansuri bus, as the animals did for the old flute.

const VOLUME = 0.35;
const FADE_IN = 0.15; // seconds
const FADE_OUT = 0.25;

const digitOf = (e) => {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  return m ? Number(m[1]) : 0;
};

const isTyping = (t) =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t?.isContentEditable;

export default function LofiKeys() {
  useEffect(() => {
    const audio = document.getElementById('bg-lofi-audio');
    if (!audio) return undefined;

    const held = []; // digits held down, latest last
    let fade = 0;

    const fadeTo = (target, seconds, then) => {
      cancelAnimationFrame(fade);
      const from = audio.volume;
      const start = performance.now();
      const step = (now) => {
        // a frame's timestamp can be a little earlier than performance.now() at the start
        const t = Math.max(0, Math.min(1, (now - start) / 1000 / seconds));
        audio.volume = Math.max(0, Math.min(1, from + (target - from) * t));
        if (t < 1) fade = requestAnimationFrame(step);
        else then?.();
      };
      fade = requestAnimationFrame(step);
    };

    const sound = (digit) => emitBansuri('noteon', { index: (digit - 1) % 7, octave: digit > 7 ? 1 : 0, label: String(digit) });

    const press = (digit) => {
      if (held.includes(digit)) return;
      const first = held.length === 0;
      held.push(digit);
      if (first) {
        emitBansuri('pickup');
        if (audio.paused) audio.volume = 0;
        audio.play().catch(() => {});
        fadeTo(VOLUME, FADE_IN);
      }
      sound(digit);
    };

    const release = (digit, now = false) => {
      const i = held.indexOf(digit);
      if (i < 0) return;
      held.splice(i, 1);
      if (held.length) {
        sound(held[held.length - 1]); // back to the key still held
        return;
      }
      emitBansuri('noteoff');
      emitBansuri('putdown');
      if (now) {
        cancelAnimationFrame(fade);
        audio.pause();
        return;
      }
      fadeTo(0, FADE_OUT, () => {
        if (!held.length) audio.pause();
      });
    };

    // blur, hidden tab, unmount: stop at once (animation frames don't run in a background tab)
    const releaseAll = () => [...held].forEach((d) => release(d, true));

    const onDown = (e) => {
      const digit = digitOf(e);
      if (!digit || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      e.preventDefault();
      if (!e.repeat) press(digit);
    };
    const onUp = (e) => {
      const digit = digitOf(e);
      if (digit) release(digit);
    };
    // a key let go while the window was in the background never sends keyup
    const onHidden = () => {
      if (document.hidden) releaseAll();
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onHidden);
      releaseAll();
      cancelAnimationFrame(fade);
    };
  }, []);

  return null;
}
