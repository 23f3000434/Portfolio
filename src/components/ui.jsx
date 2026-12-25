import React from 'react';

/**
 * Internal link: a real <a href> (so middle-click / open-in-new-tab work), but a plain
 * left click navigates in-app via onNavigate instead of reloading the page.
 */
export function Link({ to, onNavigate, children, ...props }) {
  const handleClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(to);
  };
  return (
    <a href={to} onClick={handleClick} {...props}>
      {children}
    </a>
  );
}

/** "← Back to …" link at the top of detail pages. */
export function BackLink({ to, label, onNavigate }) {
  return (
    <Link to={to} onNavigate={onNavigate} className="back-link muted-link">
      <span>←</span>
      <span>{label}</span>
    </Link>
  );
}

/** Previous / next navigation between items of a list (blog posts, projects). */
export function Pager({ items, currentIndex, basePath, label, onNavigate }) {
  const prev = currentIndex > 0 ? items[currentIndex - 1] : null;
  const next = currentIndex < items.length - 1 ? items[currentIndex + 1] : null;

  return (
    <nav aria-label={label} className="pager">
      {prev && (
        <Link to={`${basePath}/${prev.slug}`} onNavigate={onNavigate} className="muted-link pager__prev">
          ← {prev.title}
        </Link>
      )}
      {next && (
        <Link to={`${basePath}/${next.slug}`} onNavigate={onNavigate} className="muted-link pager__next">
          {next.title} →
        </Link>
      )}
    </nav>
  );
}

/** Section heading with an optional emoji icon and a small mono caption on the right. */
export function SectionHeader({ icon, title, caption, plain = false }) {
  return (
    <div className={`section-header${plain ? ' section-header--plain' : ''}`}>
      <h2 className="section-header__title">
        {icon && <span>{icon}</span>}
        <span>{title}</span>
      </h2>
      {caption && <span className="section-header__caption">{caption}</span>}
    </div>
  );
}

/** Shown when a slug in the URL doesn't match any item. */
export function NotFound({ message, backTo, backLabel, onNavigate }) {
  return (
    <main style={{ maxWidth: '38rem', marginTop: '2rem' }}>
      <p style={{ color: 'var(--ink-6)' }}>{message}</p>
      <Link
        to={backTo}
        onNavigate={onNavigate}
        style={{ display: 'inline-block', marginTop: '1rem', color: 'var(--ink-2)', textDecoration: 'underline' }}
      >
        ← {backLabel}
      </Link>
    </main>
  );
}
