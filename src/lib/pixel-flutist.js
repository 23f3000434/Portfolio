// The flute player as a pixel-art sprite, built from the owner's pixel avatar.
//
// public/images/flutist-sprite.png holds the parts that never move: the seated body (black tee,
// crossed legs, sneakers) and the head twice (eyes open, eyes closed). The arms, flute and
// fingers are drawn here pixel by pixel, so he can lift the flute smoothly from his lap to his
// lips and lift each finger off its hole for the note being played. A 1px outline goes round
// the whole figure at the end.
//
// Sprite coordinates: 112×76 pixels, body centre at x 60, ground at y 71.

export const SPRITE_W = 112;
export const SPRITE_H = 76;
export const BODY_X = 60;
export const GROUND_Y = 71;
const OY = 4; // design coordinates below are offset by this to leave room for the winter hat
const HEAD_X = 40;
const HEAD_W = 40;
const HEAD_H = 37;

const rgb = (r, g, b) => [r, g, b, 255];
const C = {
  out: rgb(30, 20, 16),
  sleeve: rgb(40, 40, 47),
  skin: rgb(236, 148, 96),
  skinRim: rgb(176, 92, 56),
  bamboo: rgb(226, 188, 118),
  bambooShade: rgb(174, 128, 70),
  binding: rgb(132, 40, 48),
  hole: rgb(66, 40, 20),
  hatRed: rgb(206, 52, 60),
  hatRedDark: rgb(170, 36, 46),
  hatWhite: rgb(246, 244, 240),
  hatWhiteShade: rgb(214, 210, 204),
};

const P = (x, y) => [x, y + OY];
const SHOULDER_R = P(46, 41); // his right shoulder (viewer's left)
const SHOULDER_L = P(74, 41);
// flute: A is the end by his mouth, B the far end
const IDLE = { A: P(82, 57), B: P(32, 59), elbowR: P(41, 50), elbowL: P(79, 50) };
const PLAY = { A: P(58, 32), B: P(12, 42), elbowR: P(35, 49), elbowL: P(67, 50) }; // angled down, as a bansuri is held
const BLOW_HOLE = 0.12;
const HOLES = [0.24, 0.32, 0.4, 0.56, 0.64, 0.72]; // nearest the mouth first
const LEFT_HAND = 0.32; // his left hand covers the top three holes
const RIGHT_HAND = 0.64;

// Santa hat for winter, sitting on top of the curls (brim at head rows 3–5)
const HAT = [
  '........................WWW...',
  '...................rrrrrWWW...',
  '..............RRRRRRRRrr......',
  '..........RRRRRRRRRRRRR.......',
  '......RRRRRRRRRRRRRRRRRR......',
  '....RRRRRRRRRRRRRRRRRRRRRR....',
  '..WWWWWWWWWWWWWWWWWWWWWWWWWW..',
  '.WWWWWWWWWWWWWWWWWWWWWWWWWWWW.',
  '..wwwwwwwwwwwwwwwwwwwwwwwwww..',
];

const lerp = (a, b, t) => a + (b - a) * t;
const lerpPt = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** Holes open for a note: 0 = all six closed (Sa) ... 6 = all open. */
export function fingerPattern(open) {
  return HOLES.map((_, i) => i >= 6 - open);
}

/** Where the flute is, in sprite pixels, for a lift of 0 (lap) .. 1 (lips). */
export function flutePose(lift) {
  const L = lift * lift * (3 - 2 * lift);
  return { L, A: lerpPt(IDLE.A, PLAY.A, L), B: lerpPt(IDLE.B, PLAY.B, L) };
}

