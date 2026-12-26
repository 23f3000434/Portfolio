import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import VideoLoader from './components/VideoLoader';
import CustomCursor from './components/CustomCursor';
import ButterflyGarden from './components/ButterflyGarden';
import FireflyField from './components/FireflyField';
import TreePanel from './components/TreePanel';
import LofiKeys from './components/LofiKeys';
import { useTheme } from './theme';
import { ProjectHoverProvider } from './components/ProjectHoverStory';
import HomePage from './pages/HomePage';
import BlogPage from './pages/BlogPage';
import BlogPostPage from './pages/BlogPostPage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import HobbiesPage from './pages/HobbiesPage';

// First match wins; capture groups are passed to render as slugs. "/blogs" is an alias of "/blog".
const ROUTES = [
  { pattern: /^\/$/, render: (nav) => <HomePage onNavigate={nav} /> },
  { pattern: /^\/blogs?$/, render: (nav) => <BlogPage onNavigate={nav} /> },
  { pattern: /^\/blogs?\/([^/]+)$/, render: (nav, slug) => <BlogPostPage slug={slug} onNavigate={nav} /> },
  { pattern: /^\/projects$/, render: (nav) => <ProjectsPage onNavigate={nav} /> },
  { pattern: /^\/projects\/([^/]+)$/, render: (nav, slug) => <ProjectDetailPage slug={slug} onNavigate={nav} /> },
  { pattern: /^\/hobbies$/, render: () => <HobbiesPage /> },
];

function renderRoute(path, navigate) {
  const normalized = path.replace(/\/+$/, '') || '/';
  for (const { pattern, render } of ROUTES) {
    const match = normalized.match(pattern);
    if (match) return render(navigate, ...match.slice(1));
  }
  return <HomePage onNavigate={navigate} />; // unknown paths fall back to home
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname || '/');
  const theme = useTheme();

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Stable across renders, so listeners that depend on it (e.g. Navbar shortcuts) aren't re-bound.
  const navigate = useCallback((path) => {
    if (path === window.location.pathname) return;
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <ProjectHoverProvider>
      {/* 2x Video Intro Opening Screen */}
      <VideoLoader />

      {/* Pikachu / Interactive Character Follower Cursor */}
      <CustomCursor />

      {/* Butterflies by day, fireflies by night */}
      {theme === 'night' ? <FireflyField /> : <ButterflyGarden />}

      {/* Lofi track: plays only while a number key 1–9 is held (see LofiKeys) */}
      <audio
        id="bg-lofi-audio"
        src="/audio/ninja-hattori-lofi.mp3"
        loop
        preload="none"
      />
      <LofiKeys />

      {/* Main Page Layout */}
      <div className="site-canvas">
        <TreePanel />
        <div className="main-content-column">
          <Navbar
            currentPath={currentPath}
            onNavigate={navigate}
          />
          {renderRoute(currentPath, navigate)}
        </div>
      </div>
    </ProjectHoverProvider>
  );
}
