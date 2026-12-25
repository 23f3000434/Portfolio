// A tiny event bus between the playable bansuri (on the Hobbies page) and the scene under the
// tree (on every page), so the flute player and the animals can react to the music.
//
// Events: 'pickup', 'putdown', 'noteon' ({ index, octave, label, freq }), 'noteoff'.

const subscribers = new Set();

export const bansuri = {
  held: false,
  note: null, // the note sounding now, or null
  lastNoteAt: 0, // performance.now() of the last note on or off
};

export function onBansuri(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function emitBansuri(type, detail) {
  if (type === 'pickup') bansuri.held = true;
  if (type === 'putdown') {
    bansuri.held = false;
    bansuri.note = null;
  }
  if (type === 'noteon') bansuri.note = detail;
  if (type === 'noteoff') bansuri.note = null;
  if (type === 'noteon' || type === 'noteoff') bansuri.lastNoteAt = performance.now();
  subscribers.forEach((fn) => fn(type, detail));
}
