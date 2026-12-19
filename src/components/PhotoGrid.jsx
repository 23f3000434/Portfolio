import React, { useState, useEffect } from 'react';

const PHOTO_SLOTS = [
  {
    images: [
      { src: '/images/aesthetics/aesthetic-1.webp', alt: 'Aesthetic mood 1' },
      { src: '/images/aesthetics/aesthetic-4.webp', alt: 'Aesthetic mood 4' },
    ],
    position: 'center',
  },
  {
    images: [
      { src: '/images/aesthetics/aesthetic-2.webp', alt: 'Aesthetic mood 2' },
      { src: '/images/aesthetics/aesthetic-5.webp', alt: 'Aesthetic mood 5' },
    ],
    position: 'center',
  },
  {
    images: [
      { src: '/images/aesthetics/aesthetic-3.webp', alt: 'Aesthetic mood 3' },
      { src: '/images/aesthetics/aesthetic-6.webp', alt: 'Aesthetic mood 6' },
    ],
    position: 'center',
  },
];

const CYCLE_MS = 4000;
const FADE_MS = 750;

export default function PhotoGrid() {
  // `tick` counts photo changes; each slot shows image (tick % its length).
  const [tick, setTick] = useState(0);
  // 'idle'    – only the current image is rendered
  // 'swap'    – previous image mounted on top, fully opaque (gives the fade a start frame)
  // 'fading'  – previous image fading out over the current one
  const [phase, setPhase] = useState('idle');

  useEffect(() => {
    // Warm the cache so a swapped-in photo is ready before it is revealed.
    PHOTO_SLOTS.forEach((slot) => slot.images.forEach(({ src }) => { new Image().src = src; }));

    let raf;
    let fadeTimer;

    const interval = setInterval(() => {
      setTick((n) => n + 1);
      setPhase('swap');
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => setPhase('fading'));
      });
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => setPhase('idle'), FADE_MS);
    }, CYCLE_MS);

    return () => {
      clearInterval(interval);
      cancelAnimationFrame(raf);
      clearTimeout(fadeTimer);
    };
  }, []);

  return (
    <div className="photo-grid">
      {PHOTO_SLOTS.map((slot, slotIdx) => {
        const count = slot.images.length;
        const currentImg = slot.images[tick % count];
        const prevImg = phase !== 'idle' ? slot.images[(tick - 1 + count) % count] : null;

        return (
          <div
            key={slotIdx}
            data-butterfly-perch={`photo-${slotIdx + 1}`}
            className="photo-slot"
          >
            <img
              key="current"
              src={currentImg.src}
              alt={currentImg.alt}
              style={{ objectPosition: slot.position }}
            />
            {/* Outgoing photo sits on top and fades away to reveal the new one */}
            {prevImg && (
              <img
                key="previous"
                src={prevImg.src}
                alt=""
                aria-hidden="true"
                style={{
                  objectPosition: slot.position,
                  opacity: phase === 'fading' ? 0 : 1,
                  transform: phase === 'fading' ? 'scale(1.05)' : 'scale(1)',
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
