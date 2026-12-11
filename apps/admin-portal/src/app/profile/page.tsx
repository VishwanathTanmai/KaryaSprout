'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Save,
  CheckCircle2,
  Linkedin,
  Globe,
  Phone,
  MapPin,
  Briefcase,
  Building2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { adminFetch } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { AdminShell, Badge } from '@/components/AdminShell';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';
import { AvatarStudioModal } from '@/components/AvatarStudioModal';
import { resolveAvatarForUser, type AvatarMotion } from '@/lib/avatars';

export default function AdminProfilePage() {
  const { actor, refreshMe } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [posterTitle, setPosterTitle] = useState('');
  const [posterBio, setPosterBio] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [gender, setGender] = useState<string>('auto');
  const [avatarId, setAvatarId] = useState<string>('');
  const [avatarMotion, setAvatarMotion] = useState<AvatarMotion>('wave');
  const [orgs, setOrgs] = useState<any[]>([]);
  const [studioOpen, setStudioOpen] = useState(false);

  useEffect(() => {
    if (!actor) return;
    adminFetch<{ profile: any; organizations: any[] }>('/v1/profile/me')
      .then((res) => {
        const p = res.profile;
        if (p) {
          setFullName(p.full_name || '');
          setEmail(p.email || actor.email);
          setPosterTitle(p.poster_title || p.headline || '');
          setPosterBio(p.poster_bio || '');
          setMobileNumber(p.mobile_number || '');
          setCity(p.city || 'Hyderabad');
          setLinkedinUrl(p.linkedin_url || '');
          setPortfolioUrl(p.portfolio_url || '');
          setGender(p.gender && p.gender !== 'unspecified' ? p.gender : 'auto');
          setAvatarId(p.avatar_id || '');
          setAvatarMotion((p.avatar_motion as AvatarMotion) || 'wave');
        }
        setOrgs(res.organizations || []);
      })
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, [actor]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      await adminFetch('/v1/profile/me', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim(),
          headline: posterTitle.trim(),
          posterTitle: posterTitle.trim(),
          posterBio: posterBio.trim(),
          mobileNumber: mobileNumber.trim(),
          city: city.trim(),
          linkedinUrl: linkedinUrl.trim(),
          portfolioUrl: portfolioUrl.trim(),
          gender,
          avatarId: avatarId || undefined,
          avatarMotion,
        }),
      });
      await refreshMe();
      setMsg('Your Admin / Founder profile & 3D avatar have been saved!');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const resolved = resolveAvatarForUser({
    name: fullName || actor?.fullName || 'Founder',
    gender,
    headline: posterTitle || 'Founder',
    preferredAvatarId: avatarId || undefined,
    preferredMotion: avatarMotion,
  });

  return (
    <AdminShell
      title="My Profile"
      subtitle="Manage your hiring lead identity, signatory title for Offer Letters, LinkedIn, website, and animated 3D avatar."
    >
      {error && (
        <div className="mb-4 p-4 rounded-2xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-sm text-[#A6412C]">
          {error}
        </div>
      )}
      {msg && (
        <div className="mb-4 p-4 rounded-2xl ks-badge-lime text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {msg}
        </div>
      )}

      {loading ? (
        <div className="ks-card p-8 text-sm text-[var(--text-muted)]">Loading your profile...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-5xl">
          <form onSubmit={handleSave} className="lg:col-span-8 ks-card p-6 space-y-5">
            {/* Live 3D Avatar Identity Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#164C39]/10 via-[#DDF792]/25 to-[#818CF8]/10 border border-[var(--border-subtle)] flex flex-col sm:flex-row items-center gap-4">
              <AnimatedAvatar3D
                preset={resolved.preset}
                name={fullName || actor?.fullName || 'Admin'}
                motion={avatarMotion}
                size="md"
                showBubble
              />
              <div className="flex-1 min-w-0 w-full space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> #{String(resolved.preset.number).padStart(2, '0')} {resolved.preset.label}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">{email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStudioOpen(true)}
                    className="ks-badge-lime px-3 py-1.5 rounded-full text-xs font-bold"
                  >
                    Choose from 50 3D Avatars
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['auto', 'female', 'male', 'neutral'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        setGender(g);
                        setAvatarId('');
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                        gender === g
                          ? 'bg-[#164C39] text-white dark:bg-[#DDF792] dark:text-[#122019]'
                          : 'ks-pill-surface'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                  {(['wave', 'jump', 'dance', 'celebrate'] as AvatarMotion[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAvatarMotion(m)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        avatarMotion === m ? 'ks-badge-lime' : 'ks-pill-surface'
                      }`}
                    >
                      {m === 'wave' ? '👋 Hi' : m === 'jump' ? '🦘 Jump' : m === 'dance' ? '🕺 Dance' : '🎉 Party'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">Full Name (Used on Offer Letters)</label>
                <input
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Designation / Signatory Title</label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                  <input
                    value={posterTitle}
                    onChange={(e) => setPosterTitle(e.target.value)}
                    placeholder="e.g., Founder & CTO / Hiring Lead"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Mobile Number</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                  <input
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">City</label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">LinkedIn Profile URL</label>
                <div className="relative">
                  <Linkedin className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Company / Personal Website</label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://yourcompany.com"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">About the Hiring Lead / Job Poster</label>
                <textarea
                  rows={3}
                  value={posterBio}
                  onChange={(e) => setPosterBio(e.target.value)}
                  placeholder="Share what your team builds and how you mentor new hires..."
                  className="w-full p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)] text-sm"
                />
              </div>
            </div>

            <button type="submit" disabled={saving} className="ks-btn-primary">
              <Save className="w-4 h-4" /> {saving ? 'Saving Profile...' : 'Save My Profile'}
            </button>
          </form>

          {/* Linked Organizations & Security Quick Links */}
          <div className="lg:col-span-4 space-y-4">
            <div className="ks-card p-5 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> Connected Organizations
              </h2>
              {orgs.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No organization attached yet.</p>
              ) : (
                orgs.map((o) => (
                  <div key={o.id} className="p-3.5 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {o.logo_data_url ? (
                          <img src={o.logo_data_url} alt={o.name} className="w-9 h-9 rounded-lg object-contain bg-white p-1 border" />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-[#164C39] text-[#DDF792] font-bold text-xs flex items-center justify-center shrink-0">
                            {o.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">{o.name}</div>
                          <div className="text-[11px] text-[var(--text-muted)] capitalize">{o.member_role}</div>
                        </div>
                      </div>
                      <Badge status={o.verification_status} />
                    </div>
                    <Link href="/founder/company" className="text-xs font-bold text-[#164C39] dark:text-[#DDF792] hover:underline block">
                      Manage Company Logo &amp; Verification →
                    </Link>
                  </div>
                ))
              )}
            </div>

            <div className="ks-card p-5 space-y-2">
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#164C39] dark:text-[#DDF792]" /> Account Security
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Protect your hiring workspace and offer issuance with Two-Factor Authentication.
              </p>
              <Link href="/auth/two-factor" className="ks-btn-secondary w-full text-xs !min-h-[38px]">
                Open Two-Factor Auth Settings
              </Link>
            </div>
          </div>
        </div>
      )}

      <AvatarStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        initialName={fullName || actor?.fullName || ''}
        initialGender={gender}
        selectedAvatarId={avatarId}
        selectedMotion={avatarMotion}
        onSelect={(sel) => {
          setAvatarId(sel.avatarId);
          setGender(sel.gender);
          setAvatarMotion(sel.motion);
        }}
      />
    </AdminShell>
  );
}

