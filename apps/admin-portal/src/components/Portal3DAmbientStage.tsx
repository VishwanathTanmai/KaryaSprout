'use client';

import React, { useEffect, useRef } from 'react';

/**
 * Calm, TryEngage-inspired 3D spatial ambient layer for partner/admin portal workspaces:
 * - Mouse-reactive 3D cursor spotlight glow
 * - Gently tumbling 3D glass cubes & holographic orbital ring in corners
 * - Subtle perspective grid horizon
 * - Live top scroll-progress laser bar
 * Strictly pointer-events-none so it never blocks a single click.
 */
export function Portal3DAmbientStage() {
  const spotlightRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const cubeLeftRef = useRef<HTMLDivElement | null>(null);
  const cubeRightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let mouseX = window.innerWidth * 0.6;
    let mouseY = window.innerHeight * 0.25;
    let curX = mouseX;
    let curY = mouseY;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };

    const onScroll = () => {
      if (!progressBarRef.current) return;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
      progressBarRef.current.style.width = `${pct.toFixed(2)}%`;
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    if (!reduced) {
      window.addEventListener('mousemove', onMove, { passive: true });
      const tick = () => {
        curX += (mouseX - curX) * 0.08;
        curY += (mouseY - curY) * 0.08;
        if (spotlightRef.current) {
          spotlightRef.current.style.transform = `translate3d(${(curX - 260).toFixed(1)}px, ${(curY - 260).toFixed(1)}px, 0)`;
        }
        const nx = curX / Math.max(1, window.innerWidth) - 0.5;
        const ny = curY / Math.max(1, window.innerHeight) - 0.5;
        if (cubeRightRef.current) {
          cubeRightRef.current.style.transform = `translate3d(${(-nx * 18).toFixed(1)}px, ${(-ny * 14).toFixed(1)}px, 0)`;
        }
        if (cubeLeftRef.current) {
          cubeLeftRef.current.style.transform = `translate3d(${(nx * 14).toFixed(1)}px, ${(ny * 12).toFixed(1)}px, 0)`;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <>
      {/* Top 3D Glowing Scroll Progress Laser Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 right-0 z-50 h-[3px] bg-transparent"
      >
        <div
          ref={progressBarRef}
          style={{ width: '0%' }}
          className="h-full bg-gradient-to-r from-[#164C39] via-[#24785A] to-[#DDF792] shadow-[0_0_12px_rgba(221,247,146,0.85)] transition-[width] duration-75"
        />
      </div>

      {/* Full-Workspace 3D Ambient Depth Layer */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        {/* Mouse-Tracking Soft Emerald/Lime Spotlight */}
        <div
          ref={spotlightRef}
          style={{ willChange: 'transform' }}
          className="hidden md:block fixed top-0 left-0 w-[520px] h-[520px] rounded-full bg-[#DDF792]/12 dark:bg-[#DDF792]/6 blur-[100px]"
        />

        {/* Subtle 3D Perspective Grid at Bottom Horizon */}
        <div className="ks-portal-grid-3d absolute inset-x-0 bottom-0 h-[260px] opacity-35 dark:opacity-25" />

        {/* Tumbling 3D Glass Cube — Top Right Corner */}
        <div
          ref={cubeRightRef}
          className="hidden lg:block fixed top-24 right-10 ks-3d-stage opacity-65 dark:opacity-55"
          style={{ willChange: 'transform' }}
        >
          <div className="ks-cube-3d ks-cube-sm">
            <div className="ks-cube-face ks-cube-front" />
            <div className="ks-cube-face ks-cube-back" />
            <div className="ks-cube-face ks-cube-right" />
            <div className="ks-cube-face ks-cube-left" />
            <div className="ks-cube-face ks-cube-top" />
            <div className="ks-cube-face ks-cube-bottom" />
          </div>
        </div>

        {/* Floating 3D Holographic Orbital Ring — Bottom Right */}
        <div
          ref={cubeLeftRef}
          className="hidden xl:flex fixed bottom-16 right-16 w-28 h-28 items-center justify-center opacity-50 dark:opacity-40"
          style={{ perspective: '700px', willChange: 'transform' }}
        >
          <div className="ks-orbit-ring-3d w-24 h-24 rounded-full border border-dashed border-[#164C39]/40 dark:border-[#DDF792]/45 shadow-[0_0_24px_rgba(221,247,146,0.2)]" />
          <div className="ks-orbit-ring-3d-reverse absolute w-14 h-14 rounded-full border border-[#24785A]/45 dark:border-[#DDF792]/35" />
          <div className="w-3 h-3 rounded-full bg-[#DDF792] shadow-[0_0_16px_rgba(221,247,146,0.9)]" />
        </div>
      </div>
    </>
  );
}

