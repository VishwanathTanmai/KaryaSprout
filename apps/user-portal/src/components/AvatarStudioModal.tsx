'use client';

import React, { useMemo, useState } from 'react';
import { X, Sparkles, Search, Check, Shuffle, Wand2 } from 'lucide-react';
import {
  AVATAR_CATALOG,
  AvatarGender,
  AvatarMotion,
  AvatarPreset3D,
  resolveAvatarForUser,
} from '@/lib/avatars';
import { AnimatedAvatar3D } from './AnimatedAvatar3D';

interface AvatarStudioModalProps {
  open: boolean;
  onClose: () => void;
  initialName?: string;
  initialGender?: string;
  initialSkills?: string[];
  selectedAvatarId?: string;
  selectedMotion?: AvatarMotion;
  onSelect?: (selection: { avatarId: string; gender: string; motion: AvatarMotion; preset: AvatarPreset3D }) => void;
}

const MOTION_OPTIONS: { id: AvatarMotion; label: string; emoji: string }[] = [
  { id: 'wave', label: 'Wave Hii!', emoji: '👋' },
  { id: 'jump', label: 'Jump', emoji: '🦘' },
  { id: 'dance', label: 'Dance', emoji: '🕺' },
  { id: 'celebrate', label: 'Celebrate', emoji: '🎉' },
  { id: 'float', label: 'Float', emoji: '🚀' },
  { id: 'type', label: 'Code', emoji: '⚡' },
];

