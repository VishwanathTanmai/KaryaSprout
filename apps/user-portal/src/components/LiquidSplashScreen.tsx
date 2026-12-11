'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';

interface LiquidSplashProps {
  portalLabel?: string;
  wordmark?: string;
  tagline?: string;
  chips?: Array<{ icon: string; label: string }>;
  storageKey?: string;
}

export function LiquidSplashScreen({
  portalLabel = 'Student & Young Talent Marketplace',
  wordmark = 'karyasprout',
  tagline = 'Show what you can build. Meet the founders building next.',
  chips = [
    { icon: '🌱', label: 'Verified Startups' },
    { icon: '🎨', label: '50 3D Avatars & Resume Score' },
    { icon: '💬', label: 'Direct Founder Chat' },
  ],
  storageKey = 'ks_liquid_splash_user_v1',
}: LiquidSplashProps) {
  const [phase, setPhase] = useState<'hidden' | 'playing' | 'exiting'>('hidden');
  const [fillPct, setFillPct] = useState(0);

  const runSplash = () => {
    setFillPct(0);
    setPhase('playing');
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && !window.sessionStorage.getItem(storageKey)) {
      window.sessionStorage.setItem(storageKey, '1');
      runSplash();
    }

    const onReplay = () => runSplash();
    window.addEventListener('ks:replay-splash', onReplay);
    return () => window.removeEventListener('ks:replay-splash', onReplay);
  }, [storageKey]);

  useEffect(() => {
    if (phase !== 'playing') return;

    const start = performance.now();
    const duration = 2450;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Smooth ease-out liquid fill curve
      const eased = 1 - Math.pow(1 - t, 2.4);
      setFillPct(Math.round(eased * 100));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setTimeout(() => {
          setPhase('exiting');
          setTimeout(() => setPhase('hidden'), 680);
        }, 280);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  if (phase === 'hidden') return null;

  const waveY = 128 - (fillPct / 100) * 116; // Rises smoothly from bottom (128) to top (12)
  const letters = wordmark.split('');

  return (
    <div
      role="status"
      aria-label="Loading KaryaSprout"
      className={`fixed inset-0 h-[100dvh] z-[100] flex flex-col items-center justify-center overflow-hidden select-none px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'exiting' ? '-translate-y-[106%] opacity-90' : 'translate-y-0 opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 35%, #164C39 0%, #0D231A 48%, #07120D 100%)',
      }}
    >
      {/* Animated Background Ambient Liquid Blobs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="ks-liquid-blob-1 absolute -top-24 -left-20 w-[420px] h-[420px] rounded-full bg-[#24785A]/30 blur-[90px]" />
        <div className="ks-liquid-blob-2 absolute -bottom-24 -right-20 w-[460px] h-[460px] rounded-full bg-[#DDF792]/20 blur-[100px]" />
        <div className="ks-portal-grid-3d absolute inset-x-0 bottom-0 h-[260px] opacity-25" />
      </div>

      {/* Skip Button */}
      <button
        type="button"
        onClick={() => {
          setPhase('exiting');
          setTimeout(() => setPhase('hidden'), 520);
        }}
        className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 sm:top-6 sm:right-6 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white/85 backdrop-blur-md transition-all"
      >
        Skip Intro <ArrowRight className="w-3.5 h-3.5" />
      </button>

      {/* Center Liquid Logo + Assembling Wordmark + UI Wireframe */}
      <div className="relative z-10 flex flex-col items-center text-center px-3 sm:px-6 max-w-2xl w-full">
        {/* Top Portal Pill */}
        <div className="mb-3 sm:mb-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#DDF792]/30 text-[#DDF792] text-[10px] sm:text-[11px] font-bold tracking-wider uppercase backdrop-blur-md ks-modal-pop">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{portalLabel}</span>
        </div>

        {/* 3D Liquid-Filled Crystal Emblem with Gooey Converging Water Droplets */}
        <div className="relative w-28 h-28 sm:w-36 sm:h-36 flex items-center justify-center mb-3.5 sm:mb-5">
          {/* Outer Liquid Glow Halo */}
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-[36px] bg-[#DDF792]/25 blur-2xl animate-pulse"
          />

          <svg viewBox="0 0 160 160" className="w-28 h-28 sm:w-36 sm:h-36 overflow-visible drop-shadow-[0_20px_40px_rgba(0,0,0,0.55)]">
            <defs>
              {/* True Gooey Liquid Metaball Filter */}
              <filter id="ksLiquidGoo">
                <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
                <feColorMatrix
                  in="blur"
                  mode="matrix"
                  values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
                  result="goo"
                />
                <feBlend in="SourceGraphic" in2="goo" />
              </filter>

              <clipPath id="ksEmblemSquircle">
                <rect x="20" y="20" width="120" height="120" rx="34" />
              </clipPath>

              <linearGradient id="ksWaterDeep" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2EA57B" />
                <stop offset="100%" stopColor="#124735" />
              </linearGradient>

              <linearGradient id="ksWaterLime" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ECFFB4" />
                <stop offset="55%" stopColor="#DDF792" />
                <stop offset="100%" stopColor="#77C96F" />
              </linearGradient>

              <linearGradient id="ksGlassRim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#DDF792" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#2EA57B" stopOpacity="0.8" />
              </linearGradient>
            </defs>

            {/* Converging Gooey Liquid Droplets Merging Into the Logo */}
            <g filter="url(#ksLiquidGoo)" opacity="0.85">
              <circle cx="80" cy="80" r="24" fill="#24785A" />
              <circle cx="80" cy="80" r="10" fill="#DDF792" className="ks-drop-in-1" />
              <circle cx="80" cy="80" r="9" fill="#5CE1A8" className="ks-drop-in-2" />
              <circle cx="80" cy="80" r="8" fill="#DDF792" className="ks-drop-in-3" />
              <circle cx="80" cy="80" r="9" fill="#2EA57B" className="ks-drop-in-4" />
            </g>

            {/* Crystal Glass Container Background */}
            <rect
              x="20"
              y="20"
              width="120"
              height="120"
              rx="34"
              fill="#0B1E17"
              stroke="url(#ksGlassRim)"
              strokeWidth="2.5"
            />

            {/* Animated Rising Dual-Layer Water Waves Clipped Inside the Squircle */}
            <g clipPath="url(#ksEmblemSquircle)">
              {/* Back Emerald Water Wave */}
              <g style={{ transform: `translateY(${waveY}px)`, transition: 'transform 90ms linear' }}>
                <path
                  className="ks-wave-flow-slow"
                  d="M -160 12 Q -120 -6 -80 12 T 0 12 T 80 12 T 160 12 T 240 12 T 320 12 L 320 170 L -160 170 Z"
                  fill="url(#ksWaterDeep)"
                  opacity="0.9"
                />
                {/* Front Luminous Lime Water Crest */}
                <path
                  className="ks-wave-flow-fast"
                  d="M -160 16 Q -120 30 -80 16 T 0 16 T 80 16 T 160 16 T 240 16 T 320 16 L 320 170 L -160 170 Z"
                  fill="url(#ksWaterLime)"
                />
              </g>

              {/* Rising Liquid Micro-Bubbles */}
              <circle cx="52" cy="122" r="3" fill="#FFFFFF" opacity="0.6" className="ks-bubble-rise-1" />
              <circle cx="86" cy="130" r="4" fill="#FFFFFF" opacity="0.5" className="ks-bubble-rise-2" />
              <circle cx="110" cy="118" r="2.5" fill="#FFFFFF" opacity="0.65" className="ks-bubble-rise-3" />
            </g>

            {/* Sculpted KaryaSprout Sprout Mark Emerging Crisp Over the Liquid */}
            <g
              transform="translate(80, 82)"
              fill="none"
              stroke={fillPct > 52 ? '#0E241B' : '#DDF792'}
              strokeWidth="6.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transition: 'stroke 320ms ease' }}
            >
              {/* Stem */}
              <path d="M 0 28 L 0 -6" />
              {/* Left Leaf */}
              <path d="M 0 4 C -24 4 -30 -16 -24 -26 C -8 -26 0 -14 0 4 Z" fill={fillPct > 52 ? '#0E241B' : 'none'} fillOpacity="0.16" />
              {/* Right Leaf */}
              <path d="M 0 -4 C 24 -4 30 -24 22 -32 C 6 -32 0 -20 0 -4 Z" fill={fillPct > 52 ? '#0E241B' : 'none'} fillOpacity="0.16" />
              {/* Ground Smile Arc */}
              <path d="M -20 28 Q 0 22 20 28" strokeWidth="4.5" opacity="0.85" />
            </g>

            {/* Top Glass Specular Glare */}
            <path
              d="M 38 30 H 122 C 130 30 132 38 124 42 C 92 50 56 46 34 38 C 30 36 32 30 38 30 Z"
              fill="#FFFFFF"
              opacity="0.18"
            />
          </svg>
        </div>

        {/* 3D Magnetically Assembling Liquid Wordmark */}
        <h1
          className="font-display text-4xl sm:text-6xl font-black tracking-tighter lowercase leading-none flex flex-wrap items-center justify-center"
          style={{ perspective: '700px' }}
        >
          {letters.map((ch, i) => (
            <span
              key={`${ch}-${i}`}
              className="ks-letter-assemble inline-block bg-gradient-to-b from-white via-[#ECFFB4] to-[#DDF792] bg-clip-text text-transparent drop-shadow-[0_6px_18px_rgba(221,247,146,0.28)]"
              style={{
                animationDelay: `${160 + i * 42}ms`,
                minWidth: ch === ' ' ? '0.35em' : undefined,
              }}
            >
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          ))}
        </h1>

        <p className="mt-3 text-xs sm:text-sm font-medium text-white/75 max-w-md ks-modal-pop">
          {tagline}
        </p>

        {/* Assembling UI/UX Mini-Feature Ribbons Locking Into Place */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          {chips.map((chip, idx) => (
            <div
              key={chip.label}
              className={`px-3.5 py-2 rounded-2xl bg-white/10 border border-[#DDF792]/25 text-xs font-bold text-white backdrop-blur-md shadow-lg inline-flex items-center gap-2 ${
                idx === 0
                  ? 'ks-ui-assemble-left'
                  : idx === 1
                  ? 'ks-ui-assemble-center'
                  : 'ks-ui-assemble-right'
              }`}
            >
              <span>{chip.icon}</span>
              <span>{chip.label}</span>
            </div>
          ))}
        </div>

        {/* Liquid Fill Progress Bar */}
        <div className="mt-7 w-60 space-y-1.5">
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden p-[2px] border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#24785A] via-[#86EFAC] to-[#DDF792] shadow-[0_0_16px_rgba(221,247,146,0.85)] transition-[width] duration-75"
              style={{ width: `${fillPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-[#DDF792]/80">
            <span>Assembling Workspace</span>
            <span>{fillPct}%</span>
          </div>
        </div>
      </div>

      {/* Curved Liquid Wave Bottom Edge on Exit */}
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -bottom-1 inset-x-0 w-full h-16 opacity-35"
        aria-hidden="true"
      >
        <path
          d="M0,48 C240,110 480,0 720,56 C960,112 1200,12 1440,64 L1440,120 L0,120 Z"
          fill="#DDF792"
        />
      </svg>
    </div>
  );
}

