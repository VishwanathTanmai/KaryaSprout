'use client';

import React, { useState } from 'react';
import { FloatingCube3D } from './Reveal3D';

export function Hero3DParallax({
  children,
  className = '',
  backgroundImage = '/hero-scenery.jpg',
}: {
  children: React.ReactNode;
  className?: string;
  backgroundImage?: string;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset({ x: nx, y: ny });
  };

  const handleLeave = () => setOffset({ x: 0, y: 0 });

  return (
    <div
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative rounded-[34px] overflow-hidden border border-[var(--border-subtle)] shadow-[0_24px_75px_rgba(28,39,32,0.12)] dark:shadow-[0_28px_85px_rgba(0,0,0,0.55)] ${className}`}
    >
      {/* Plane 1: Darkened Parallax Scenic Valley */}
      <div
        aria-hidden="true"
        className="ks-hero-photo absolute inset-0 bg-cover bg-center transition-transform duration-300 ease-out"
        style={{
          backgroundImage: `url('${backgroundImage}')`,
          transform: `translate3d(${(-offset.x * 16).toFixed(1)}px, ${(-offset.y * 12).toFixed(1)}px, 0) scale(1.06)`,
        }}
      />
      {/* Rich Dark Scrim */}
      <div aria-hidden="true" className="ks-hero-scrim absolute inset-0" />
      <div aria-hidden="true" className="ks-dot-grid absolute inset-0 opacity-40 pointer-events-none" />

      <div
        aria-hidden="true"
        className="ks-orb-drift pointer-events-none absolute -top-20 -left-20 w-80 h-80 rounded-full bg-[#DDF792]/35 dark:bg-[#DDF792]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="ks-orb-drift-delay pointer-events-none absolute -bottom-24 -right-20 w-96 h-96 rounded-full bg-[#164C39]/25 dark:bg-[#24785A]/22 blur-3xl"
      />

      <div
        aria-hidden="true"
        className="hidden xl:block absolute left-10 top-6 z-10 transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${(offset.x * 20).toFixed(1)}px, ${(offset.y * 16).toFixed(1)}px, 0) scale(0.75)`,
        }}
      >
        <FloatingCube3D />
      </div>
      <div
        aria-hidden="true"
        className="hidden xl:block absolute right-10 top-6 z-10 transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${(offset.x * -20).toFixed(1)}px, ${(offset.y * -16).toFixed(1)}px, 0) scale(0.75)`,
        }}
      >
        <FloatingCube3D />
      </div>

      <div className="relative z-10">{children}</div>
    </div>
  );
}