export function AvatarStudioModal({
  open,
  onClose,
  initialName = '',
  initialGender = 'auto',
  initialSkills = [],
  selectedAvatarId = '',
  selectedMotion = 'wave',
  onSelect,
}: AvatarStudioModalProps) {
  const [nameInput, setNameInput] = useState(initialName);
  const [genderFilter, setGenderFilter] = useState<'all' | AvatarGender>('all');
  const [genGender, setGenGender] = useState<string>(initialGender || 'auto');
  const [motion, setMotion] = useState<AvatarMotion>(selectedMotion || 'wave');
  const [pickedId, setPickedId] = useState<string>(selectedAvatarId);
  const [query, setQuery] = useState('');

  const liveResolved = useMemo(
    () =>
      resolveAvatarForUser({
        name: nameInput || initialName || 'Builder',
        gender: genGender,
        skills: initialSkills,
        preferredAvatarId: pickedId || undefined,
        preferredMotion: motion,
      }),
    [nameInput, initialName, genGender, initialSkills, pickedId, motion]
  );

  const filteredAvatars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AVATAR_CATALOG.filter((a) => {
      if (genderFilter !== 'all' && a.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        a.label.toLowerCase().includes(q) ||
        a.archetype.toLowerCase().includes(q) ||
        a.domain.toLowerCase().includes(q) ||
        a.outfit.toLowerCase().includes(q) ||
        String(a.number) === q
      );
    });
  }, [genderFilter, query]);

  if (!open) return null;

  const handleAutoMatch = () => {
    setPickedId('');
  };

  const handleShuffle = () => {
    const pool = genderFilter === 'all' ? AVATAR_CATALOG : AVATAR_CATALOG.filter((a) => a.gender === genderFilter);
    const rand = pool[Math.floor(Math.random() * pool.length)];
    if (rand) {
      setPickedId(rand.id);
      setGenGender(rand.gender);
    }
  };

  const handleConfirm = () => {
    if (onSelect) {
      onSelect({
        avatarId: liveResolved.preset.id,
        gender: genGender === 'auto' ? liveResolved.inferredGender : genGender,
        motion,
        preset: liveResolved.preset,
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-[28px] bg-[var(--bg-ivory)] text-[var(--text-ink)] border border-[var(--border-subtle)] shadow-[0_24px_80px_rgba(0,0,0,0.35)] overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Premium Header (Pinned) */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <div className="min-w-0">
            <div className="ks-badge-lime inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide shadow-xs">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>50 Styled 3D Avatars · Real-Time Engine</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight mt-1.5 text-[var(--text-ink)] truncate">
              KaryaSprout 3D Avatar Studio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full ks-pill-surface flex items-center justify-center shrink-0 transition-transform hover:scale-105"
            aria-label="Close 3D Avatar Studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unified Smooth Scroll Body (Nothing ever squishes or clips on any laptop height!) */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden ks-scroll">
          {/* Elevated Hero Stage Preview Bar */}
          <div className="px-6 py-5 bg-[var(--surface-muted)] border-b border-[var(--border-subtle)] relative overflow-hidden">
          <div
            className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full opacity-25 blur-3xl"
            style={{
              background: `radial-gradient(circle, ${liveResolved.preset.auraFrom}, transparent 70%)`,
            }}
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-col lg:flex-row items-center gap-6">
            {/* 3D Spotlight Pedestal */}
            <div className="flex items-center gap-4 shrink-0">
              <div className="p-2.5 pt-4 rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-sm">
                <AnimatedAvatar3D
                  preset={liveResolved.preset}
                  name={nameInput || initialName || liveResolved.preset.label}
                  motion={motion}
                  size="lg"
                  showBubble
                />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#164C39] dark:text-[#8CE8B5]">
                  <span>Avatar #{String(liveResolved.preset.number).padStart(2, '0')}</span>
                  <span>·</span>
                  <span>{liveResolved.preset.gender}</span>
                </div>
                <div className="font-display text-xl font-extrabold text-[var(--text-ink)] leading-tight">
                  {liveResolved.preset.label}
                </div>
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  {liveResolved.preset.archetype}
                </div>
                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleAutoMatch}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ks-pill-surface text-xs font-semibold shadow-xs transition-all"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
                    Auto-Match Name
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ks-pill-surface text-xs font-semibold shadow-xs transition-all"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792]" />
                    Shuffle
                  </button>
                </div>
              </div>
            </div>

            {/* Real-Time Name, Gender & Motion Controls */}
            <div className="flex-1 w-full space-y-3 min-w-0">
              <div className="grid sm:grid-cols-12 gap-2.5">
                <input
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    setPickedId('');
                  }}
                  placeholder="Type any name (e.g., Ananya, Aarav, Alex)..."
                  className="sm:col-span-6 w-full h-11 px-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#164C39]/35"
                />
                <div className="sm:col-span-6 grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
                  {[
                    { id: 'auto', label: 'Auto' },
                    { id: 'female', label: 'Female' },
                    { id: 'male', label: 'Male' },
                    { id: 'neutral', label: 'Neutral' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setGenGender(g.id);
                        setPickedId('');
                        if (g.id !== 'auto') setGenderFilter(g.id as AvatarGender);
                      }}
                      className={`py-2 rounded-xl text-xs font-bold transition-all ${
                        genGender === g.id
                          ? 'ks-tab-active shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Motion Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[var(--text-muted)] mr-0.5">Animation:</span>
                {MOTION_OPTIONS.map((m) => {
                  const active = motion === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMotion(m.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                        active
                          ? 'ks-badge-lime shadow-sm scale-[1.03]'
                          : 'ks-pill-surface'
                      }`}
                    >
                      <span>{m.emoji}</span>
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

          {/* Category Tabs & Search Bar */}
          <div className="sticky top-0 z-20 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All 50 Styles' },
              { id: 'female', label: 'Female (20)' },
              { id: 'male', label: 'Male (20)' },
              { id: 'neutral', label: 'Neutral / Sci-Fi (10)' },
            ].map((tab) => {
              const active = genderFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGenderFilter(tab.id as any)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    active
                      ? 'ks-tab-active shadow-xs'
                      : 'ks-pill-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search AI, designer, hoodie, crown..."
              className="w-full h-10 pl-10 pr-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-xs text-[var(--text-ink)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#164C39]/35"
            />
          </div>
        </div>

          {/* 50-Avatar Grid */}
          <div className="p-5 sm:p-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filteredAvatars.map((av) => {
                const isSelected = liveResolved.preset.id === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => {
                      setPickedId(av.id);
                      setGenGender(av.gender);
                    }}
                    className={`group relative rounded-2xl p-4 pt-7 pb-4 min-h-[184px] text-center border transition-all duration-200 flex flex-col items-center justify-between min-w-0 ${
                      isSelected
                        ? 'bg-[var(--surface-card)] border-[#164C39] dark:border-[#DDF792] ring-2 ring-[#164C39]/30 dark:ring-[#DDF792]/35 shadow-lg -translate-y-0.5'
                        : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-[#164C39]/45 dark:hover:border-[#DDF792]/45 hover:shadow-md hover:-translate-y-0.5'
                    }`}
                  >
                    <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded-md bg-[var(--surface-muted)] text-[10px] font-mono font-bold text-[var(--text-muted)]">
                      #{String(av.number).padStart(2, '0')}
                    </span>
                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full ks-tab-active flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <div className="flex items-center justify-center my-1">
                      <AnimatedAvatar3D
                        preset={av}
                        motion={isSelected ? motion : av.defaultMotion}
                        size="md"
                        showBubble={false}
                        interactive={false}
                      />
                    </div>
                    <div className="w-full pt-1">
                      <div className="text-xs font-bold text-[var(--text-ink)] truncate w-full">
                        {av.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate w-full mt-0.5">
                        {av.archetype}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Premium Footer (Pinned) */}
        <div className="shrink-0 px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--surface-card)] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-muted)]">
            Showing <strong className="text-[var(--text-ink)]">{filteredAvatars.length}</strong> of 50 3D avatars · Click any character to preview live
          </p>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={onClose} className="ks-btn-secondary !min-h-[40px] px-5">
              Close
            </button>
            {onSelect && (
              <button type="button" onClick={handleConfirm} className="ks-btn-primary !min-h-[40px] px-5">
                Use #{String(liveResolved.preset.number).padStart(2, '0')} {liveResolved.preset.label}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
