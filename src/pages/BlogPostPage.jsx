import React from 'react';
import Footer from '../components/Footer';
import { BackLink, NotFound, Pager } from '../components/ui';
import { siteData } from '../data/siteData';

export default function BlogPostPage({ slug, onNavigate }) {
  const currentIndex = siteData.blogs.findIndex((b) => b.slug === slug);
  const post = siteData.blogs[currentIndex];

  if (!post) {
    return <NotFound message="Post not found." backTo="/blog" backLabel="Back to blog" onNavigate={onNavigate} />;
  }

  // Internal links inside the post HTML navigate in-app instead of reloading.
  const handleProseClick = (e) => {
    const anchor = e.target.closest('a');
    if (anchor && anchor.getAttribute('href')?.startsWith('/')) {
      e.preventDefault();
      onNavigate(anchor.getAttribute('href'));
    }
  };

  return (
    <main style={{ maxWidth: '38rem', marginTop: '1rem', position: 'relative', zIndex: 10 }}>
      <BackLink to="/blog" label="Back to blog" onNavigate={onNavigate} />

      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <time
          dateTime={post.dateIso}
          style={{ display: 'block', fontSize: '0.75rem', color: 'var(--ink-6)', marginBottom: '0.5rem' }}
        >
          {post.date}
        </time>
        <h1 data-butterfly-perch="post-title" className="page-title" style={{ lineHeight: 1.3 }}>
          {post.title}
        </h1>
      </div>

      {/* Article Content */}
      <div
        className="blog-prose"
        onClick={handleProseClick}
        style={{
          color: 'var(--ink-4)',
          fontSize: '0.9375rem',
          lineHeight: 1.7,
          display: 'flex',
          flexDirection: 'column',
          gap: '1.25rem',
        }}
        dangerouslySetInnerHTML={{ __html: post.contentHtml }}
      />

      <Pager
        items={siteData.blogs}
        currentIndex={currentIndex}
        basePath="/blog"
        label="Blog post navigation"
        onNavigate={onNavigate}
      />

      <Footer />
    </main>
  );
}
