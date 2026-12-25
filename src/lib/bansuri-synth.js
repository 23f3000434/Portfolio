// A bansuri voice made with the Web Audio API: no samples.
//
// One monophonic voice (a flute plays one note at a time): a soft sine tone with a few quiet
// overtones, breath noise tuned around the pitch, a little "chiff" of air at the start of each
// note, a scoop up into the pitch, vibrato that blooms on held notes, and a room reverb.

// Just-intonation ratios from Sa. Shift gives the komal (flat) or tivra (sharp) form.
export const SWARAS = [
  { label: 'Sa', ratio: 1 },
  { label: 'Re', ratio: 9 / 8, alt: { label: 're', ratio: 16 / 15 } },
  { label: 'Ga', ratio: 5 / 4, alt: { label: 'ga', ratio: 6 / 5 } },
  { label: 'Ma', ratio: 4 / 3, alt: { label: 'Ma′', ratio: 45 / 32 } },
  { label: 'Pa', ratio: 3 / 2 },
  { label: 'Dha', ratio: 5 / 3, alt: { label: 'dha', ratio: 8 / 5 } },
  { label: 'Ni', ratio: 15 / 8, alt: { label: 'ni', ratio: 9 / 5 } },
  { label: 'Sa', ratio: 2 },
];

export const SA_HZ = 293.66; // D4, a medium bansuri

export function noteFreq(index, octave, alt = false) {
  const s = SWARAS[index];
  const ratio = alt && s.alt ? s.alt.ratio : s.ratio;
  return SA_HZ * ratio * 2 ** octave;
}

export function noteLabel(index, alt = false) {
  const s = SWARAS[index];
  return alt && s.alt ? s.alt.label : s.label;
}

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function impulse(ctx, seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay;
  }
  return buf;
}

export function createBansuri() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();

  const out = ctx.createGain();
  out.gain.value = 0.7;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3;
  out.connect(comp).connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, 2.6, 3);
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  reverb.connect(wet).connect(out);

  const amp = ctx.createGain();
  amp.gain.value = 0;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3200;
  tone.Q.value = 0.4;
  amp.connect(tone);
  tone.connect(out);
  tone.connect(reverb);

  // the tone: fundamental plus quiet overtones
  const partials = [
    [1, 1],
    [2, 0.14],
    [3, 0.045],
    [4, 0.012],
  ].map(([mult, level]) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const gain = ctx.createGain();
    gain.gain.value = level;
    osc.connect(gain).connect(amp);
    osc.start();
    return { osc, mult };
  });

  // vibrato, in cents, on every partial
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.2;
  const vibrato = ctx.createGain();
  vibrato.gain.value = 0;
  lfo.connect(vibrato);
  partials.forEach(({ osc }) => vibrato.connect(osc.detune));
  lfo.start();

  // breath: noise through a band around the pitch, plus a high hiss
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx, 2);
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 3;
  const breath = ctx.createGain();
  breath.gain.value = 0;
  noise.connect(band).connect(breath).connect(tone);
  const high = ctx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 3000;
  const hiss = ctx.createGain();
  hiss.gain.value = 0;
  noise.connect(high).connect(hiss);
  hiss.connect(out);
  hiss.connect(reverb);
  noise.start();

  let sounding = false;

  const hold = (param, t) => {
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
  };

  return {
    resume() {
      if (ctx.state === 'suspended') ctx.resume();
    },

    /** Start `freq`, or glide to it if a note is already sounding. */
    noteOn(freq) {
      const t = ctx.currentTime;
      const legato = sounding;
      sounding = true;
      for (const { osc, mult } of partials) {
        hold(osc.frequency, t);
        if (legato) {
          osc.frequency.setTargetAtTime(freq * mult, t, 0.022);
        } else {
          osc.frequency.setValueAtTime(freq * mult * 2 ** (-45 / 1200), t); // scoop up into the note
          osc.frequency.exponentialRampToValueAtTime(freq * mult, t + 0.09);
        }
      }
      band.frequency.setTargetAtTime(freq * 2, t, 0.02);
      tone.frequency.setTargetAtTime(Math.min(6000, freq * 7), t, 0.02);

      const level = 0.3 * Math.min(1, 380 / freq) ** 0.35; // high notes a little softer
      hold(amp.gain, t);
      hold(breath.gain, t);
      hold(hiss.gain, t);
      hold(vibrato.gain, t);
      if (legato) {
        amp.gain.setTargetAtTime(level, t, 0.03);
        breath.gain.setTargetAtTime(0.05, t, 0.03);
      } else {
        amp.gain.linearRampToValueAtTime(level * 1.15, t + 0.06);
        amp.gain.setTargetAtTime(level, t + 0.06, 0.25);
        breath.gain.linearRampToValueAtTime(0.14, t + 0.02); // the chiff
        breath.gain.setTargetAtTime(0.045, t + 0.02, 0.08);
        hiss.gain.linearRampToValueAtTime(0.03, t + 0.015);
        hiss.gain.setTargetAtTime(0.007, t + 0.015, 0.09);
      }
      // vibrato blooms only if the note is held
      vibrato.gain.setValueAtTime(0, t);
      vibrato.gain.linearRampToValueAtTime(0, t + 0.32);
      vibrato.gain.linearRampToValueAtTime(15, t + 1.1);
    },

    noteOff() {
      const t = ctx.currentTime;
      sounding = false;
      for (const p of [amp.gain, breath.gain, hiss.gain, vibrato.gain]) hold(p, t);
      amp.gain.setTargetAtTime(0, t, 0.07);
      breath.gain.setTargetAtTime(0, t, 0.05);
      hiss.gain.setTargetAtTime(0, t, 0.05);
      vibrato.gain.setTargetAtTime(0, t, 0.1);
    },

    close() {
      this.noteOff();
      setTimeout(() => ctx.close().catch(() => {}), 400);
    },
  };
}

// "let it play": an original phrase in raag Bhupali (Sa Re Ga Pa Dha), as
// [swara index | null for a rest, octave, beats].
export const BHUPALI = [
  [2, 0, 1], [1, 0, 0.5], [0, 0, 0.5], [1, 0, 1], [2, 0, 2],
  [4, 0, 1], [2, 0, 1], [5, 0, 1], [4, 0, 1], [2, 0, 1.5], [1, 0, 0.5], [0, 0, 2], [null, 0, 1],
  [0, 0, 0.5], [1, 0, 0.5], [2, 0, 1], [4, 0, 1], [5, 0, 1], [0, 1, 2],
  [1, 1, 1], [0, 1, 0.5], [5, 0, 0.5], [4, 0, 1], [2, 0, 1], [4, 0, 2], [null, 0, 1],
  [5, 0, 1], [0, 1, 1], [1, 1, 1], [2, 1, 2], [1, 1, 0.5], [0, 1, 0.5], [5, 0, 1], [4, 0, 1],
  [2, 0, 1], [4, 0, 0.5], [5, 0, 0.5], [4, 0, 1], [2, 0, 1], [1, 0, 1], [0, 0, 3], [null, 0, 1],
  [5, -1, 1], [0, 0, 1], [1, 0, 1], [2, 0, 1.5], [1, 0, 0.5], [2, 0, 1], [4, 0, 1], [2, 0, 1],
  [1, 0, 1], [0, 0, 1], [5, -1, 1], [0, 0, 4], [null, 0, 2],
];
export const BHUPALI_BPM = 84;
