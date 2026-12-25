import React from 'react';
import TiltedProjectScreen from '../components/TiltedProjectScreen';
import Footer from '../components/Footer';
import { BackLink, NotFound, Pager } from '../components/ui';
import { siteData, getProjectHost } from '../data/siteData';

const ArrowUpRight = () => (
  <svg width="13" height="13" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
    <path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z" />
  </svg>
);

export default function ProjectDetailPage({ slug, onNavigate }) {
  const currentIndex = siteData.projects.findIndex((p) => p.slug === slug);
  const project = siteData.projects[currentIndex];

  if (!project) {
    return <NotFound message="Project not found." backTo="/projects" backLabel="Back to projects" onNavigate={onNavigate} />;
  }

  return (
    <main style={{ maxWidth: '40rem', marginTop: '1rem', position: 'relative', zIndex: 10 }}>
      <BackLink to="/projects" label="Back to projects" onNavigate={onNavigate} />

      {/* Header & Badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
        <h1 data-butterfly-perch="project-title" className="page-title" style={{ fontSize: '2rem' }}>
          {project.title}
        </h1>
        {project.badge && <span className="badge badge-done">{project.badge}</span>}
      </div>

      {project.date && (
        <time style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--ink-6)', marginBottom: '1.25rem' }}>
          {project.date}
        </time>
      )}

      <p style={{ fontSize: '1rem', color: 'var(--ink-4)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
        {project.description}
      </p>

      {/* Interactive 3D tilted screen preview */}
      {project.previewImage && (
        <div style={{ marginBottom: '2rem' }}>
          <TiltedProjectScreen
            imageSrc={project.previewImage}
            alt={`${project.title} live interface preview`}
            title={project.title}
            url={getProjectHost(project)}
            badge={project.badge}
            initialTilt={{ x: 5, y: -7 }}
          />
        </div>
      )}

      {/* Meta */}
      {project.meta?.length > 0 && (
        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))',
            gap: '0.75rem 1.5rem',
            padding: '1rem 0',
            borderTop: '1px solid var(--line)',
            borderBottom: '1px solid var(--line)',
            fontSize: '0.875rem',
            marginBottom: '2rem',
          }}
        >
          {project.meta.map((m) => (
            <div key={m.term} style={{ display: 'flex', gap: '0.75rem' }}>
              <dt style={{ width: '4.5rem', flexShrink: 0, color: 'var(--ink-6)' }}>{m.term}</dt>
              <dd style={{ color: 'var(--ink-3)' }}>{m.desc}</dd>
            </div>
          ))}
        </dl>
      )}

      {/* What it does */}
      {project.features?.length > 0 && (
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--ink)', marginBottom: '0.75rem' }}>
            what it does
          </h2>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {project.features.map((feat) => (
              <li key={feat} style={{ display: 'flex', gap: '0.5rem', fontSize: '0.875rem', color: 'var(--ink-5)' }}>
                <span style={{ color: 'var(--ink-7)' }}>—</span>
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* External links */}
      {project.links?.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          {project.links.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.875rem',
                fontWeight: 500,
                color: 'var(--ink-2)',
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
              }}
            >
              <span>{link.label}</span>
              <ArrowUpRight />
            </a>
          ))}
        </div>
      )}

      <Pager
        items={siteData.projects}
        currentIndex={currentIndex}
        basePath="/projects"
        label="More projects"
        onNavigate={onNavigate}
      />

      <Footer />
    </main>
  );
}
