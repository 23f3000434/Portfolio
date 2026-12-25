// Turns a year of GitHub contributions into a contour map.
//
// The year runs along a winding trail across the screen, left (a year ago) to right (this week).
// Every day with contributions raises a soft hill on the trail, sqrt(count) high, so a busy
// stretch of days merges into a ridge. Heights are absolute and every contour line is the same
// height step, so more commits really means more rings around a peak. A faint, fixed noise
// keeps the quiet parts of the map from being blank.

export const LEVEL_STEP = 0.5; // height units between contour lines
const MAX_LEVELS = 40;
const NOISE_HEIGHT = 1.1;
// Height of a long run of days at 1 contribution each, in contour lines. Days sit a few px apart
// on the trail and their hills overlap, so each hill is scaled by that overlap; this keeps a
// peak's height about the commits, not the window size.
const RIDGE_SCALE = 9;

/**
 * Point on the year's trail at t in [0, 1], in px.
 * Wide screens: a squared-off U up the left margin, across the top and down the right margin,
 * so the peaks sit in the open space around the content column instead of behind the cards.
 * Narrow screens (no margins to speak of): a wave across the screen.
 */
export function trailPoint(t, w, h) {
  if (w >= 1100) {
    const c = Math.cos(Math.PI * t);
    const s = Math.sin(Math.PI * t);
    const squash = (v) => Math.sign(v) * Math.abs(v) ** 0.5; // superellipse, n = 4
    return {
      x: w / 2 - w * 0.41 * squash(c),
      y: h * 0.13 + h * 0.8 * (1 - squash(s)),
    };
  }
  return {
    x: w * (0.05 + 0.9 * t),
    y: h * (0.5 + 0.3 * Math.sin(t * Math.PI * 2.1 + 0.5) + 0.07 * Math.sin(t * Math.PI * 5.3 + 1.3)),
  };
}

// Smooth, fixed "noise" from a few crossed sine waves; the same every visit.
function baseNoise(x, y, w, h) {
  const u = x / w;
  const v = y / h;
  const n =
    Math.sin(u * 5.1 + v * 2.3 + 0.7) +
    0.7 * Math.sin(u * -3.7 + v * 6.2 + 2.1) +
    0.45 * Math.sin(u * 9.3 + v * -7.9 + 4.2);
  return ((n / 2.15 + 1) / 2) * NOISE_HEIGHT;
}

/**
 * Build the height field.
 * @param {{ weeks: { start: string, days: number[] }[] }} data
 * @returns {{ cols, rows, cell, values: Float32Array, peaks, maxHeight }}
 */
export function buildField(data, w, h, cell = 7) {
  const cols = Math.ceil(w / cell) + 1;
  const rows = Math.ceil(h / cell) + 1;
  const values = new Float32Array(cols * rows);

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) values[j * cols + i] = baseNoise(i * cell, j * cell, w, h);
  }

  const weeks = data.weeks;
  const totalDays = weeks.length * 7;
  const sigma = Math.max(22, Math.min(w, h) * 0.05);
  const reach = sigma * 3;
  const twoSigma2 = 2 * sigma * sigma;
  let trailLength = 0;
  for (let k = 1, prev = trailPoint(0, w, h); k <= 200; k++) {
    const p = trailPoint(k / 200, w, h);
    trailLength += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  const overlap = (sigma * Math.sqrt(2 * Math.PI)) / (trailLength / totalDays);
  const hillScale = RIDGE_SCALE / overlap;
  const peaks = [];

  weeks.forEach((week, wi) => {
    let busiest = { count: -1, x: 0, y: 0 };
    week.days.forEach((count, d) => {
      const p = trailPoint((wi * 7 + d + 0.5) / totalDays, w, h);
      if (count > busiest.count) busiest = { count, ...p };
      if (!count) return;
      const amp = Math.sqrt(count) * hillScale;
      const i0 = Math.max(0, Math.floor((p.x - reach) / cell));
      const i1 = Math.min(cols - 1, Math.ceil((p.x + reach) / cell));
      const j0 = Math.max(0, Math.floor((p.y - reach) / cell));
      const j1 = Math.min(rows - 1, Math.ceil((p.y + reach) / cell));
      for (let j = j0; j <= j1; j++) {
        const dy = j * cell - p.y;
        for (let i = i0; i <= i1; i++) {
          const dx = i * cell - p.x;
          values[j * cols + i] += amp * Math.exp(-(dx * dx + dy * dy) / twoSigma2);
        }
      }
    });
    const total = week.days.reduce((a, b) => a + b, 0);
    peaks.push({ week: wi, start: week.start, total, x: busiest.x, y: busiest.y });
  });

  let maxHeight = 0;
  for (const v of values) if (v > maxHeight) maxHeight = v;
  return { cols, rows, cell, values, peaks, maxHeight };
}

export function levelsFor(field) {
  const count = Math.min(MAX_LEVELS, Math.floor(field.maxHeight / LEVEL_STEP));
  return Array.from({ length: count }, (_, k) => (k + 1) * LEVEL_STEP);
}

/**
 * Marching squares: line segments where the field crosses `level`.
 * Returns a flat [x1, y1, x2, y2, ...] array in px.
 */
export function contourSegments(field, level) {
  const { cols, rows, cell, values } = field;
  const out = [];
  const lerp = (a, b) => (level - a) / (b - a);

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const tl = values[j * cols + i];
      const tr = values[j * cols + i + 1];
      const br = values[(j + 1) * cols + i + 1];
      const bl = values[(j + 1) * cols + i];
      const idx = (tl > level ? 8 : 0) | (tr > level ? 4 : 0) | (br > level ? 2 : 0) | (bl > level ? 1 : 0);
      if (idx === 0 || idx === 15) continue;

      const x = i * cell;
      const y = j * cell;
      // crossing points on each edge of the cell
      const top = () => [x + cell * lerp(tl, tr), y];
      const right = () => [x + cell, y + cell * lerp(tr, br)];
      const bottom = () => [x + cell * lerp(bl, br), y + cell];
      const left = () => [x, y + cell * lerp(tl, bl)];
      const seg = (a, b) => out.push(a[0], a[1], b[0], b[1]);

      switch (idx) {
        case 1: case 14: seg(left(), bottom()); break;
        case 2: case 13: seg(bottom(), right()); break;
        case 3: case 12: seg(left(), right()); break;
        case 4: case 11: seg(top(), right()); break;
        case 6: case 9: seg(top(), bottom()); break;
        case 7: case 8: seg(left(), top()); break;
        case 5: case 10: {
          // saddle: the cell's centre decides which way the lines bend
          const centreHigh = (tl + tr + br + bl) / 4 > level;
          if ((idx === 5) === centreHigh) {
            seg(left(), top());
            seg(bottom(), right());
          } else {
            seg(top(), right());
            seg(left(), bottom());
          }
          break;
        }
        default:
          break;
      }
    }
  }
  return out;
}
