'use client';

import React, { useId, useMemo, useState } from 'react';
import {
  AvatarMotion,
  AvatarPreset3D,
  matchAvatarsFromResume,
  resolveAvatarForUser,
} from '@/lib/avatars';

interface AnimatedAvatar3DProps {
  name?: string;
  gender?: string;
  skills?: string[];
  degree?: string;
  headline?: string;
  summary?: string;
  experience?: string[];
  projects?: string[];
  achievements?: string[];
  certifications?: string[];
  score?: number;
  rank?: number;
  avatarId?: string | null;
  preset?: AvatarPreset3D;
  motion?: AvatarMotion | string | null;
  greeting?: string;
  showBubble?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 52,
  sm: 68,
  md: 92,
  lg: 124,
  xl: 158,
};

export function AnimatedAvatar3D({
  name,
  gender,
  skills,
  degree,
  headline,
  summary,
  experience,
  projects,
  achievements,
  certifications,
  score,
  rank,
  avatarId,
  preset: explicitPreset,
  motion: explicitMotion,
  greeting: explicitGreeting,
  showBubble = true,
  size = 'md',
  interactive = true,
  className = '',
}: AnimatedAvatar3DProps) {
  const uid = useId().replace(/:/g, '');
  const [clickBurst, setClickBurst] = useState(false);

  const resolved = useMemo(() => {
    if (explicitPreset) {
      const base = resolveAvatarForUser({
        name,
        gender: explicitPreset.gender,
        skills,
        degree,
        headline,
        score,
        rank,
        preferredAvatarId: explicitPreset.id,
        preferredMotion: explicitMotion || explicitPreset.defaultMotion,
      });
      return { ...base, preset: explicitPreset };
    }
    return matchAvatarsFromResume({
      name,
      gender,
      skills,
      degree,
      headline,
      summary,
      experience,
      projects,
      achievements,
      certifications,
      score,
      rank,
      preferredAvatarId: avatarId,
      preferredMotion: explicitMotion,
    }).primary;
  }, [
    explicitPreset,
    name,
    gender,
    skills,
    degree,
    headline,
    summary,
    experience,
    projects,
    achievements,
    certifications,
    score,
    rank,
    avatarId,
    explicitMotion,
  ]);

  const p = resolved.preset;
  const activeMotion: AvatarMotion = clickBurst ? 'celebrate' : resolved.motion;
  const bubbleText = clickBurst ? 'Hii!! 👋✨' : explicitGreeting || resolved.greeting;
  const px = SIZE_MAP[size];

  const triggerBurst = () => {
    if (!interactive) return;
    setClickBurst(true);
    window.setTimeout(() => setClickBurst(false), 1400);
  };

  const isJumping = activeMotion === 'jump' || activeMotion === 'celebrate';
  const isDancing = activeMotion === 'dance';
  const isWaving = activeMotion === 'wave';

  return (
    <div
      onClick={triggerBurst}
      title={interactive ? `${p.label} · ${p.archetype} (Click to say Hi!)` : p.label}
      className={`relative inline-flex flex-col items-center justify-center select-none ${
        interactive ? 'cursor-pointer group' : ''
      } ${className}`}
      style={{ width: px, height: px }}
    >
      {/* Floating Speech Bubble ("Hii!" / dynamic greeting) */}
      {showBubble && size !== 'xs' && (
        <div
          className="ks-av-bubble pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-full border border-[#164C39]/20 dark:border-[#DDF792]/30 bg-white dark:bg-[#1B2A22] px-2.5 py-0.5 text-[10px] font-extrabold text-[#122019] dark:text-[#F4F8F2] shadow-md transition-transform group-hover:scale-110"
        >
          {bubbleText}
        </div>
      )}

      {/* Main 3D Clay / Pixar-Chibi SVG Stage */}
      <svg
        viewBox="0 0 160 160"
        width={px}
        height={px}
        className="overflow-visible drop-shadow-[0_10px_14px_rgba(22,76,57,0.16)]"
        aria-label={`${name || p.label} animated 3D avatar`}
      >
        <defs>
          {/* 3D Soft Aura Pedestal */}
          <radialGradient id={`${uid}-aura`} cx="50%" cy="42%" r="55%">
            <stop offset="0%" stopColor={p.auraFrom} stopOpacity="0.42" />
            <stop offset="68%" stopColor={p.auraTo} stopOpacity="0.18" />
            <stop offset="100%" stopColor={p.auraTo} stopOpacity="0" />
          </radialGradient>

          {/* 3D Spherical Skin Lighting */}
          <radialGradient id={`${uid}-skin`} cx="36%" cy="28%" r="68%">
            <stop offset="0%" stopColor={p.skin.highlight} />
            <stop offset="56%" stopColor={p.skin.base} />
            <stop offset="100%" stopColor={p.skin.shadow} />
          </radialGradient>

          {/* 3D Glossy Hair Shading */}
          <linearGradient id={`${uid}-hair`} x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor={p.hairHighlight} />
            <stop offset="45%" stopColor={p.hairColor} />
            <stop offset="100%" stopColor={p.hairColor} />
          </linearGradient>

          {/* 3D Outfit Shading */}
          <linearGradient id={`${uid}-outfit`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor={p.outfitPrimary} />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0.92" />
          </linearGradient>

          <linearGradient id={`${uid}-outfit-main`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.outfitPrimary} />
            <stop offset="85%" stopColor={p.outfitPrimary} />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.4" />
          </linearGradient>

          {/* Holographic Visor Gradient */}
          <linearGradient id={`${uid}-visor`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#DDF792" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0.92" />
          </linearGradient>

          {/* Golden Crown Gradient */}
          <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#CA8A04" />
          </linearGradient>

          {/* 3D Glassy Specular Dome */}
          <radialGradient id={`${uid}-dome`} cx="35%" cy="25%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.35" />
          </radialGradient>

          <filter id={`${uid}-softshadow`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#0F172A" floodOpacity="0.22" />
          </filter>
        </defs>

        {/* Backdrop 3D Soft Glow Disc */}
        <circle cx="80" cy="82" r="68" fill={`url(#${uid}-aura)`} />
        <circle
          cx="80"
          cy="82"
          r="62"
          fill="none"
          stroke={p.auraFrom}
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Dynamic Ground Shadow */}
        <ellipse
          cx="80"
          cy="148"
          rx="32"
          ry="7"
          fill="#0F172A"
          opacity="0.24"
          className={isJumping || activeMotion === 'float' ? 'ks-av-shadow-bounce' : ''}
        />

        {/* Floating Motion Particles (music notes for dance, stars for celebrate, sparks for jump/type) */}
        {isDancing && (
          <g className="ks-av-spark" fontSize="14" fontWeight="bold" fill={p.auraFrom}>
            <text x="16" y="46">♪</text>
            <text x="132" y="38">♫</text>
          </g>
        )}
        {(activeMotion === 'celebrate' || clickBurst) && (
          <g className="ks-av-spark">
            <path d="M22 36 L25 28 L28 36 L36 39 L28 42 L25 50 L22 42 L14 39 Z" fill="#FACC15" />
            <path d="M134 26 L136 20 L138 26 L144 28 L138 30 L136 36 L134 30 L128 28 Z" fill="#34D399" />
            <circle cx="136" cy="58" r="3.2" fill="#F472B6" />
            <circle cx="24" cy="64" r="2.8" fill="#38BDF8" />
          </g>
        )}
        {(activeMotion === 'jump' || activeMotion === 'type') && !clickBurst && (
          <g className="ks-av-spark">
            <circle cx="22" cy="46" r="3.5" fill={p.auraFrom} />
            <circle cx="138" cy="42" r="3" fill={p.auraTo} />
          </g>
        )}

        {/* ==================== ANIMATED CHARACTER GROUP ==================== */}
        <g className={`ks-av-motion-${activeMotion}`}>
          {/* BACK HAIR LAYER (for long styles) */}
          {p.hairStyle === 'longWave' && (
            <path
              d="M40 58 C34 90 36 116 48 124 L112 124 C124 116 126 90 120 58 C116 32 44 32 40 58 Z"
              fill={`url(#${uid}-hair)`}
            />
          )}
          {p.hairStyle === 'fringeLong' && (
            <path
              d="M42 54 C38 88 38 118 50 124 L110 124 C122 118 122 88 118 54 C112 30 48 30 42 54 Z"
              fill={`url(#${uid}-hair)`}
            />
          )}
          {p.hairStyle === 'sleekBob' && (
            <path
              d="M42 54 C38 78 40 98 52 102 L108 102 C120 98 122 78 118 54 C114 32 46 32 42 54 Z"
              fill={`url(#${uid}-hair)`}
            />
          )}
          {p.hairStyle === 'highPonytail' && (
            <g>
              <path
                d="M98 30 C124 22 138 56 124 88 C118 98 110 88 112 72 C114 56 106 46 96 42 Z"
                fill={`url(#${uid}-hair)`}
              />
              <circle cx="101" cy="36" r="5" fill={p.outfitAccent} />
            </g>
          )}
          {p.hairStyle === 'twinBuns' && (
            <g>
              <circle cx="44" cy="34" r="14" fill={`url(#${uid}-hair)`} />
              <circle cx="116" cy="34" r="14" fill={`url(#${uid}-hair)`} />
              <circle cx="40" cy="30" r="4" fill="#FFFFFF" opacity="0.18" />
              <circle cx="112" cy="30" r="4" fill="#FFFFFF" opacity="0.18" />
            </g>
          )}
          {p.hairStyle === 'braidSide' && (
            <g fill={`url(#${uid}-hair)`}>
              <path d="M44 52 C40 78 44 102 52 106 L108 106 C116 102 120 78 116 52 Z" />
              <circle cx="113" cy="96" r="7" />
              <circle cx="115" cy="107" r="6.5" />
              <circle cx="113" cy="117" r="5.5" />
              <circle cx="112" cy="123" r="3" fill={p.outfitAccent} />
            </g>
          )}
          {p.hairStyle === 'curlyPuff' && (
            <g fill={`url(#${uid}-hair)`}>
              <circle cx="46" cy="48" r="18" />
              <circle cx="114" cy="48" r="18" />
              <circle cx="62" cy="32" r="18" />
              <circle cx="98" cy="32" r="18" />
              <circle cx="80" cy="27" r="19" />
              <circle cx="42" cy="68" r="14" />
              <circle cx="118" cy="68" r="14" />
            </g>
          )}
          {p.hairStyle === 'hijabWrap' && (
            <path
              d="M38 62 C38 30 60 22 80 22 C100 22 122 30 122 62 C122 96 114 114 96 122 L64 122 C46 114 38 96 38 62 Z"
              fill={`url(#${uid}-hair)`}
            />
          )}
          {p.hairStyle === 'shagWave' && (
            <path
              d="M40 58 C34 80 42 100 50 102 L110 102 C118 100 126 80 120 58 C114 28 46 28 40 58 Z"
              fill={`url(#${uid}-hair)`}
            />
          )}

          {/* ==================== 3D LEGS / SHOES ==================== */}
          <g>
            <rect x="63" y="130" width="12" height="14" rx="6" fill="#1E293B" />
            <rect x="85" y="130" width="12" height="14" rx="6" fill="#1E293B" />
            <ellipse cx="68" cy="143" rx="8" ry="4.5" fill={p.outfitAccent} />
            <ellipse cx="92" cy="143" rx="8" ry="4.5" fill={p.outfitAccent} />
          </g>

          {/* ==================== ARTICULATED LEFT ARM ==================== */}
          <g
            className={
              activeMotion === 'celebrate' || clickBurst || activeMotion === 'jump'
                ? 'ks-av-arm-celebrate-l'
                : isDancing
                  ? 'ks-av-arm-dance-l'
                  : ''
            }
          >
            <path
              d="M54 102 C42 108 38 118 44 125"
              stroke={p.outfitPrimary}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="44" cy="126" r="6.5" fill={`url(#${uid}-skin)`} />
          </g>

          {/* ==================== ARTICULATED RIGHT ARM (WAVES "HII!") ==================== */}
          <g
            className={
              isWaving
                ? 'ks-av-arm-wave'
                : activeMotion === 'celebrate' || clickBurst || activeMotion === 'jump'
                  ? 'ks-av-arm-celebrate-r'
                  : isDancing
                    ? 'ks-av-arm-dance-r'
                    : ''
            }
          >
            {isWaving ? (
              <>
                <path
                  d="M106 102 C120 96 128 82 126 68"
                  stroke={p.outfitPrimary}
                  strokeWidth="12"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Waving 3D Hand */}
                <circle cx="126" cy="64" r="7.5" fill={`url(#${uid}-skin)`} />
                <path d="M122 57 L120 51 M126 56 L126 49 M130 58 L133 52" stroke={p.skin.base} strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path
                  d="M106 102 C118 108 122 118 116 125"
                  stroke={p.outfitPrimary}
                  strokeWidth="12"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="116" cy="126" r="6.5" fill={`url(#${uid}-skin)`} />
              </>
            )}
          </g>

          {/* ==================== 3D TORSO & OUTFITS ==================== */}
          <g filter={`url(#${uid}-softshadow)`}>
            {/* Base 3D Rounded Body */}
            <path
              d="M54 104 C54 94 64 90 80 90 C96 90 106 94 106 104 L109 130 C109 136 102 138 80 138 C58 138 51 136 51 130 Z"
              fill={p.outfitPrimary}
            />
            {/* Soft 3D torso specular highlight */}
            <ellipse cx="68" cy="108" rx="10" ry="14" fill="#FFFFFF" opacity="0.14" />

            {/* Outfit-specific details */}
            {p.outfit === 'hoodie' && (
              <g>
                <path d="M67 92 Q80 102 93 92" fill="none" stroke={p.outfitAccent} strokeWidth="3.5" strokeLinecap="round" />
                <line x1="74" y1="98" x2="73" y2="112" stroke={p.outfitAccent} strokeWidth="2.2" strokeLinecap="round" />
                <line x1="86" y1="98" x2="87" y2="112" stroke={p.outfitAccent} strokeWidth="2.2" strokeLinecap="round" />
                <rect x="65" y="118" width="30" height="12" rx="6" fill="#000000" opacity="0.14" />
              </g>
            )}
            {p.outfit === 'blazer' && (
              <g>
                <path d="M72 91 L80 112 L88 91 Z" fill="#FFFFFF" />
                <path d="M77 95 L80 112 L83 95 Z" fill={p.outfitAccent} />
                <path d="M64 92 L76 112 L68 114 Z" fill="#000000" opacity="0.18" />
                <path d="M96 92 L84 112 L92 114 Z" fill="#000000" opacity="0.18" />
              </g>
            )}
            {p.outfit === 'varsity' && (
              <g>
                <line x1="80" y1="92" x2="80" y2="136" stroke={p.outfitAccent} strokeWidth="2.5" />
                <circle cx="92" cy="108" r="5" fill={p.outfitAccent} />
                <text x="89.5" y="110.5" fontSize="7" fontWeight="bold" fill="#1C2720">K</text>
              </g>
            )}
            {p.outfit === 'kurta' && (
              <g>
                <rect x="77" y="92" width="6" height="22" rx="3" fill={p.outfitAccent} />
                <circle cx="80" cy="98" r="1.4" fill={p.outfitPrimary} />
                <circle cx="80" cy="104" r="1.4" fill={p.outfitPrimary} />
                <circle cx="80" cy="110" r="1.4" fill={p.outfitPrimary} />
              </g>
            )}
            {p.outfit === 'turtleneck' && (
              <rect x="70" y="85" width="20" height="11" rx="5" fill={p.outfitPrimary} stroke={p.outfitAccent} strokeWidth="1.5" />
            )}
            {p.outfit === 'cyberJacket' && (
              <g>
                <path d="M60 96 L74 112 L74 134 M100 96 L86 112 L86 134" stroke={p.outfitAccent} strokeWidth="2.2" fill="none" />
                <circle cx="80" cy="112" r="4" fill={p.outfitAccent} />
              </g>
            )}
            {p.outfit === 'overalls' && (
              <g>
                <rect x="64" y="92" width="7" height="20" rx="2" fill={p.outfitAccent} />
                <rect x="89" y="92" width="7" height="20" rx="2" fill={p.outfitAccent} />
                <rect x="62" y="110" width="36" height="26" rx="6" fill={p.outfitAccent} opacity="0.88" />
                <circle cx="67.5" cy="113" r="2.2" fill={p.outfitPrimary} />
                <circle cx="92.5" cy="113" r="2.2" fill={p.outfitPrimary} />
              </g>
            )}
            {p.outfit === 'tee' && (
              <g>
                <path d="M70 91 Q80 99 90 91" fill="none" stroke={p.outfitAccent} strokeWidth="3" />
                <path d="M76 110 L80 103 L84 110 L81 110 L83 117 L77 110 Z" fill={p.outfitAccent} />
              </g>
            )}

            {/* Star Pin Accessory */}
            {p.accessory === 'starPin' && (
              <path
                d="M93 102 L94.8 106 L99 106.5 L95.8 109.2 L96.8 113.2 L93 111 L89.2 113.2 L90.2 109.2 L87 106.5 L91.2 106 Z"
                fill="#FACC15"
              />
            )}
          </g>

          {/* 3D Neck */}
          <rect x="73" y="82" width="14" height="14" rx="6" fill={p.skin.shadow} />

          {/* ==================== 3D HEAD & EARS ==================== */}
          <g filter={`url(#${uid}-softshadow)`}>
            {/* Ears */}
            {p.hairStyle !== 'hijabWrap' && (
              <>
                <circle cx="48" cy="68" r="7.5" fill={`url(#${uid}-skin)`} />
                <circle cx="112" cy="68" r="7.5" fill={`url(#${uid}-skin)`} />
                {p.accessory === 'earrings' && (
                  <>
                    <circle cx="48" cy="76" r="3.2" fill="#FACC15" />
                    <circle cx="112" cy="76" r="3.2" fill="#FACC15" />
                  </>
                )}
              </>
            )}

            {/* Main 3D Rounded Head */}
            <rect x="49" y="34" width="62" height="58" rx="28" fill={`url(#${uid}-skin)`} />
            {/* Forehead 3D Gloss Highlight */}
            <ellipse cx="67" cy="48" rx="11" ry="6" fill="#FFFFFF" opacity="0.22" transform="rotate(-14 67 48)" />

            {/* Soft Rosy Cheeks */}
            <ellipse
              cx="60"
              cy="74"
              rx="6"
              ry="3.2"
              fill="#FB7185"
              opacity={p.accessory === 'blush' ? 0.55 : 0.25}
            />
            <ellipse
              cx="100"
              cy="74"
              rx="6"
              ry="3.2"
              fill="#FB7185"
              opacity={p.accessory === 'blush' ? 0.55 : 0.25}
            />

            {/* ==================== EYES (WITH BLINK & 3D CATCHLIGHTS) ==================== */}
            <g className="ks-av-eyes">
              {/* Eyebrows */}
              <path d="M60 57 Q66 53.5 72 56.5" stroke={p.hairColor} strokeWidth="2.6" strokeLinecap="round" fill="none" />
              <path d="M88 56.5 Q94 53.5 100 57" stroke={p.hairColor} strokeWidth="2.6" strokeLinecap="round" fill="none" />

              {/* Left Eye */}
              <ellipse cx="67" cy="66" rx="5.2" ry="6" fill={p.eyeColor} />
              <circle cx="65.2" cy="63.8" r="2" fill="#FFFFFF" />
              <circle cx="68.5" cy="67.5" r="0.9" fill="#FFFFFF" opacity="0.8" />

              {/* Right Eye (or Wink!) */}
              {p.expression === 'wink' ? (
                <path d="M88 66 Q93 61 98 66" stroke={p.eyeColor} strokeWidth="3" strokeLinecap="round" fill="none" />
              ) : (
                <>
                  <ellipse cx="93" cy="66" rx="5.2" ry="6" fill={p.eyeColor} />
                  <circle cx="91.2" cy="63.8" r="2" fill="#FFFFFF" />
                  <circle cx="94.5" cy="67.5" r="0.9" fill="#FFFFFF" opacity="0.8" />
                </>
              )}
            </g>

            {/* Cute 3D Nose */}
            <path d="M78.5 71 Q80 73.5 81.5 71" stroke={p.skin.shadow} strokeWidth="2" strokeLinecap="round" fill="none" />

            {/* Facial Hair (Beard / Mustache) */}
            {p.accessory === 'beard' && (
              <path
                d="M53 74 C53 91 66 96 80 96 C94 96 107 91 107 74 C103 82 92 85 80 85 C68 85 57 82 53 74 Z"
                fill={`url(#${uid}-hair)`}
                opacity="0.92"
              />
            )}
            {p.accessory === 'mustache' && (
              <path
                d="M71 78 Q76 74 80 77 Q84 74 89 78 Q84 80 80 79 Q76 80 71 78 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}

            {/* Expressive Mouth */}
            {p.expression === 'grin' || p.expression === 'joy' || clickBurst ? (
              <g>
                <path d="M71 78 Q80 88 89 78 Z" fill="#7F1D1D" />
                <path d="M73 78.5 L87 78.5 L85 81.5 L75 81.5 Z" fill="#FFFFFF" />
              </g>
            ) : p.expression === 'cool' ? (
              <path d="M73 80 Q82 83 89 78" stroke="#451A03" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            ) : (
              <path d="M72 78 Q80 85 88 78" stroke="#451A03" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            )}

            {/* ==================== FRONT HAIR & HEADGEAR (20 STYLES) ==================== */}
            {(p.hairStyle === 'longWave' || p.hairStyle === 'sleekBob' || p.hairStyle === 'braidSide') && (
              <path
                d="M48 56 C48 34 62 28 80 28 C98 28 112 34 112 56 C103 44 90 42 80 46 C70 42 57 44 48 56 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'fringeLong' && (
              <path
                d="M48 55 C48 32 62 28 80 28 C98 28 112 32 112 55 L103 49 L97 54 L88 47 L80 53 L71 47 L63 54 L56 49 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {(p.hairStyle === 'highPonytail' || p.hairStyle === 'twinBuns') && (
              <path
                d="M48 55 C49 32 64 28 80 28 C96 28 111 32 112 55 C102 42 90 40 80 42 C70 40 58 42 48 55 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'curlyPuff' && (
              <path
                d="M49 52 C52 38 66 34 80 37 C94 34 108 38 111 52 C100 44 90 43 80 45 C70 43 60 44 49 52 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'hijabWrap' && (
              <path
                d="M47 64 C47 40 62 31 80 31 C98 31 113 40 113 64 C113 48 100 41 80 41 C60 41 47 48 47 64 Z"
                fill={p.hairHighlight}
                opacity="0.85"
              />
            )}
            {p.hairStyle === 'spikyFade' && (
              <path
                d="M49 54 C49 38 56 30 62 32 L68 22 L75 30 L83 20 L89 29 L98 24 L102 33 C109 35 111 43 111 54 C103 44 92 42 80 42 C68 42 57 44 49 54 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'pompadour' && (
              <path
                d="M49 54 C46 34 62 20 86 22 C106 24 114 36 111 54 C102 42 88 38 72 42 C60 44 54 48 49 54 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'curlyShort' && (
              <g fill={`url(#${uid}-hair)`}>
                <circle cx="58" cy="40" r="10" />
                <circle cx="71" cy="34" r="11" />
                <circle cx="86" cy="34" r="11" />
                <circle cx="100" cy="40" r="10" />
                <circle cx="52" cy="49" r="7" />
                <circle cx="108" cy="49" r="7" />
              </g>
            )}
            {p.hairStyle === 'messyFringe' && (
              <path
                d="M48 56 C48 34 62 26 80 26 C98 26 112 34 112 56 L104 45 L95 54 L86 44 L76 53 L66 44 L56 52 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'sidePart' && (
              <path
                d="M49 54 C49 34 62 28 80 28 C98 28 111 34 111 54 C102 44 92 40 70 44 C60 46 54 49 49 54 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'buzzFade' && (
              <path
                d="M50 50 C52 34 64 30 80 30 C96 30 108 34 110 50 C100 41 90 39 80 39 C70 39 60 41 50 50 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'turbanWrap' && (
              <g>
                <path
                  d="M44 54 C44 26 62 18 80 18 C98 18 116 26 116 54 C102 45 90 44 80 47 C70 44 58 45 44 54 Z"
                  fill={`url(#${uid}-hair)`}
                />
                <path d="M52 38 Q80 24 108 38" stroke={p.hairHighlight} strokeWidth="3.5" fill="none" opacity="0.7" />
                <circle cx="80" cy="34" r="4" fill="#FACC15" />
              </g>
            )}
            {p.hairStyle === 'undercut' && (
              <path
                d="M52 50 C50 30 68 22 92 26 C108 29 112 39 109 51 C98 41 84 38 66 44 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'shagWave' && (
              <path
                d="M46 56 C46 32 62 26 80 26 C98 26 114 32 114 56 C104 45 92 42 80 47 C68 42 56 45 46 56 Z"
                fill={`url(#${uid}-hair)`}
              />
            )}
            {p.hairStyle === 'beanieHair' && (
              <g>
                <path
                  d="M46 52 C48 26 62 20 80 20 C98 20 112 26 114 52 Z"
                  fill={p.outfitPrimary}
                />
                <rect x="44" y="44" width="72" height="11" rx="5.5" fill={p.outfitAccent} />
                <circle cx="80" cy="18" r="6" fill={p.outfitAccent} />
              </g>
            )}
            {p.hairStyle === 'capHair' && (
              <g>
                <path d="M47 49 C49 27 64 22 80 22 C96 22 111 27 113 49 Z" fill={p.outfitPrimary} />
                <path d="M46 46 Q82 38 124 49 Q94 53 46 49 Z" fill={p.outfitAccent} />
              </g>
            )}
            {p.hairStyle === 'astroDome' && (
              <circle
                cx="80"
                cy="62"
                r="40"
                fill={`url(#${uid}-dome)`}
                stroke="#E0F2FE"
                strokeWidth="2.5"
                opacity="0.92"
              />
            )}

            {/* ==================== GLASSES / VISOR / HEADPHONES / CROWN / GRAD CAP ==================== */}
            {p.accessory === 'glassesRound' && (
              <g stroke="#1C2720" strokeWidth="2.4" fill="#FFFFFF" fillOpacity="0.16">
                <circle cx="67" cy="66" r="9.5" />
                <circle cx="93" cy="66" r="9.5" />
                <line x1="76.5" y1="66" x2="83.5" y2="66" />
              </g>
            )}
            {p.accessory === 'glassesSquare' && (
              <g stroke="#1E293B" strokeWidth="2.4" fill="#38BDF8" fillOpacity="0.12">
                <rect x="56" y="58" width="21" height="15" rx="4" />
                <rect x="83" y="58" width="21" height="15" rx="4" />
                <line x1="77" y1="65" x2="83" y2="65" />
              </g>
            )}
            {p.accessory === 'visor' && (
              <g>
                <rect x="52" y="57" width="56" height="16" rx="8" fill={`url(#${uid}-visor)`} stroke="#FFFFFF" strokeWidth="1.5" />
                <line x1="59" y1="62" x2="74" y2="62" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
              </g>
            )}
            {p.accessory === 'headphones' && (
              <g>
                <path d="M44 65 C44 26 116 26 116 65" fill="none" stroke="#1E293B" strokeWidth="5.5" strokeLinecap="round" />
                <rect x="39" y="56" width="10" height="22" rx="5" fill={p.outfitAccent} stroke="#1E293B" strokeWidth="2" />
                <rect x="111" y="56" width="10" height="22" rx="5" fill={p.outfitAccent} stroke="#1E293B" strokeWidth="2" />
              </g>
            )}
            {p.accessory === 'crown' && (
              <g>
                <path
                  d="M60 32 L64 16 L74 24 L80 12 L86 24 L96 16 L100 32 Z"
                  fill={`url(#${uid}-gold)`}
                  stroke="#92400E"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <circle cx="80" cy="24" r="2.2" fill="#EC4899" />
              </g>
            )}
            {p.accessory === 'gradCap' && (
              <g>
                <polygon points="80,12 114,25 80,37 46,25" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
                <path d="M62 31 L62 39 Q80 44 98 39 L98 31" fill="#0F172A" />
                <line x1="108" y1="27" x2="112" y2="45" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
                <circle cx="112" cy="46" r="3" fill="#FACC15" />
              </g>
            )}
          </g>
        </g>
      </svg>
    </div>
  );
}