export function createPixelFlutist(sheet) {
  const W = SPRITE_W;
  const H = SPRITE_H;
  const src = document.createElement('canvas');
  src.width = sheet.naturalWidth;
  src.height = sheet.naturalHeight;
  const sg = src.getContext('2d', { willReadFrequently: true });
  sg.drawImage(sheet, 0, 0);
  const body = sg.getImageData(0, 0, W, H).data;
  const heads = [sg.getImageData(W, 0, HEAD_W, HEAD_H).data, sg.getImageData(W + HEAD_W, 0, HEAD_W, HEAD_H).data];

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const cg = canvas.getContext('2d');
  const img = cg.createImageData(W, H);
  const d = img.data;
  let lastKey = '';

  const set = (x, y, c) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    d[i] = c[0];
    d[i + 1] = c[1];
    d[i + 2] = c[2];
    d[i + 3] = 255;
  };
  const disc = (cx, cy, r, c) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r * r) set(x, y, c);
      }
    }
  };
  const stroke = (p0, p1, r, c) => {
    const n = Math.max(1, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 2));
    for (let k = 0; k <= n; k++) disc(lerp(p0[0], p1[0], k / n), lerp(p0[1], p1[1], k / n), r, c);
  };
  const blit = (pixels, w, h, ox, oy) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (pixels[i + 3] > 127) set(ox + x, oy + y, [pixels[i], pixels[i + 1], pixels[i + 2]]);
      }
    }
  };

  // One arm: short black sleeve, then forearm and hand. Rim colours first, fills on top, so
  // the arm stays readable against the tee.
  const arm = (shoulder, elbow, hand) => {
    const cuff = lerpPt(shoulder, elbow, 0.6);
    stroke(shoulder, cuff, 3.2, C.out);
    stroke(cuff, elbow, 2.4, C.skinRim);
    stroke(elbow, hand, 2.3, C.skinRim);
    disc(hand[0], hand[1], 2.6, C.skinRim);
    stroke(shoulder, cuff, 2.2, C.sleeve);
    stroke(cuff, elbow, 1.4, C.skin);
    stroke(elbow, hand, 1.3, C.skin);
    disc(hand[0], hand[1], 1.7, C.skin);
  };

  /**
   * s: lift 0..1, open (holes open, 0..6), eyesClosed, headDx (-1..1 pixels), hat.
   * Returns the 112×76 canvas; it is only redrawn when something visible changed.
   */
  function render(s) {
    const { L, A, B } = flutePose(s.lift);
    const playing = L > 0.85;
    const pattern = playing ? fingerPattern(s.open) : HOLES.map(() => false);
    const key = `${Math.round(L * 24)}|${pattern.join('')}|${s.eyesClosed ? 1 : 0}|${s.headDx}|${s.hat ? 1 : 0}`;
    if (key === lastKey) return canvas;
    lastKey = key;

    d.set(body);
    blit(heads[s.eyesClosed ? 1 : 0], HEAD_W, HEAD_H, HEAD_X + s.headDx, OY);
    if (s.hat) {
      HAT.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === '.') continue;
          const c = { R: C.hatRed, r: C.hatRedDark, W: C.hatWhite, w: C.hatWhiteShade }[ch];
          set(HEAD_X + 5 + s.headDx + i, j + 1, c);
        }
      });
    }

    const at = (t) => lerpPt(A, B, t);
    const palm = (t) => {
      const p = at(t);
      return [p[0], p[1] + 2.2];
    };
    arm(SHOULDER_R, lerpPt(IDLE.elbowR, PLAY.elbowR, L), palm(RIGHT_HAND));
    arm(SHOULDER_L, lerpPt(IDLE.elbowL, PLAY.elbowL, L), palm(LEFT_HAND));

    // the flute: two pixels thick, maroon thread bindings at both ends
    const len = Math.ceil(Math.abs(A[0] - B[0]));
    for (let k = 0; k <= len; k++) {
      const t = k / len;
      const p = at(t);
      const binding = (t > 0.015 && t < 0.045) || (t > 0.93 && t < 0.965);
      set(p[0], p[1], binding ? C.binding : C.bamboo);
      set(p[0], p[1] + 1, binding ? C.binding : C.bambooShade);
    }
    const blow = at(BLOW_HOLE);
    set(blow[0], blow[1], C.hole);

    // fingers: pressed on a closed hole, lifted a pixel above an open one
    HOLES.forEach((t, i) => {
      const p = at(t);
      if (!playing) {
        set(p[0], p[1], C.hole);
        return;
      }
      if (pattern[i]) {
        set(p[0], p[1], C.hole);
        set(p[0], p[1] - 2, C.skin);
      } else {
        set(p[0], p[1] - 1, C.skin);
        set(p[0], p[1], C.skin);
      }
    });

    // 1px outline round the whole figure
    const opaque = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) opaque[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (opaque[y * W + x]) continue;
        const near =
          (x > 0 && opaque[y * W + x - 1]) || (x < W - 1 && opaque[y * W + x + 1]) || (y > 0 && opaque[(y - 1) * W + x]) || (y < H - 1 && opaque[(y + 1) * W + x]);
        if (near) set(x, y, C.out);
      }
    }
    cg.putImageData(img, 0, 0);
    return canvas;
  }

  return { render, canvas };
}
