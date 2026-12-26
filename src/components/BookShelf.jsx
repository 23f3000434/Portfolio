import React, { useState } from 'react';

// The reading list as an old library bookcase: dark wood, dusty leather spines with gilt
// bands, cobwebs in the corners, a candle, and a spider letting itself down on a thread.
// The real books sit among unlabelled old tomes; pull one out (click, or Enter on it) and its
// catalogue card shows below the case with the cover, a rubber stamp and the note on it.

const SPINES = {
  'crime-and-punishment': { short: 'Crime & Punishment', color: '#5e1d1b', w: 46, h: 88 },
  meditations: { short: 'Meditations', color: '#2f3d2b', w: 38, h: 78 },
  'courage-to-be-disliked': { short: 'The Courage to Be Disliked', color: '#1f2d47', w: 42, h: 84 },
  'sherlock-holmes': { short: 'Sherlock Holmes', color: '#6b4a1d', w: 50, h: 93 },
  'revolution-2020': { short: 'Revolution 2020', color: '#7b2f22', w: 40, h: 80 },
};
const FALLBACK_COLORS = ['#3d2a3f', '#284041', '#5a4430'];

// unlabelled old books around the real ones: [width px, height %, colour, worn]
const TOP_SHELF = [
  [30, 84, '#3b2a20', true], [24, 76, '#2b3340', false], [34, 90, '#4a3020', true], [22, 70, '#3a2c3f', false],
  [28, 86, '#2d3a2e', true], [36, 94, '#55412c', false], [20, 72, '#4a2a20', true], [30, 80, '#323b2c', false],
];
const MAIN_FILLERS = { 1: [26, 74, '#3d3324', true], 3: [22, 82, '#2b2f3c', true], 5: [30, 70, '#4b3424', false] };
// more old books filling the rest of the row (hidden on phones)
const MAIN_END = [
  [28, 80, '#3a2a22', true], [34, 90, '#2c3542', false], [24, 72, '#4b3a26', true], [30, 86, '#3b2f3a', false],
  [26, 76, '#2f3a30', true], [36, 94, '#54402a', false], [22, 70, '#43261f', true],
];

