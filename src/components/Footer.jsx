import React from 'react';
import { siteData } from '../data/siteData';

const FEATURED_LINK = { label: 'safewaves ↗', url: 'https://safewaves.vercel.app' };

const isExternal = (url) => url.startsWith('http');

export default function Footer() {
  return (
    <footer style={{ marginTop: '3.5rem', position: 'relative', zIndex: 10 }}>
      {/* Centered Anime Duel GIF - clearly visible and placed cleanly above the footer border */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          userSelect: 'none',
          marginBottom: '1.5rem',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '440px',
            maxHeight: '170px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <img
            src="/images/footer-duel.gif"
            alt=""
            aria-hidden="true"
            loading="lazy"
            style={{
              width: '100%',
              height: 'auto',
              maxHeight: '170px',
              objectFit: 'contain',
              mixBlendMode: 'multiply',
              filter: 'contrast(1.05) brightness(0.97)',
            }}
          />
        </div>
      </div>

      {/* Footer Navigation & Social Links */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          borderTop: '1px solid var(--line)',
          paddingTop: '1.25rem',
          fontSize: '0.8125rem',
          fontFamily: 'var(--font-mono, monospace)',
        }}
      >
        <nav style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '1.25rem' }}>
          {siteData.author.socials.map((social) => (
            <a
              key={social.label}
              href={social.url}
              aria-label={social.aria}
              data-butterfly-perch={`footer-${social.label}`}
              className="footer-link"
              {...(isExternal(social.url) && { target: '_blank', rel: 'noopener noreferrer' })}
            >
              {social.label}
            </a>
          ))}

          <a
            href={FEATURED_LINK.url}
            target="_blank"
            rel="noopener noreferrer"
            data-butterfly-perch="footer-safewaves"
            className="footer-link footer-link--featured"
          >
            {FEATURED_LINK.label}
          </a>
        </nav>

        <div style={{ color: 'var(--ink-7)', fontSize: '0.75rem' }}>
          {siteData.author.name.toLowerCase()} · iit madras '27
        </div>
      </div>
    </footer>
  );
}
