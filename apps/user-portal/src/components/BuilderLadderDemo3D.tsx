'use client';

import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, Sparkles, ArrowRight, Code2, Flame, Award } from 'lucide-react';

interface DemoScene {
  id: number;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetSectionId: string;
  targetHref?: string;
}

const SCENES: DemoScene[] = [
  {
    id: 0,
    badge: '01 · CLIMB & SCORE',
    title: 'Builders climb the skill ladder & unlock their Resume Score',
    subtitle:
      'Upload your PDF/DOCX resume — our real-time 8-section engine parses your skills, projects & degree and generates your dancing 3D Avatar.',
    ctaLabel: 'Try Resume Scanner Now',
    targetSectionId: 'resume-score',
  },
  {
    id: 1,
    badge: '02 · CODE & BUILD',
    title: 'Ship real code, complete 30-min Ship Tests & build proof',
    subtitle:
      'No empty buzzwords — attach real GitHub links, prototypes, 30-second voice intros, and timed Ship Test solutions founders actually read.',
    ctaLabel: 'Explore Open Roles',
    targetSectionId: 'roles',
  },
  {
    id: 2,
    badge: '03 · POST & CONNECT',
    title: 'Post your builds live — founders react, comment & connect',
    subtitle:
      'Share screenshots & demos in Young Talent Posts. Founders react, comment, repost, and send direct Connect & Speak requests in real time.',
    ctaLabel: 'Open Young Talent Posts',
    targetSectionId: 'how-it-works',
    targetHref: '/student/posts',
  },
  {
    id: 3,
    badge: '04 · SLOT & E-SIGN OFFER',
    title: 'Pick a 1-click interview slot & digitally e-sign your offer',
    subtitle:
      'Zero ghosting. Book an open founder slot in one click, chat live with typing presence, and sign your branded offer with a verified digital signature.',
    ctaLabel: 'Launch Student Workspace',
    targetSectionId: 'roles',
    targetHref: '/student/discover',
  },
];

const SCENE_DURATION_MS = 6000;

