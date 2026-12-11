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
      className={`relative rounded-[34px] overflow-hidden border border-[var(--border-subtle)] shadow-[0_28px_85px_rgba(28,39,32,0.14)] dark:shadow-[0_32px_95px_rgba(0,0,0,0.6)] ${className}`}
    >
      {/* Plane 1: Darkened Parallax Scenic Valley */}
      <div
        aria-hidden="true"
        className="ks-hero-photo absolute inset-0 bg-cover bg-center transition-transform duration-300 ease-out"
        style={{
          backgroundImage: `url('${backgroundImage}')`,
          transform: `translate3d(${(-offset.x * 18).toFixed(1)}px, ${(-offset.y * 14).toFixed(1)}px, 0) scale(1.06)`,
        }}
      />
      {/* Rich Dark Scrim */}
      <div aria-hidden="true" className="ks-hero-scrim absolute inset-0" />
      <div aria-hidden="true" className="ks-dot-grid absolute inset-0 opacity-45 pointer-events-none" />

      {/* Plane 2: Volumetric Drifting Aurora Orbs */}
      <div
        aria-hidden="true"
        className="ks-orb-drift pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#DDF792]/40 dark:bg-[#DDF792]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="ks-orb-drift-delay pointer-events-none absolute top-14 -right-24 w-[420px] h-[420px] rounded-full bg-[#164C39]/25 dark:bg-[#24785A]/22 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="ks-orb-drift pointer-events-none absolute -bottom-24 left-1/3 w-80 h-80 rounded-full bg-[#818CF8]/18 dark:bg-[#818CF8]/10 blur-3xl"
      />

      {/* Plane 2.5: Rotating 3D Translucent Isometric Glass Cubes */}
      <div
        aria-hidden="true"
        className="hidden xl:block absolute left-10 bottom-20 z-10 transition-transform duration-300 ease-out"
        style={{
          transform: `translate3d(${(offset.x * 26).toFixed(1)}px, ${(offset.y * 20).toFixed(1)}px, 0)`,
        }}
      >
        <FloatingCube3D />
      </div>
      <div
        aria-hidden="true"
        className="hidden xl:block absolute right-12 bottom-24 z-10 transition-transform duration-300 ease-out scale-90"
        style={{
          transform: `translate3d(${(offset.x * -22).toFixed(1)}px, ${(offset.y * -18).toFixed(1)}px, 0)`,
        }}
      >
        <FloatingCube3D />
      </div>

      {/* Plane 3: Foreground Interactive Stage */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
