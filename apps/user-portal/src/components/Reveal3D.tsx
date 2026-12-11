'use client';

import React, { useEffect, useRef, useState } from 'react';

export function Reveal3D({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`ks-reveal-3d ${visible ? 'ks-reveal-3d-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function FloatingCube3D({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`ks-cube-scene pointer-events-none select-none ${className}`}>
      <div className="ks-cube-3d">
        <div className="ks-cube-face ks-cube-front" />
        <div className="ks-cube-face ks-cube-back" />
        <div className="ks-cube-face ks-cube-right" />
        <div className="ks-cube-face ks-cube-left" />
        <div className="ks-cube-face ks-cube-top" />
        <div className="ks-cube-face ks-cube-bottom" />
      </div>
    </div>
  );
}

