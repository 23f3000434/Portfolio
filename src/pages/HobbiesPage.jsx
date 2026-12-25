import React from 'react';
import TopographyCanvas from '../components/TopographyCanvas';
import FluteRecital from '../components/FluteRecital';
import BansuriDock from '../components/BansuriDock';
import Footer from '../components/Footer';
import { SectionHeader } from '../components/ui';
import { siteData } from '../data/siteData';

function SketchCard({ sketch }) {
  return (
    <div data-butterfly-perch={`sketch-${sketch.id}`} className="card" style={{ borderRadius: '0.75rem' }}>
      <div style={{ width: '100%', aspectRatio: '4/5', backgroundColor: 'var(--surface-2)', overflow: 'hidden' }}>
        <img
          src={sketch.src}
          alt={sketch.title}
          loading="lazy"
          className="card__zoom-img"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
      <div style={{ padding: '0.625rem 0.75rem' }}>
        <h3 style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--ink)' }}>{sketch.title}</h3>
        <p style={{ fontSize: '0.72rem', color: 'var(--ink-6)', marginTop: '2px' }}>{sketch.medium}</p>
      </div>
    </div>
  );
}

function BookCard({ book }) {
  const inProgress = book.status?.includes('still');

  return (
    <article
      data-butterfly-perch={`book-${book.id}`}
      className="card"
      style={{ display: 'flex', gap: '1.25rem', padding: '1.1rem', borderRadius: '0.75rem' }}
    >
      {/* Cover */}
      <div
        style={{
          width: '82px',
          minWidth: '82px',
          height: '122px',
          borderRadius: '0.375rem',
          overflow: 'hidden',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.08)',
          border: '1px solid rgba(0, 0, 0, 0.08)',
          backgroundColor: 'var(--surface-2)',
          flexShrink: 0,
        }}
      >
        <img
          src={book.coverImage}
          alt={book.title}
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>

      {/* Details & thoughts */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--ink)' }}>{book.title}</h3>
            {book.status && (
              <span className={`tag ${inProgress ? 'tag--warm' : 'tag--neutral'}`}>
                {inProgress && '📖 '}
                {book.status}
              </span>
            )}
          </div>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--ink-6)' }}>
            {book.author} · {book.year}
          </span>
        </div>

        <p style={{ fontSize: '0.8125rem', color: 'var(--ink-5)', lineHeight: 1.6 }}>{book.thought}</p>
      </div>
    </article>
  );
}

export default function HobbiesPage() {
  const { books, sketches } = siteData.hobbies;

  return (
    <main style={{ maxWidth: '42rem', marginTop: '1rem', position: 'relative', zIndex: 10 }}>
      <TopographyCanvas />

      <header style={{ marginBottom: '2.5rem' }}>
        <h1 data-butterfly-perch="hobbies-title" className="page-title" style={{ marginBottom: '0.5rem' }}>
          hobbies & reading
        </h1>
        <p className="page-intro">
          when i'm not shipping code or swimming laps, i play the bansuri (flute), sketch portraits, and read books that challenge mental models.
        </p>
      </header>

      <section style={{ marginBottom: '3rem' }}>
        <SectionHeader icon="🪈" title="Bansuri Flute Recital" caption="hover to play" />
        <FluteRecital />
        <p className="bansuri-hint">
          or play one yourself: the bansuri is at the bottom of the page. keep playing and see who comes to listen under the tree.
        </p>
      </section>

      <section style={{ marginBottom: '3rem' }}>
        <SectionHeader icon="✏️" title="Pencil Sketching & Studies" caption="graphite & paper" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
          {sketches.map((sketch) => (
            <SketchCard key={sketch.id} sketch={sketch} />
          ))}
        </div>
      </section>

      <section style={{ marginBottom: '3.5rem' }}>
        <SectionHeader title="books & literary perspectives" caption="honest thoughts" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      </section>

      <Footer />
      <div className="bansuri-spacer" aria-hidden="true" />
      <BansuriDock />
    </main>
  );
}
