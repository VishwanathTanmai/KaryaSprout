'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, ChevronRight, X, Rocket } from 'lucide-react';

export interface RocketStop {
  id: string;
  label: string;
  whereText: string;
  ctaText: string;
  onAction?: () => void;
}

const TRAIL_COUNT = 12;

export function RocketHeroScrollGuide({
  stops,
}: {
  stops: RocketStop[];
}) {
  const [minimized, setMinimized] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFlying, setIsFlying] = useState(false);
  const [onRightHalf, setOnRightHalf] = useState(true);
  const [bubbleOpen, setBubbleOpen] = useState(true);

  const carrierRef = useRef<HTMLDivElement | null>(null);
  const rocketSvgWrapRef = useRef<HTMLDivElement | null>(null);
  const flameRef = useRef<SVGPathElement | null>(null);
  const trailPathRef = useRef<SVGPathElement | null>(null);
  const trailDotsRef = useRef<Array<SVGCircleElement | null>>([]);

  // 2D Flight + 3D Spring Physics state (60fps zero-re-render loop)
  const physics = useRef({
    targetProgress: 0,
    progress: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    spinY: 0,
    spinYVel: 0,
    pitchZ: 0,
    pitchZVel: 0,
    facing: -1, // -1 faces left (flying across from right), 1 faces right
    lastScrollY: 0,
    lastMoveAt: 0,
    bobPhase: 0,
    initialized: false,
    trail: Array.from({ length: TRAIL_COUNT }, () => ({ x: 0, y: 0 })),
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const waves = Math.max(1, stops.length - 1);

    const getFlightTarget = (prog: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Sweeps gracefully from right (84% vw) -> center (50% vw) -> left (11% vw) -> right (84% vw)...
      const marginX = Math.max(76, Math.min(130, vw * 0.1));
      const minX = marginX;
      const maxX = Math.max(minX + 120, vw - marginX - 24);
      const centerX = (minX + maxX) / 2;
      const ampX = (maxX - minX) / 2;

      const x = centerX + ampX * Math.cos(prog * Math.PI * waves);
      const baseY = vh * (0.19 + prog * 0.53);
      const arcY = Math.sin(prog * Math.PI * waves * 2) * Math.min(34, vh * 0.045);
      const y = Math.max(96, Math.min(vh - 115, baseY + arcY));
      return { x, y };
    };

    const computeActiveStop = () => {
      const mid = window.innerHeight * 0.42;
      let bestIdx = 0;
      let bestDist = Infinity;
      stops.forEach((s, idx) => {
        const el = document.getElementById(s.id);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const center = rect.top + Math.min(rect.height * 0.35, 220);
        const dist = Math.abs(center - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      setActiveIndex(bestIdx);
    };

    const initPos = () => {
      const scrollY = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const prog = Math.min(1, Math.max(0, scrollY / maxScroll));
      const { x, y } = getFlightTarget(prog);
      const p = physics.current;
      p.lastScrollY = scrollY;
      p.targetProgress = prog;
      p.progress = prog;
      if (!p.initialized) {
        p.x = x;
        p.y = y;
        p.trail = Array.from({ length: TRAIL_COUNT }, () => ({ x, y }));
        p.initialized = true;
      }
      setOnRightHalf(x >= window.innerWidth * 0.5);
      computeActiveStop();
    };

    const onScroll = () => {
      const scrollY = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const dy = scrollY - physics.current.lastScrollY;
      physics.current.lastScrollY = scrollY;
      physics.current.targetProgress = Math.min(1, Math.max(0, scrollY / maxScroll));

      // Inject 3D spring barrel-roll & pitch impulse proportional to scroll velocity
      const clampedDy = Math.max(-110, Math.min(110, dy));
      physics.current.spinYVel += clampedDy * 0.85;
      physics.current.pitchZVel += clampedDy * 0.38;
      physics.current.lastMoveAt = performance.now();
      setIsFlying(true);

      computeActiveStop();
    };

    initPos();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', initPos, { passive: true });

    let raf = 0;
    let lastRightSide = true;
    const tick = (now: number) => {
      const p = physics.current;
      // Smoothly chase scroll progress so the rocket glides along the entire curved S-path across the UI
      p.progress += (p.targetProgress - p.progress) * 0.1;
      const target = getFlightTarget(p.progress);

      // 2D spring physics for (x, y) flight across the entire screen
      const fx = (target.x - p.x) * 0.085;
      const fy = (target.y - p.y) * 0.085;
      p.vx = (p.vx + fx) * 0.78;
      p.vy = (p.vy + fy) * 0.78;
      p.x += p.vx;
      p.y += p.vy;

      // Update facing direction smoothly based on horizontal flight velocity
      if (Math.abs(p.vx) > 0.6) {
        p.facing = p.vx > 0 ? 1 : -1;
      }

      // 3D spring barrel-roll back to nearest 360° upright
      const nearestUpright = Math.round(p.spinY / 360) * 360;
      const spinForce = (nearestUpright - p.spinY) * 0.055;
      p.spinYVel = (p.spinYVel + spinForce) * 0.84;
      p.spinY += p.spinYVel;

      // Flight banking pitch based on actual (vx, vy) trajectory + scroll pitch
      const trajectoryTilt = Math.max(-28, Math.min(28, p.vy * 1.35 * p.facing));
      const pitchForce = (trajectoryTilt - p.pitchZ) * 0.12;
      p.pitchZVel = (p.pitchZVel + pitchForce) * 0.78;
      p.pitchZ = Math.max(-44, Math.min(44, p.pitchZ + p.pitchZVel));

      p.bobPhase += 0.055;
      const speed = Math.hypot(p.vx, p.vy);
      const stopped = now - p.lastMoveAt > 280 && speed < 0.75 && Math.abs(p.spinYVel) < 1.3;
      if (stopped) {
        setIsFlying(false);
      }

      // Track which half of the screen we're on so speech bubble always points inward
      const isRightNow = p.x >= window.innerWidth * 0.5;
      if (isRightNow !== lastRightSide) {
        lastRightSide = isRightNow;
        setOnRightHalf(isRightNow);
      }

      const bobY = Math.sin(p.bobPhase) * (stopped ? 5.5 : 1.5);
      const drawX = p.x;
      const drawY = p.y + bobY;

      // Update stardust trail history behind the flying rocket
      p.trail.unshift({ x: drawX, y: drawY });
      if (p.trail.length > TRAIL_COUNT) p.trail.pop();

      if (trailPathRef.current && p.trail.length > 1) {
        const d = p.trail.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
        trailPathRef.current.setAttribute('d', d);
        trailPathRef.current.style.opacity = speed > 0.6 ? Math.min(0.85, 0.25 + speed * 0.05).toFixed(2) : '0';
      }

      for (let i = 0; i < TRAIL_COUNT; i++) {
        const dot = trailDotsRef.current[i];
        const pt = p.trail[i];
        if (dot && pt) {
          dot.setAttribute('cx', pt.x.toFixed(1));
          dot.setAttribute('cy', pt.y.toFixed(1));
          const alpha = speed > 0.6 ? Math.max(0, (1 - i / TRAIL_COUNT) * Math.min(0.9, speed * 0.06)) : 0;
          dot.style.opacity = alpha.toFixed(2);
        }
      }

      if (carrierRef.current) {
        carrierRef.current.style.transform = `translate3d(${drawX.toFixed(1)}px, ${drawY.toFixed(1)}px, 0)`;
      }

      if (rocketSvgWrapRef.current) {
        rocketSvgWrapRef.current.style.transform = `perspective(800px) scaleX(${p.facing}) rotateY(${p.spinY.toFixed(
          1
        )}deg) rotateZ(${p.pitchZ.toFixed(1)}deg)`;
      }

      if (flameRef.current) {
        const boost = Math.min(1.85, 1 + speed * 0.055);
        const flicker = 0.88 + Math.sin(p.bobPhase * 5.6) * 0.2;
        flameRef.current.style.transform = `scale(${(boost * flicker).toFixed(2)})`;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', initPos);
    };
  }, [stops]);

  const activeStop = stops[activeIndex] || stops[0];

  const flyToStop = (stop: RocketStop, idx: number) => {
    setActiveIndex(idx);
    setBubbleOpen(true);
    const el = document.getElementById(stop.id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (!activeStop) return null;

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => {
          setMinimized(false);
          setBubbleOpen(true);
        }}
        title="Show 3D Rocket Guide"
        className="fixed right-4 bottom-24 md:bottom-6 z-40 ks-btn-lime !min-h-[46px] px-4 shadow-xl ks-modal-pop"
      >
        <Rocket className="w-4 h-4" /> Rocket Guide
      </button>
    );
  }

  return (
    <div className="hidden sm:block pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {/* Full-Screen Live Glowing Rocket Stardust Flight Trail */}
      <svg className="fixed inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        <defs>
          <linearGradient id="ksRocketTrailGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#DDF792" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#24785A" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          ref={trailPathRef}
          d=""
          fill="none"
          stroke="url(#ksRocketTrailGrad)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="10 8"
          style={{ opacity: 0, transition: 'opacity 220ms ease' }}
        />
        {Array.from({ length: TRAIL_COUNT }).map((_, i) => (
          <circle
            key={i}
            ref={(el) => {
              trailDotsRef.current[i] = el;
            }}
            cx="0"
            cy="0"
            r={Math.max(1.8, 5.2 - i * 0.32)}
            fill={i % 2 === 0 ? '#DDF792' : '#86EFAC'}
            style={{ opacity: 0 }}
          />
        ))}
      </svg>

      {/* Checkpoint Quick-Fly Dots on Right Margin */}
      <div className="pointer-events-auto fixed right-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-3 z-30">
        {stops.map((s, idx) => {
          const isCur = idx === activeIndex;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => flyToStop(s, idx)}
              title={`Fly to ${s.label}`}
              className={`group relative flex items-center justify-center transition-all ${
                isCur
                  ? 'w-3.5 h-3.5 rounded-full bg-[#DDF792] ring-4 ring-[#164C39]/50 scale-110 shadow-md'
                  : 'w-2.5 h-2.5 rounded-full bg-[#164C39]/35 dark:bg-white/30 hover:bg-[#DDF792] hover:scale-125'
              }`}
            >
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute right-6 whitespace-nowrap px-2.5 py-1 rounded-full bg-[#122019] text-[#DDF792] text-[10px] font-bold shadow-lg">
                {s.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Full-UI Roaming 3D Man on Rocket Carrier (Centered exactly on flight path!) */}
      <div
        ref={carrierRef}
        style={{ left: 0, top: 0, willChange: 'transform' }}
        className="fixed pointer-events-none"
      >
        <div className="relative -translate-x-1/2 -translate-y-1/2 w-[124px] h-[124px] flex items-center justify-center">
          {/* Speech Bubble anchored cleanly inward so it never shifts the rocket or clips off-screen */}
          {bubbleOpen && (
            <div
              className={`pointer-events-auto absolute top-1/2 -translate-y-1/2 ${
                onRightHalf ? 'right-[126px]' : 'left-[126px]'
              } w-[224px] p-3.5 rounded-2xl border shadow-2xl transition-all duration-300 ${
                isFlying
                  ? 'opacity-35 scale-90 bg-[#122019]/80 border-[#DDF792]/25 text-white'
                  : 'opacity-100 scale-100 bg-[#122019]/95 border-[#DDF792]/60 text-white'
              } backdrop-blur-md`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#DDF792]">
                  <Sparkles className="w-3 h-3" />
                  {isFlying ? 'Flying Across UI...' : `At: ${activeStop.label}`}
                </span>
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  title="Hide Rocket Guide"
                  className="w-5 h-5 rounded-full hover:bg-white/15 flex items-center justify-center text-white/70 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[11px] leading-snug text-white/90 font-medium">{activeStop.whereText}</p>
              <button
                type="button"
                onClick={() => {
                  if (activeStop.onAction) {
                    activeStop.onAction();
                  } else {
                    flyToStop(activeStop, activeIndex);
                  }
                }}
                className="mt-2.5 w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full bg-[#DDF792] text-[#122019] text-[11px] font-extrabold hover:bg-[#cef26c] transition-transform active:scale-95 shadow-sm"
              >
                <span>{activeStop.ctaText}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 3D Illustrated Super Builder Riding a Rocket */}
          <button
            type="button"
            onClick={() => {
              setBubbleOpen(true);
              physics.current.spinYVel += 38;
            }}
            title="Click for a 3D rocket barrel roll!"
            className="pointer-events-auto relative w-[124px] h-[124px] flex items-center justify-center cursor-pointer group focus:outline-none shrink-0"
          >
            <div
              ref={rocketSvgWrapRef}
              className="relative w-full h-full flex items-center justify-center"
              style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
            >
              {/* Glow Aura */}
              <div
                aria-hidden="true"
                className={`absolute inset-1 rounded-full blur-xl transition-opacity duration-300 ${
                  isFlying ? 'bg-[#DDF792]/60 opacity-100' : 'bg-[#24785A]/45 opacity-80 group-hover:opacity-100'
                }`}
              />
              <svg
                viewBox="0 0 120 120"
                className="w-[120px] h-[120px] drop-shadow-[0_16px_26px_rgba(0,0,0,0.55)] overflow-visible"
                aria-label="3D Super Builder riding a rocket"
              >
                <defs>
                  <linearGradient id="ksRocketBody" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="48%" stopColor="#E6F5EC" />
                    <stop offset="100%" stopColor="#8CC6A9" />
                  </linearGradient>
                  <linearGradient id="ksRocketNose" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#DDF792" />
                    <stop offset="100%" stopColor="#77C356" />
                  </linearGradient>
                  <linearGradient id="ksCape" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FF5A36" />
                    <stop offset="100%" stopColor="#B82914" />
                  </linearGradient>
                  <linearGradient id="ksSuit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1C6B4F" />
                    <stop offset="100%" stopColor="#0E3426" />
                  </linearGradient>
                  <linearGradient id="ksFlame" x1="1" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFF7B2" />
                    <stop offset="45%" stopColor="#DDF792" />
                    <stop offset="100%" stopColor="#FF6B2B" />
                  </linearGradient>
                </defs>

                {/* Animated Thruster Flame & Spark Trail */}
                <g transform="translate(22, 74)">
                  <path
                    ref={flameRef}
                    d="M 8 0 C -10 -7 -18 2 -26 11 C -12 11 -3 15 10 8 Z"
                    fill="url(#ksFlame)"
                    style={{ transformOrigin: '8px 4px', transition: 'transform 70ms linear' }}
                  />
                  <circle cx="-16" cy="14" r="2.8" fill="#DDF792" className="animate-ping" />
                  <circle cx="-26" cy="4" r="2" fill="#FFF7B2" />
                </g>

                {/* 3D Rocket Fins */}
                <path d="M 28 64 L 18 52 L 38 58 Z" fill="#164C39" />
                <path d="M 38 78 L 28 92 L 50 80 Z" fill="#10382A" />

                {/* 3D Rocket Fuselage */}
                <g transform="rotate(-24 62 66)">
                  <ellipse cx="60" cy="66" rx="34" ry="14" fill="url(#ksRocketBody)" stroke="#164C39" strokeWidth="2.2" />
                  <path d="M 84 54 C 98 58 104 66 104 66 C 104 66 98 74 84 78 Z" fill="url(#ksRocketNose)" stroke="#164C39" strokeWidth="2" />
                  <ellipse cx="58" cy="60" rx="22" ry="4" fill="#FFFFFF" opacity="0.68" />
                  <circle cx="72" cy="66" r="5.5" fill="#122019" stroke="#DDF792" strokeWidth="2" />
                  <circle cx="70.5" cy="64.5" r="1.6" fill="#FFFFFF" opacity="0.88" />
                </g>

                {/* Fluttering Superhero Cape */}
                <path
                  d="M 52 44 C 36 40 22 46 10 35 C 18 53 34 59 52 54 Z"
                  fill="url(#ksCape)"
                  className="ks-cape-flutter"
                  style={{ transformOrigin: '52px 48px' }}
                />

                {/* Super Builder Character Seated on the Rocket */}
                <g transform="translate(46, 18)">
                  <rect x="6" y="22" width="18" height="20" rx="8" fill="url(#ksSuit)" stroke="#DDF792" strokeWidth="1.6" />
                  <polygon points="15,26 19,31 15,36 11,31" fill="#DDF792" />
                  <path d="M 12 40 L 18 52 L 26 50" fill="none" stroke="#0E3426" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M 22 27 L 38 18" stroke="#1C6B4F" strokeWidth="5.5" strokeLinecap="round" />
                  <circle cx="39" cy="17" r="3.4" fill="#F2B88B" />
                  <circle cx="15" cy="13" r="11" fill="#F2B88B" stroke="#122019" strokeWidth="1.5" />
                  <path d="M 5 11 C 6 1 24 0 26 11 C 22 6 10 6 5 11 Z" fill="#1B221E" />
                  <path d="M 15 2 C 19 0 23 3 21 7" fill="none" stroke="#DDF792" strokeWidth="1.6" strokeLinecap="round" />
                  <circle cx="19" cy="13" r="1.7" fill="#122019" />
                  <circle cx="13" cy="13" r="1.7" fill="#122019" />
                  <path d="M 13 17.5 Q 16.5 20.5 20 17.5" fill="none" stroke="#122019" strokeWidth="1.6" strokeLinecap="round" />
                </g>
              </svg>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
