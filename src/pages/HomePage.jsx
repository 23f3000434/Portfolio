import React from 'react';
import { ProjectHoverTarget, ProjectHoverStory } from '../components/ProjectHoverStory';
import HoverRoles from '../components/HoverRoles';
import PhotoGrid from '../components/PhotoGrid';
import Footer from '../components/Footer';
import { Link } from '../components/ui';
import { siteData } from '../data/siteData';

function AchievementCard({ achievement, onNavigate }) {
  const { id, label, icon, title, detail, accent, accentBorder, link } = achievement;
  const Tag = link ? Link : 'div';

  return (
    <Tag
      {...(link && { to: link, onNavigate })}
      data-butterfly-perch={`achievement-${id}`}
      className="achievement-card"
      style={{ '--accent-day': accent, '--accent-border': accentBorder }}
    >
      <div className="achievement-card__top">
        <span className="achievement-card__label">{label}</span>
        <span style={{ fontSize: '13px' }}>{icon}</span>
      </div>
      <div className="achievement-card__title">{title}</div>
      <div className="achievement-card__detail">{detail}</div>
    </Tag>
  );
}

export default function HomePage({ onNavigate }) {
  const { author, achievements, projects } = siteData;

  return (
    <div style={{ position: 'relative', minHeight: '100%' }}>
      <main style={{ maxWidth: '34rem', marginTop: '1rem', position: 'relative', zIndex: 10 }}>
        {/* Title and Age */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--ink)', letterSpacing: '-0.02em' }}>
            {author.name}
          </h1>
          <span style={{ fontSize: '0.875rem', color: 'var(--ink-6)' }}>
            {author.age}
          </span>
        </div>

        {/* Roles line with interactive hover stream */}
        <div style={{ fontSize: '0.875rem', color: 'var(--ink-5)', marginBottom: '1.5rem' }}>
          <span>i can be </span>
          <HoverRoles />
        </div>

        {/* Achievements Spotlight Grid */}
        <div style={{ marginBottom: '1.75rem' }}>
          <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-6)', marginBottom: '0.625rem' }}>
            key milestones & national hackathons
          </div>
          <div className="achievement-grid">
            {achievements.map((a) => (
              <AchievementCard key={a.id} achievement={a} onNavigate={onNavigate} />
            ))}
          </div>
        </div>

        {/* Narrative & Lifestyle timeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem', color: 'var(--ink-5)', marginBottom: '1.75rem' }}>
          <div>
            studying bs data science @{' '}
            <ProjectHoverTarget
              project="iitmadras"
              data-butterfly-perch="iitmadras"
              className="shimmer-text"
              style={{ color: 'var(--iitm-red)', fontWeight: 500 }}
            >
              <span style={{ marginRight: '4px' }}>🎓</span>IIT Madras
            </ProjectHoverTarget>
            <span style={{ color: 'var(--ink-6)' }}> ('23 — '27) · algorithms & modern systems</span>
          </div>

          <div>
            currently reading{' '}
            <ProjectHoverTarget
              project="reading"
              data-butterfly-perch="reading"
              className="shimmer-text"
              style={{ color: '#d97706', fontWeight: 500 }}
              onClick={() => onNavigate('/hobbies')}
            >
              <span style={{ marginRight: '4px' }}>📖</span>Crime and Punishment
            </ProjectHoverTarget>
            <span style={{ color: 'var(--ink-6)' }}> by Dostoevsky — with Marcus Aurelius' Meditations as the daily guide</span>
          </div>

          <div>
            offline pursuits:{' '}
            <ProjectHoverTarget
              project="flute"
              data-butterfly-perch="flute"
              className="shimmer-text"
              style={{ color: '#059669', fontWeight: 500 }}
              onClick={() => onNavigate('/hobbies')}
            >
              <span style={{ marginRight: '3px' }}>🪈</span>classical flute
            </ProjectHoverTarget>
            {', '}
            <ProjectHoverTarget
              project="sketching"
              data-butterfly-perch="sketching"
              className="shimmer-text"
              style={{ color: 'var(--ink-5)', fontWeight: 500 }}
              onClick={() => onNavigate('/hobbies')}
            >
              <span style={{ marginRight: '3px' }}>✏️</span>pencil sketching
            </ProjectHoverTarget>
            <span style={{ color: 'var(--ink-6)' }}> & swimming laps to clear my head</span>
          </div>

          <div>
            i love building & exploring:{' '}
            {projects.map((proj, idx) => (
              <React.Fragment key={proj.slug}>
                {idx > 0 && ', '}
                <ProjectHoverTarget
                  project={proj.storyKey}
                  data-butterfly-perch={`${proj.storyKey}-link`}
                  className="shimmer-text"
                  style={{ color: 'var(--ink-2)', fontWeight: 500 }}
                  onClick={() => onNavigate(`/projects/${proj.slug}`)}
                >
                  {proj.title.toLowerCase()}
                </ProjectHoverTarget>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Dynamic Project Story / Bio transition box */}
        <ProjectHoverStory />

        {/* 3-Photo cycling carousel */}
        <PhotoGrid />

        {/* P.S. line */}
        <p style={{ fontSize: '0.75rem', color: 'var(--ink-6)', paddingLeft: '1rem', marginTop: '1rem', marginBottom: '1rem' }}>
          {author.ps}
        </p>

        <Footer />
      </main>
    </div>
  );
}
