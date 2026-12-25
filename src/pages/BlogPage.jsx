import React from 'react';
import Footer from '../components/Footer';
import { Link, SectionHeader } from '../components/ui';
import { siteData } from '../data/siteData';

const categoryTone = (category) => {
  if (category.includes('mental')) return 'violet';
  if (category.includes('craft')) return 'amber';
  return 'green';
};

export default function BlogPage({ onNavigate }) {
  return (
    <main style={{ maxWidth: '36rem', marginTop: '1rem', position: 'relative', zIndex: 10 }}>
      <h1 data-butterfly-perch="blog-title" className="page-title" style={{ marginBottom: '2rem' }}>
        blog & writings
      </h1>

      {/* Blog Posts List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
        {siteData.blogs.map((post) => (
          <Link
            key={post.slug}
            to={`/blog/${post.slug}`}
            onNavigate={onNavigate}
            data-butterfly-perch={`blog-${post.slug}`}
            className="blog-list-item"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.15rem' }}>
              <time dateTime={post.dateIso} style={{ fontSize: '0.75rem', color: 'var(--ink-6)' }}>
                {post.date}
              </time>
              {post.category && (
                <span className={`tag tag--${categoryTone(post.category)}`}>{post.category}</span>
              )}
            </div>

            <h2 style={{ fontSize: '1rem', fontWeight: 500, color: 'var(--ink-2)' }}>{post.title}</h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--ink-5)', lineHeight: 1.5 }}>{post.summary}</p>
          </Link>
        ))}
      </div>

      {/* Memes Section under Blog */}
      <section style={{ marginTop: '3.5rem', paddingTop: '1.75rem', borderTop: '1px solid var(--line)' }}>
        <SectionHeader icon="🐸" title="memes & terminal humor" caption="unfiltered dev life" plain />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem' }}>
          {siteData.memes.map((meme) => (
            <div
              key={meme.id}
              data-butterfly-perch={`meme-${meme.id}`}
              className="card card--lift"
              style={{ borderRadius: '0.5rem', display: 'flex', flexDirection: 'column' }}
            >
              <div
                style={{
                  width: '100%',
                  aspectRatio: '1 / 1',
                  overflow: 'hidden', // keeps tall memes from stretching the square
                  backgroundColor: 'var(--surface-2)',
                  padding: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <img
                  src={meme.src}
                  alt={meme.title}
                  loading="lazy"
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </main>
  );
}
