import React, { useRef, useState } from 'react';

/**
 * Hover-to-play flute video. Hover starts muted playback (browsers allow that without a
 * gesture); a click starts or stops it with sound, falling back to muted if blocked (Safari).
 */
export default function FluteRecital() {
  const videoRef = useRef(null);
  const playPromiseRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);

  const play = (video) => {
    const promise = video.play();
    playPromiseRef.current = promise;
    return promise
      ?.then(() => setIsPlaying(true))
      .finally(() => {
        if (playPromiseRef.current === promise) playPromiseRef.current = null;
      });
  };

  const startPlay = (withSound) => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !withSound;
    setIsMuted(!withSound);

    play(video)?.catch(() => {
      // Unmuted playback blocked: retry muted.
      video.muted = true;
      setIsMuted(true);
      play(video)?.catch(() => {});
    });
  };

  const stopPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    // Pausing before a pending play() settles throws in some browsers, so wait for it.
    const pause = () => {
      video.pause();
      setIsPlaying(false);
    };
    if (playPromiseRef.current) playPromiseRef.current.then(pause, pause);
    else pause();
  };

  const handleClick = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) startPlay(true);
    else stopPlay();
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <div
        data-butterfly-perch="flute-video-card"
        onMouseEnter={() => startPlay(false)}
        onMouseLeave={stopPlay}
        onClick={handleClick}
        style={{
          width: '100%',
          maxWidth: '360px',
          borderRadius: '0.875rem',
          overflow: 'hidden',
          border: '1px solid var(--line)',
          backgroundColor: '#09090b',
          boxShadow: isPlaying ? '0 14px 30px -4px rgba(0, 0, 0, 0.16)' : '0 4px 18px -2px rgba(0, 0, 0, 0.05)',
          transition: 'box-shadow 300ms ease, border-color 300ms ease',
          cursor: 'pointer',
        }}
      >
        <div style={{ position: 'relative', width: '100%', aspectRatio: '16/10', backgroundColor: '#000', overflow: 'hidden' }}>
          <video
            ref={videoRef}
            src="/media/flute-performance.mp4"
            poster="/media/flute-poster.jpg"
            playsInline
            webkit-playsinline="true"
            muted
            loop
            preload="metadata"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />

          {/* Play hint overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: isPlaying ? 'transparent' : 'rgba(0, 0, 0, 0.45)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              transition: 'background-color 300ms ease, opacity 300ms ease',
              pointerEvents: 'none',
              opacity: isPlaying ? 0 : 1,
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
                color: '#09090b',
                fontSize: '0.95rem',
              }}
            >
              ▶
            </div>
            <span
              style={{
                color: '#ffffff',
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)',
                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                padding: '3px 10px',
                borderRadius: '8px',
                backdropFilter: 'blur(6px)',
              }}
            >
              hover / click to play
            </span>
          </div>

          {isPlaying && (
            <>
              {/* Live playing indicator */}
              <div
                style={{
                  position: 'absolute',
                  top: '8px',
                  left: '8px',
                  backgroundColor: 'rgba(5, 150, 105, 0.9)',
                  color: '#ffffff',
                  fontSize: '10px',
                  fontFamily: 'var(--font-mono)',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  pointerEvents: 'none',
                }}
              >
                <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#a7f3d0' }} />
                <span>playing</span>
              </div>

              {/* In-player sound toggle */}
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute flute sound' : 'Mute flute sound'}
                style={{
                  position: 'absolute',
                  bottom: '8px',
                  right: '8px',
                  zIndex: 10,
                  backgroundColor: 'rgba(0, 0, 0, 0.72)',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  backdropFilter: 'blur(6px)',
                }}
              >
                {isMuted ? '🔇 sound off (tap for sound)' : '🔊 sound on'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