export function BuilderLadderDemo3D({
  onNavigate,
}: {
  onNavigate?: (href: string) => void;
}) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [sceneProgress, setSceneProgress] = useState(0);
  const [tilt, setTilt] = useState({ rx: 4, ry: -4 });

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const dt = now - last;
      last = now;
      setSceneProgress((prev) => {
        const next = prev + (dt / SCENE_DURATION_MS) * 100;
        if (next >= 100) {
          setSceneIdx((idx) => (idx + 1) % SCENES.length);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const current = SCENES[sceneIdx];
  const totalPct = ((sceneIdx * 100 + sceneProgress) / (SCENES.length * 100)) * 100;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 10, ry: x * 12 });
  };

  const handleCta = () => {
    if (current.targetHref && onNavigate) {
      onNavigate(current.targetHref);
      return;
    }
    const el = document.getElementById(current.targetSectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="rounded-[28px] overflow-hidden border border-[#DDF792]/25 bg-[#091510] text-white shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
      {/* Top Player Bar (Video Chrome) */}
      <div className="px-5 py-3.5 border-b border-white/10 bg-[#0D1E17]/95 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F]" />
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DDF792]/15 border border-[#DDF792]/30 text-[#DDF792] text-[10px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3" /> How KaryaSprout Works · 3D Walkthrough
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#DDF792] text-[#122019] text-xs font-extrabold hover:bg-[#cef26c] transition-transform active:scale-95"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play 3D Demo'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSceneIdx(0);
              setSceneProgress(0);
              setPlaying(true);
            }}
            title="Restart Demo"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Animated Isometric Stage */}
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTilt({ rx: 4, ry: -4 })}
        className="relative h-[220px] sm:h-[400px] overflow-hidden select-none cursor-grab"
        style={{
          perspective: '1100px',
          background:
            'radial-gradient(circle at 50% 30%, rgba(36, 120, 90, 0.34) 0%, rgba(9, 21, 16, 0.96) 68%)',
        }}
      >
        {/* Subtle Isometric 3D Floor Grid */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(rgba(221,247,146,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(221,247,146,0.18) 1px, transparent 1px)',
            backgroundSize: '38px 38px',
            transform: 'perspective(600px) rotateX(62deg) translateY(90px) scale(1.4)',
            transformOrigin: '50% 80%',
          }}
        />

        {/* 3D Camera Container */}
        <div
          className="relative w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
          style={{
            transform: `rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(1)}deg)`,
            transformStyle: 'preserve-3d',
          }}
        >
          <svg
            viewBox="0 0 820 380"
            className="w-full h-full max-w-[820px] drop-shadow-[0_24px_38px_rgba(0,0,0,0.5)]"
            role="img"
            aria-label="3D animated walkthrough showing young builders climbing ladders, coding features, posting builds, and signing offers"
          >
            <defs>
              <linearGradient id="ksStageDeck" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1F5E47" />
                <stop offset="100%" stopColor="#0D281E" />
              </linearGradient>
              <linearGradient id="ksTowerGlow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DDF792" />
                <stop offset="100%" stopColor="#2A8A68" />
              </linearGradient>
              <linearGradient id="ksLadderRail" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F5FFD0" />
                <stop offset="100%" stopColor="#9ED466" />
              </linearGradient>
              <linearGradient id="ksScreenBg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#122C21" />
                <stop offset="100%" stopColor="#07130E" />
              </linearGradient>
            </defs>

            {/* Isometric Floating 3D Base Platforms (3-Tier Architecture!) */}
            {/* Ground Tier */}
            <g>
              <polygon points="410,335 720,250 410,168 100,250" fill="url(#ksStageDeck)" stroke="#DDF792" strokeOpacity="0.28" strokeWidth="1.5" />
              <polygon points="100,250 410,335 410,352 100,267" fill="#0B2219" />
              <polygon points="720,250 410,335 410,352 720,267" fill="#071812" />
            </g>

            {/* Mid Coding Platform */}
            <g>
              <polygon points="410,238 605,184 410,132 215,184" fill="#174937" stroke="#DDF792" strokeOpacity="0.4" strokeWidth="1.5" />
              <polygon points="215,184 410,238 410,252 215,198" fill="#0E3024" />
              <polygon points="605,184 410,238 410,252 605,198" fill="#092118" />
            </g>

            {/* Top Summit Launchpad */}
            <g>
              <polygon points="410,145 525,112 410,80 295,112" fill="#236E52" stroke="#DDF792" strokeOpacity="0.65" strokeWidth="1.8" />
              <polygon points="295,112 410,145 410,156 295,123" fill="#144432" />
              <polygon points="525,112 410,145 410,156 525,123" fill="#0D2F23" />
            </g>

            {/* LEFT 3D LADDER (Ground -> Mid Platform) */}
            <g stroke="url(#ksLadderRail)" strokeWidth="4" strokeLinecap="round">
              <line x1="205" y1="268" x2="262" y2="178" />
              <line x1="227" y1="274" x2="284" y2="184" />
              {[0, 1, 2, 3, 4, 5].map((r) => {
                const t = r / 5;
                const x1 = 205 + (262 - 205) * t;
                const y1 = 268 + (178 - 268) * t;
                return <line key={r} x1={x1} y1={y1} x2={x1 + 22} y2={y1 + 6} strokeWidth="2.8" />;
              })}
            </g>

            {/* RIGHT 3D LADDER (Mid Platform -> Top Summit) */}
            <g stroke="url(#ksLadderRail)" strokeWidth="4" strokeLinecap="round">
              <line x1="538" y1="186" x2="482" y2="104" />
              <line x1="560" y1="180" x2="504" y2="98" />
              {[0, 1, 2, 3, 4].map((r) => {
                const t = r / 4;
                const x1 = 538 + (482 - 538) * t;
                const y1 = 186 + (104 - 186) * t;
                return <line key={r} x1={x1} y1={y1} x2={x1 + 22} y2={y1 - 6} strokeWidth="2.8" />;
              })}
            </g>

            {/* ANIMATED CLIMBER #1 — Climbing the Left Ladder Carrying Skill Block! */}
            <g className={playing ? 'ks-ladder-climb-left' : ''}>
              <g transform="translate(222, 224)">
                {/* Floating Skill Cube Carried on Back */}
                <rect x="-18" y="-12" width="22" height="16" rx="4" fill="#DDF792" stroke="#122019" strokeWidth="1.5" />
                <text x="-7" y="-1" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#122019">
                  {sceneIdx === 0 ? 'PDF' : sceneIdx === 1 ? 'CODE' : sceneIdx === 2 ? 'POST' : 'SLOT'}
                </text>
                {/* Climber Torso */}
                <rect x="0" y="-4" width="14" height="18" rx="6" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="1.2" />
                {/* Animated Climbing Arms */}
                <path d="M 10 0 L 22 -12" stroke="#F2B88B" strokeWidth="3.8" strokeLinecap="round" className={playing ? 'ks-climb-arm' : ''} />
                <path d="M 4 2 L 16 -4" stroke="#F2B88B" strokeWidth="3.8" strokeLinecap="round" />
                {/* Climbing Legs */}
                <path d="M 4 14 L 1 26" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" className={playing ? 'ks-climb-leg' : ''} />
                <path d="M 10 14 L 15 22" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
                {/* Head */}
                <circle cx="7" cy="-12" r="7.5" fill="#F2B88B" stroke="#122019" strokeWidth="1.2" />
                <path d="M 0 -14 C 2 -22 14 -22 15 -14 Z" fill="#18221D" />
              </g>
            </g>

            {/* ANIMATED CLIMBER #2 — Climbing the Right Ladder to the Summit! */}
            <g className={playing ? 'ks-ladder-climb-right' : ''}>
              <g transform="translate(520, 146)">
                {/* Climber Torso */}
                <rect x="0" y="-4" width="14" height="18" rx="6" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.2" />
                <path d="M 2 0 L -10 -12" stroke="#D99B72" strokeWidth="3.8" strokeLinecap="round" className={playing ? 'ks-climb-arm' : ''} />
                <path d="M 10 2 L -2 -4" stroke="#D99B72" strokeWidth="3.8" strokeLinecap="round" />
                <path d="M 4 14 L 0 24" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" />
                <path d="M 10 14 L 14 25" stroke="#1E293B" strokeWidth="4" strokeLinecap="round" className={playing ? 'ks-climb-leg' : ''} />
                <circle cx="7" cy="-12" r="7.5" fill="#D99B72" stroke="#122019" strokeWidth="1.2" />
                <path d="M 0 -14 C 2 -22 14 -22 15 -14 Z" fill="#2A1D19" />
                {/* Carried Glowing Badge */}
                <circle cx="22" cy="-4" r="9" fill="#DDF792" stroke="#122019" strokeWidth="1.4" />
                <text x="22" y="-1" textAnchor="middle" fontSize="9">
                  {sceneIdx === 0 ? '⚡' : sceneIdx === 1 ? '💻' : sceneIdx === 2 ? '🔥' : '🏆'}
                </text>
              </g>
            </g>

            {/* CENTER CODING / FEATURE HOLOGRAM MONITOR ON MID PLATFORM */}
            <g transform="translate(318, 128)">
              {/* Holographic Monitor Frame */}
              <rect
                x="0"
                y="0"
                width="184"
                height="94"
                rx="14"
                fill="url(#ksScreenBg)"
                stroke="#DDF792"
                strokeWidth="2.2"
              />
              {/* Header Bar */}
              <rect x="10" y="10" width="164" height="16" rx="6" fill="#164C39" />
              <circle cx="20" cy="18" r="2.8" fill="#FF5F56" />
              <circle cx="29" cy="18" r="2.8" fill="#FFBD2E" />
              <circle cx="38" cy="18" r="2.8" fill="#DDF792" />
              <text x="108" y="21" textAnchor="middle" fontSize="8" fontWeight="800" fill="#DDF792">
                {sceneIdx === 0
                  ? 'RESUME SCORE · 92/100'
                  : sceneIdx === 1
                  ? 'SHIP TEST · LIVE IDE'
                  : sceneIdx === 2
                  ? 'YOUNG TALENT POSTS'
                  : 'VERIFIED OFFER LETTER'}
              </text>

              {/* Scene-Specific Dynamic 3D Animated Screen Content */}
              {sceneIdx === 0 && (
                <g transform="translate(14, 34)">
                  <rect x="0" y="0" width="156" height="10" rx="5" fill="#1E3B2E" />
                  <rect x="0" y="0" width="136" height="10" rx="5" fill="#DDF792" className={playing ? 'ks-bar-grow' : ''} />
                  <text x="0" y="24" fontSize="8.5" fontWeight="700" fill="#DDF792">✓ Skills · React, Next.js, AI</text>
                  <text x="0" y="37" fontSize="8.5" fontWeight="700" fill="#A7F3D0">✓ 3D Avatar Auto-Matched!</text>
                  <text x="0" y="50" fontSize="8.5" fontWeight="700" fill="#FFFFFF">✓ Ranked #1 on Leaderboard</text>
                </g>
              )}

              {sceneIdx === 1 && (
                <g transform="translate(14, 35)" fontFamily="monospace" fontSize="8.5">
                  <text x="0" y="8" fill="#DDF792" className={playing ? 'ks-code-line-1' : ''}>
                    const build = await ship();
                  </text>
                  <text x="0" y="22" fill="#86EFAC" className={playing ? 'ks-code-line-2' : ''}>
                    verifyStartup(&quot;instant&quot;);
                  </text>
                  <text x="0" y="36" fill="#93C5FD" className={playing ? 'ks-code-line-3' : ''}>
                    autoShortlist(score &gt;= 75);
                  </text>
                  <rect x="0" y="44" width="76" height="11" rx="5.5" fill="#DDF792" />
                  <text x="38" y="52" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#122019">
                    BUILD PASSED ✓
                  </text>
                </g>
              )}

              {sceneIdx === 2 && (
                <g transform="translate(14, 34)">
                  <rect x="0" y="0" width="156" height="24" rx="7" fill="#164C39" stroke="#DDF792" strokeOpacity="0.45" />
                  <text x="8" y="10" fontSize="8" fontWeight="800" fill="#DDF792">Built Real-Time AI App 🚀</text>
                  <text x="8" y="20" fontSize="7.2" fill="#E2E8F0">🔥 18  🚀 14  💡 11  👏 9</text>
                  <rect x="0" y="30" width="96" height="18" rx="9" fill="#DDF792" />
                  <text x="48" y="42" textAnchor="middle" fontSize="8" fontWeight="900" fill="#122019">
                    🤝 Connect &amp; Speak
                  </text>
                  <text x="104" y="42" fontSize="8" fontWeight="700" fill="#86EFAC">Live Chat!</text>
                </g>
              )}

              {sceneIdx === 3 && (
                <g transform="translate(14, 34)">
                  <rect x="0" y="0" width="156" height="22" rx="7" fill="#164C39" />
                  <text x="8" y="14" fontSize="8.5" fontWeight="800" fill="#DDF792">📅 Slot Booked · 1-Click Video</text>
                  <rect x="0" y="28" width="156" height="22" rx="7" fill="#DDF792" />
                  <text x="78" y="42" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#122019">
                    ✍️ Offer E-Signed · Verified ✓
                  </text>
                </g>
              )}
            </g>

            {/* CODER BUILDER #3 STANDING AT WORKBENCH ON GROUND RIGHT */}
            <g transform="translate(616, 212)" className={playing ? 'ks-builder-bob' : ''}>
              {/* Mini Laptop */}
              <polygon points="-24,18 -4,12 10,18 -10,24" fill="#DDF792" />
              <rect x="-22" y="4" width="16" height="12" rx="2" fill="#122019" stroke="#DDF792" strokeWidth="1.2" />
              {/* Builder Character */}
              <rect x="6" y="4" width="16" height="20" rx="7" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.2" />
              <circle cx="14" cy="-6" r="8" fill="#F2B88B" stroke="#122019" strokeWidth="1.2" />
              <path d="M 6 -8 C 8 -16 20 -16 22 -8 Z" fill="#18221D" />
              <path d="M 6 10 L -8 12" stroke="#F2B88B" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* TOP SUMMIT CELEBRATING BUILDER + FLOATING EMOJI BURSTS */}
            <g transform="translate(396, 62)" className={playing ? 'ks-builder-jump' : ''}>
              <rect x="4" y="12" width="20" height="24" rx="8" fill="#DDF792" stroke="#122019" strokeWidth="1.6" />
              <circle cx="14" cy="2" r="9.5" fill="#F2B88B" stroke="#122019" strokeWidth="1.4" />
              <path d="M 5 0 C 7 -9 21 -9 23 0 Z" fill="#18221D" />
              {/* Arms Raised in Victory */}
              <path d="M 4 16 L -8 4" stroke="#DDF792" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M 24 16 L 36 4" stroke="#DDF792" strokeWidth="4.2" strokeLinecap="round" />
              {/* Crown / Sprout Star */}
              <text x="14" y="-12" textAnchor="middle" fontSize="14">👑</text>
            </g>

            {/* Floating 3D Feature & Emoji Bubbles Orbiting the Tower */}
            <g className={playing ? 'ks-float-orb-1' : ''}>
              <rect x="74" y="84" width="124" height="32" rx="16" fill="#122019" fillOpacity="0.92" stroke="#DDF792" strokeOpacity="0.5" />
              <text x="136" y="104" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#DDF792">
                🚀 100% Free Unlimited
              </text>
            </g>
            <g className={playing ? 'ks-float-orb-2' : ''}>
              <rect x="612" y="68" width="136" height="32" rx="16" fill="#122019" fillOpacity="0.92" stroke="#DDF792" strokeOpacity="0.5" />
              <text x="680" y="88" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#FFFFFF">
                🔥 Instant Reactions
              </text>
            </g>
            <g className={playing ? 'ks-float-orb-3' : ''}>
              <rect x="64" y="290" width="144" height="30" rx="15" fill="#122019" fillOpacity="0.92" stroke="#24785A" />
              <text x="136" y="309" textAnchor="middle" fontSize="10" fontWeight="800" fill="#86EFAC">
                ⚡ Instant Live Updates
              </text>
            </g>
          </svg>
        </div>

        {/* Floating Live Caption Overlay inside Viewport (Desktop) */}
        <div className="hidden sm:flex absolute bottom-4 inset-x-6 flex-row items-end justify-between gap-3 pointer-events-none">
          <div className="pointer-events-auto max-w-xl p-3.5 rounded-2xl bg-[#0B1712]/88 border border-[#DDF792]/30 backdrop-blur-md">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#DDF792]">{current.badge}</div>
            <div className="font-display font-bold text-lg leading-snug mt-0.5 text-white">
              {current.title}
            </div>
            <p className="text-xs text-white/80 mt-1 leading-relaxed">{current.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleCta}
            className="pointer-events-auto shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#DDF792] text-[#122019] text-xs font-extrabold hover:bg-[#cef26c] shadow-lg transition-transform active:scale-95"
          >
            <span>{current.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile Caption Strip (Placed cleanly below 3D stage so animation is never covered) */}
      <div className="sm:hidden px-4 py-3.5 bg-[#0B1712] border-t border-white/10 space-y-2.5">
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#DDF792]">{current.badge}</div>
          <div className="font-display font-bold text-base leading-snug mt-0.5 text-white">{current.title}</div>
          <p className="text-xs text-white/80 mt-1 leading-relaxed">{current.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleCta}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#DDF792] text-[#122019] text-xs font-extrabold active:scale-95 transition-transform"
        >
          <span>{current.ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Smooth Continuous Video Timeline Scrubber & 4 Clickable Chapter Pills */}
      <div className="px-5 py-4 bg-[#0D1E17] border-t border-white/10 space-y-3">
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#24785A] via-[#86EFAC] to-[#DDF792] transition-[width] duration-75"
            style={{ width: `${totalPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {SCENES.map((sc, idx) => {
            const active = idx === sceneIdx;
            const icons = [Award, Code2, Flame, Sparkles];
            const Icon = icons[idx] || Sparkles;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setSceneIdx(idx);
                  setSceneProgress(0);
                }}
                className={`text-left px-3 py-2 rounded-2xl border transition-all flex items-center gap-2 ${
                  active
                    ? 'bg-[#DDF792] text-[#122019] border-[#DDF792] font-extrabold shadow-sm'
                    : 'bg-white/5 text-white/75 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] truncate">{sc.badge}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
