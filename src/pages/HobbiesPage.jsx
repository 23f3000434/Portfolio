import React from 'react';
import TopographyCanvas from '../components/TopographyCanvas';
import FluteRecital from '../components/FluteRecital';
import BookShelf from '../components/BookShelf';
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
          or hold any number key from 1 to 9 and he plays under the tree. keep holding, and see who comes to listen.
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
        <SectionHeader icon="🕸️" title="books & literary perspectives" caption="pull one off the shelf" />
        <BookShelf books={books} />
      </section>

      <Footer />
    </main>
  );
}
