import React from 'react';
import CommitTerrain from '../components/CommitTerrain';
import TiltedProjectScreen from '../components/TiltedProjectScreen';
import Footer from '../components/Footer';
import { Link } from '../components/ui';
import { siteData, getProjectHost } from '../data/siteData';

function ProjectCard({ project, index, onNavigate }) {
  const detailPath = `/projects/${project.slug}`;
  const liveUrl = project.links?.[0]?.url;

  const openPreview = () => {
    if (liveUrl) window.open(liveUrl, '_blank', 'noopener,noreferrer');
    else onNavigate(detailPath);
  };

  return (
    <article data-butterfly-perch={`project-${project.slug}`} className="project-card">
      {/* Header: Title, Badge, Date */}
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.35rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--ink)', letterSpacing: '-0.02em' }}>
            <Link to={detailPath} onNavigate={onNavigate}>{project.title}</Link>
          </h2>
          {project.badge && <span className="badge badge-done">{project.badge}</span>}
        </div>
        <span style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--ink-6)' }}>
          {project.date}
        </span>
      </div>

      {/* Award banner, or subtitle */}
      {project.award ? (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.75rem',
            fontWeight: 500,
            color: '#ea580c',
            backgroundColor: 'rgba(234, 88, 12, 0.08)',
            padding: '2px 8px',
            borderRadius: '6px',
            width: 'fit-content',
            marginBottom: '0.5rem',
          }}
        >
          <span>🏆</span>
          <span>{project.award}</span>
        </div>
      ) : (
        <div style={{ fontSize: '0.78rem', color: 'var(--ink-6)', marginBottom: '0.5rem' }}>
          {project.subtitle}
        </div>
      )}

      <p style={{ fontSize: '0.84rem', color: 'var(--ink-5)', lineHeight: 1.55, marginBottom: '0.75rem' }}>
        {project.summary}
      </p>

      {/* Interactive 3D tilted screen preview */}
      {project.previewImage && (
        <div onClick={openPreview} style={{ marginBottom: '0.5rem' }}>
          <TiltedProjectScreen
            imageSrc={project.previewImage}
            alt={`${project.title} screen interface preview`}
            title={project.title}
            url={getProjectHost(project)}
            badge={project.badge}
            initialTilt={{ x: 5, y: index % 2 === 0 ? -7 : 7 }}
          />
        </div>
      )}

      {/* Feature highlights */}
      <ul style={{ listStyle: 'none', margin: '0.75rem 0 1rem 0', display: 'flex', flexDirection: 'column', gap: '0.35rem', flexGrow: 1 }}>
        {project.features?.slice(0, 3).map((feat) => (
          <li key={feat} style={{ fontSize: '0.78rem', color: 'var(--ink-6)', display: 'flex', alignItems: 'flex-start', gap: '0.5rem', lineHeight: 1.45 }}>
            <span style={{ color: '#059669', fontSize: '0.75rem', marginTop: '1px' }}>▹</span>
            <span>{feat}</span>
          </li>
        ))}
      </ul>

      {/* Links */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.8125rem', borderTop: '1px solid var(--surface-2)', paddingTop: '0.875rem', marginTop: 'auto' }}>
        {project.links?.map((link, lIdx) => (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`project-link${lIdx === 0 ? ' project-link--primary' : ''}`}
          >
            {link.label} {link.label.includes('visit') ? '↗' : '→'}
          </a>
        ))}

        <Link
          to={detailPath}
          onNavigate={onNavigate}
          className="muted-link"
          style={{ marginLeft: 'auto', fontSize: '0.75rem', fontFamily: 'var(--font-mono)' }}
        >
          details →
        </Link>
      </div>
    </article>
  );
}

export default function ProjectsPage({ onNavigate }) {
  return (
    <main style={{ width: '100%', maxWidth: '64rem', marginTop: '1rem', position: 'relative', zIndex: 10 }}>
      {/* Background: contour map of the last year of GitHub contributions */}
      <CommitTerrain />

      <header style={{ marginBottom: '2.5rem', maxWidth: '44rem' }}>
        <h1 data-butterfly-perch="projects-title" className="page-title" style={{ marginBottom: '0.5rem' }}>
          projects
        </h1>
        <p className="page-intro">
          frontend sandboxes, operational platforms & real-time systems architectures. hover over any screen to interact with the 3D perspective.
        </p>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '1.75rem',
          alignItems: 'stretch',
        }}
      >
        {siteData.projects.map((project, idx) => (
          <ProjectCard key={project.slug} project={project} index={idx} onNavigate={onNavigate} />
        ))}
      </div>

      <Footer />
    </main>
  );
}