function Cobweb({ className }) {
  // a corner web: threads fanning out from the corner, sagging rings strung between them
  const R = 100;
  const angles = [0, 14, 29, 45, 61, 76, 90].map((a) => (a * Math.PI) / 180);
  const rings = [0.22, 0.4, 0.58, 0.76, 0.94];
  const pt = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  let d = '';
  angles.forEach((a) => {
    const [x, y] = pt(R, a);
    d += `M0 0L${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  rings.forEach((f, ri) => {
    for (let i = 0; i < angles.length - 1; i++) {
      if ((ri * 3 + i) % 7 === 5) continue; // a few broken strands
      const [x1, y1] = pt(R * f, angles[i]);
      const [x2, y2] = pt(R * f, angles[i + 1]);
      const cx = ((x1 + x2) / 2) * 0.84;
      const cy = ((y1 + y2) / 2) * 0.84;
      d += `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
  });
  return (
    <svg className={`cobweb ${className}`} viewBox="0 0 100 100" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function Spider() {
  return (
    <div className="spider" aria-hidden="true">
      <span className="spider__thread" />
      <svg className="spider__body" viewBox="0 0 40 30">
        <g className="spider__legs">
          <path d="M15 14 Q8 6 3 9 M15 16 Q6 13 1 17 M15 18 Q7 20 3 26 M16 19 Q11 25 9 29" />
          <path d="M25 14 Q32 6 37 9 M25 16 Q34 13 39 17 M25 18 Q33 20 37 26 M24 19 Q29 25 31 29" />
        </g>
        <ellipse cx="20" cy="18" rx="6" ry="7" />
        <circle cx="20" cy="10" r="3.6" />
        <circle cx="18.6" cy="9.4" r="0.8" className="spider__eye" />
        <circle cx="21.4" cy="9.4" r="0.8" className="spider__eye" />
      </svg>
    </div>
  );
}

function Filler({ spec, lean, extra }) {
  const [w, h, color, worn] = spec;
  return (
    <span
      className={`spine spine--filler${worn ? ' is-worn' : ''}${lean ? ' is-leaning' : ''}${extra ? ' spine--extra' : ''}`}
      style={{ '--w': `${w}px`, '--h': `${h}%`, '--spine': color }}
      aria-hidden="true"
    />
  );
}

function CatalogueCard({ book, number }) {
  const reading = book.status?.includes('still');
  return (
    <article className="catalogue-card" data-butterfly-perch={`book-${book.id}`} aria-live="polite">
      <img className="catalogue-card__cover" src={book.coverImage} alt={`Cover of ${book.title}`} loading="lazy" />
      <div className="catalogue-card__body">
        <p className="catalogue-card__no">
          No. {String(number).padStart(3, '0')} · {book.year}
        </p>
        <h3 className="catalogue-card__title">{book.title}</h3>
        <p className="catalogue-card__author">{book.author}</p>
        <p className="catalogue-card__thought">{book.thought}</p>
      </div>
      {book.status && <span className={`catalogue-card__stamp${reading ? ' is-reading' : ''}`}>{book.status.replace(/\.+$/, '')}</span>}
    </article>
  );
}

export default function BookShelf({ books }) {
  const [openId, setOpenId] = useState(books[0]?.id);
  const open = books.find((b) => b.id === openId) || books[0];

  const main = [];
  books.forEach((book, i) => {
    if (MAIN_FILLERS[i]) main.push(<Filler key={`f${i}`} spec={MAIN_FILLERS[i]} lean={i === 3} />);
    const s = SPINES[book.id] || { short: book.title, color: FALLBACK_COLORS[i % FALLBACK_COLORS.length], w: 40, h: 82 };
    const isOpen = book.id === open?.id;
    main.push(
      <button
        key={book.id}
        type="button"
        className={`spine spine--book${isOpen ? ' is-out' : ''}`}
        style={{ '--w': `${s.w}px`, '--h': `${s.h}%`, '--spine': s.color }}
        onClick={() => setOpenId(book.id)}
        aria-pressed={isOpen}
        title={`${book.title} — ${book.author}`}
      >
        {book.status?.includes('still') && <span className="spine__ribbon" aria-hidden="true" />}
        <span className="spine__title">{s.short}</span>
      </button>
    );
  });
  if (MAIN_FILLERS[books.length]) main.push(<Filler key="f-end" spec={MAIN_FILLERS[books.length]} />);
  MAIN_END.forEach((spec, i) => main.push(<Filler key={`e${i}`} spec={spec} lean={i === MAIN_END.length - 1} extra />));

  return (
    <div className="library">
      <div className="bookcase" data-butterfly-perch="bookcase">
        <div className="bookcase__glow" aria-hidden="true" />
        <Cobweb className="cobweb--tl" />
        <Cobweb className="cobweb--tr" />
        <Spider />

        <div className="shelf shelf--top" aria-hidden="true">
          {TOP_SHELF.map((spec, i) => (
            <Filler key={i} spec={spec} lean={i === 7} />
          ))}
          <span className="book-stack">
            <span className="candle">
              <span className="candle__flame" />
            </span>
            <span className="book-stack__book" style={{ '--spine': '#4a2f22', width: 86 }} />
            <span className="book-stack__book" style={{ '--spine': '#2d3a33', width: 78 }} />
            <span className="book-stack__book" style={{ '--spine': '#5a4a2e', width: 92 }} />
          </span>
        </div>

        <div className="shelf shelf--main" role="group" aria-label="Books I've read and am reading">
          {main}
          <Cobweb className="cobweb--br" />
        </div>

        {[12, 34, 58, 71, 86].map((left, i) => (
          <span key={i} className="dust-mote" style={{ left: `${left}%`, animationDelay: `${-i * 2.3}s` }} aria-hidden="true" />
        ))}
      </div>

      {open && <CatalogueCard key={open.id} book={open} number={books.indexOf(open) + 1} />}
    </div>
  );
}
