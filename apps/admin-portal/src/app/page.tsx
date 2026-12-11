'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Sprout,
  Building2,
  GraduationCap,
  Lock,
  ArrowRight,
  ExternalLink,
  Mail,
  User as UserIcon,
  KeyRound,
  Eye,
  EyeOff,
  Linkedin,
  Globe,
  Briefcase,
  MapPin,
  ShieldCheck,
  Sparkles,
  Flame,
  CalendarClock,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Zap,
  Users,
} from 'lucide-react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendSignInLinkToEmail,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';
import { syncAdminPortalUserDoc } from '@/lib/firestore-sync';
import { adminFetch, USER_PORTAL_URL } from '@/lib/api';
import { useAdminAuth } from '@/components/AdminAuthProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { AnimatedAvatar3D } from '@/components/AnimatedAvatar3D';
import { SiteFooter } from '@/components/SiteFooter';
import { Spatial3DCard } from '@/components/Spatial3DCard';
import { Hero3DParallax } from '@/components/Hero3DParallax';
import { RocketHeroScrollGuide } from '@/components/RocketHeroScrollGuide';
import { Reveal3D } from '@/components/Reveal3D';

const PARTNER_MARQUEE = [
  '⚡ Automated Company Background Verification',
  '🚀 Instant Verified Job & Internship Publishing',
  '🤖 Real-Time Auto-Shortlist & Welcome Automations',
  '🎥 Live Founder Office Hours with Auto-Waitlist',
  '📄 Logo-Branded & Custom PDF Offer Letters',
  '💬 Live Candidate Chat & Meeting Invite Cards',
  '🛡️ Zero-Fee Anti-Scam Shield',
  '🎓 Verified College Cohort Tracking',
];

const PARTNER_CAPABILITIES = [
  {
    step: '01',
    icon: ShieldCheck,
    badge: 'Automated Trust',
    title: 'Instant Organization Verification',
    desc: 'Every startup and institute is verified once at registration via official email, live website, and founder LinkedIn checks — unlocking immediate publishing for every role thereafter.',
    highlights: ['Automated domain & website audit', 'Zero-fee anti-scam verification badge', 'Publish unlimited roles immediately after approval'],
  },
  {
    step: '02',
    icon: Users,
    badge: 'Proof-of-Work ATS',
    title: 'Builder Pipeline, Blind Mode & Team Compare',
    desc: 'Inspect structured 8-section Builder Scores, live portfolios, downloadable resumes, 30-second voice intros, and timed Ship Tests side-by-side with your team.',
    highlights: ['Blind Hiring toggle hides names & colleges', 'Side-by-side candidate matrix & team voting', 'Downloadable full resume + verified links'],
  },
  {
    step: '03',
    icon: Flame,
    badge: 'Reverse Recruiting',
    title: 'Young Talent Posts & Builder Leaderboard',
    desc: 'Discover ambitious students before they even apply. Browse live shipped projects on Posts, react, comment, share with teammates, or send a 1-click Invite to Apply or Direct Connect.',
    highlights: ['React, comment, repost & share in inbox', 'Direct Connect opens instant founder chat', 'Invite to Apply auto-shares candidate resume'],
  },
  {
    step: '04',
    icon: CalendarClock,
    badge: 'Zero Back-and-Forth',
    title: '1-Click Interview Slots & Live Office Hours',
    desc: 'Publish available interview times so shortlisted candidates self-book in one click. Host live Founder Office Hours with automatic RSVP waitlists and interactive inbox meeting cards.',
    highlights: ['Self-service candidate interview slot booking', 'Live Founder Office Hours with auto-waitlist', 'Instant real-time chat with typing presence'],
  },
  {
    step: '05',
    icon: Award,
    badge: 'Formal Closing',
    title: 'Logo-Branded Offer Letters & Digital E-Sign',
    desc: 'Upload your company logo to generate structured INR offer letters on the spot — or upload your own custom PDF offer. Candidates review and digitally e-sign right inside KaryaSprout.',
    highlights: ['Auto-generated logo-branded offer letters', 'Direct custom PDF offer upload option', 'Verifiable candidate digital e-signature trail'],
  },
  {
    step: '06',
    icon: BarChart3,
    badge: 'Always-On Ops',
    title: 'Built-In Automations, Careers Page & Funnel',
    desc: 'Turn on automatic welcome messages, Builder Score shortlisting, and follow-up nudges. Launch a free branded Startup Careers Page & embeddable widget while watching live funnel conversion.',
    highlights: ['Auto-shortlist & instant applicant welcome', 'Free public Careers Page + embeddable widget', 'Live stage-by-stage hiring funnel analytics'],
  },
];

const PARTNER_WORKFLOW = [
  {
    num: '01',
    title: 'Register & Auto-Verify',
    desc: 'Enter your official work or college email, website, LinkedIn, and organization overview. Automated verification approves genuine partners quickly.',
  },
  {
    num: '02',
    title: 'Publish Unlimited Roles',
    desc: 'Post paid internships or full-time startup jobs with transparent INR ranges, custom cities, work modes, and optional timed Ship Tests.',
  },
  {
    num: '03',
    title: 'Scout, Automate & Meet',
    desc: 'Let automations shortlist top Builder Scores, scout standout creators in Young Talent Posts, open 1-click interview slots, and chat live.',
  },
  {
    num: '04',
    title: 'Send Offer & E-Sign',
    desc: 'Issue a logo-branded or custom PDF offer letter straight to the candidate portal for fast digital e-signature and onboarding readiness.',
  },
];

const PARTNER_FAQS = [
  {
    q: 'How does startup and college verification work?',
    a: 'Verification happens once when you register your organization. We send a verification link to your official email and run an automated website and background check. Once verified, every role you publish goes live immediately without waiting in manual queues.',
  },
  {
    q: 'Are there any limits on active roles, hiring team seats, or campus batches?',
    a: 'No. All partner accounts currently include unlimited active internship and job listings, unlimited hiring team seats, unlimited campus cohorts, built-in automations, and a free Startup Careers Page with zero fees.',
  },
  {
    q: 'How do candidates demonstrate proof of work beyond a standard PDF resume?',
    a: 'Every candidate profile parses 8 structured resume sections into a live Builder Score, pairs it with verified portfolio and LinkedIn links, supports an optional 30-second voice pitch, showcases live builds on Young Talent Posts, and lets you attach timed Ship Tests to any role.',
  },
  {
    q: 'Can our hiring team schedule interviews and issue formal offer letters here?',
    a: 'Yes. You can publish 1-click interview slots, send live meeting invite cards directly into the candidate Inbox, chat in real time, and issue either a logo-branded generated offer letter or an uploaded PDF offer that candidates digitally e-sign.',
  },
  {
    q: 'How do Colleges and Placement Cells use the Partner Console?',
    a: 'Colleges register under the College / Institute track using their official website and email. Placement coordinators receive a dedicated Campus Console to generate verified student batch invite codes, curate vetted startup openings, and track consented placement outcomes.',
  },
];

export default function AdminPortalEntryPage() {
  const router = useRouter();
  const { actor, loginWithToken } = useAdminAuth();

  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'emaillink'>('signup');
  const [roleChoice, setRoleChoice] = useState<'founder' | 'campus_admin'>('founder');
  const [faqOpen, setFaqOpen] = useState<number | null>(0);

  // Rich Company / College & Job Poster Fields
  const [orgName, setOrgName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [orgAbout, setOrgAbout] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [fullName, setFullName] = useState('');
  const [posterTitle, setPosterTitle] = useState('');
  const [posterBio, setPosterBio] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');

  // Credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const routeByRole = (loggedInActor: any) => {
    if (loggedInActor?.memberships?.some((m: any) => m.orgType === 'startup')) router.push('/founder/pipeline');
    else if (loggedInActor?.memberships?.some((m: any) => m.orgType === 'college')) router.push('/campus');
    else router.push('/founder/pipeline');
  };

  const completeFirebaseSignIn = async (
    fbUser: import('firebase/auth').User,
    displayNameOverride?: string,
    redirectOverride?: string,
    includeOrgProfile = false
  ) => {
    try {
      await syncAdminPortalUserDoc(fbUser, 'founder', displayNameOverride);
    } catch (fsErr) {
      console.warn('[Firestore admin user sync warning]', fsErr);
    }
    const idToken = await fbUser.getIdToken();
    const res = await adminFetch<{ token: string; requiresStaffMfa?: boolean }>('/v1/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({
        idToken,
        role: roleChoice,
        fullName: displayNameOverride || fbUser.displayName || undefined,
        ...(includeOrgProfile
          ? {
              organizationName: orgName.trim() || undefined,
              orgAbout: orgAbout.trim() || undefined,
              websiteUrl: websiteUrl.trim() || undefined,
              posterTitle: posterTitle.trim() || undefined,
              posterBio: posterBio.trim() || undefined,
              linkedinUrl: linkedinUrl.trim() || undefined,
              city: city.trim() || undefined,
            }
          : {}),
      }),
    });
    const a = await loginWithToken(res.token);
    if (redirectOverride) router.push(redirectOverride);
    else routeByRole(a);
  };

  const handleEmailPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (authMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim() });
        }
        // Send real Firebase verification link directly to the entered company/college email
        await sendEmailVerification(cred.user, {
          url: `${window.location.origin}/welcome?verified=1`,
          handleCodeInApp: false,
        });
        await completeFirebaseSignIn(cred.user, fullName.trim() || undefined, '/welcome?signup=1', true);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        await completeFirebaseSignIn(cred.user, undefined, cred.user.emailVerified ? undefined : '/welcome', false);
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const targetEmail = email.trim();
      await sendSignInLinkToEmail(auth, targetEmail, {
        url: `${window.location.origin}/auth/action?mode=emailLink`,
        handleCodeInApp: true,
      });
      window.localStorage.setItem('ks_admin_email_for_signin', targetEmail);
      setInfo(`Sign-in link sent to ${targetEmail}. Open your inbox to continue.`);
    } catch (err: any) {
      if (err?.code === 'auth/operation-not-allowed') {
        setError(
          'Enable "Email link (passwordless sign-in)" under Firebase Console → Authentication → Sign-in method → Email/Password, or use Google / Email & Password.'
        );
      } else {
        setError(err?.message || 'Unable to send sign-in link to your email.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await completeFirebaseSignIn(cred.user, undefined, '/welcome', authMode === 'signup');
    } catch (err: any) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-ink)] flex flex-col overflow-x-hidden">
      {/* TryEngage-Inspired Floating Pill Header */}
      <div className="sticky top-[max(0.5rem,env(safe-area-inset-top))] sm:top-3 z-40 px-3 sm:px-6">
        <header className="max-w-6xl mx-auto ks-pill-nav rounded-full px-3 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-2 sm:gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#164C39] text-[#DDF792] flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex items-baseline gap-2">
              <span className="font-display font-bold text-lg tracking-tight lowercase truncate">karyasprout</span>
              <span className="hidden sm:inline text-[11px] font-semibold text-[#164C39] dark:text-[#DDF792] truncate">
                partners & admin
              </span>
            </div>
          </div>
          <nav className="hidden lg:flex items-center gap-5 text-xs font-semibold text-[var(--text-muted)]">
            <a href="#partner-features" className="hover:text-[var(--text-ink)] transition-colors">
              Capabilities
            </a>
            <a href="#partner-tracks" className="hover:text-[var(--text-ink)] transition-colors">
              Startups vs Colleges
            </a>
            <a href="#partner-workflow" className="hover:text-[var(--text-ink)] transition-colors">
              How It Works
            </a>
            <a href="#partner-faq" className="hover:text-[var(--text-ink)] transition-colors">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/about-founder"
              className="hidden sm:inline-flex text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:underline"
            >
              About Founder
            </Link>
            <a
              href={USER_PORTAL_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex text-xs font-semibold text-[#164C39] dark:text-[#DDF792] hover:underline items-center gap-1"
            >
              <span>Candidate Portal</span> <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {actor && (
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-[#164C39]/50 text-xs font-bold text-[var(--text-ink)] transition-colors"
              >
                <AnimatedAvatar3D
                  name={actor.fullName}
                  gender={actor.gender as any}
                  avatarId={actor.avatarId || undefined}
                  motion={(actor.avatarMotion as any) || 'wave'}
                  size="xs"
                  showBubble={false}
                />
                <span className="max-w-[120px] truncate">{actor.fullName}</span>
                <span className="hidden md:inline text-[10px] font-semibold px-2 py-0.5 rounded-full ks-badge-lime">
                  Founder Profile
                </span>
              </Link>
            )}
            <ThemeToggle />
          </div>
        </header>
      </div>

      {/* Floating 3D Spring-Physics Super Builder on Rocket Scroll Guide */}
      <RocketHeroScrollGuide
        stops={[
          {
            id: 'partner-hero',
            label: 'Partner Launchpad',
            whereText: 'Welcome to KaryaSprout Partners! Hire verified builders & post unlimited roles free.',
            ctaText: actor ? 'Open Pipeline' : 'Sign In Below',
            onAction: () => {
              if (actor) router.push('/founder/pipeline');
              else document.getElementById('partner-auth')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            id: 'partner-auth',
            label: 'Sign In / Join',
            whereText: 'You’re at Partner Access! Sign in with Google or register your startup or college.',
            ctaText: actor ? 'Go to Posts Feed' : 'See Capabilities',
            onAction: () => {
              if (actor) router.push('/posts');
              else document.getElementById('partner-features')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            id: 'partner-features',
            label: '6 Partner Tools',
            whereText: 'Explore Proof-of-Work pipelines, Young Talent Posts, 1-click slots & branded offers!',
            ctaText: 'Compare Tracks',
            onAction: () => {
              document.getElementById('partner-tracks')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            id: 'partner-tracks',
            label: 'Startups & Colleges',
            whereText: 'Dedicated workflows for Startup Founders AND Campus Placement Cells — 100% unlimited.',
            ctaText: 'See 4-Step Flow',
            onAction: () => {
              document.getElementById('partner-workflow')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            id: 'partner-faq',
            label: 'Partner FAQ',
            whereText: 'Have questions on auto-verification, blind hiring, or e-sign offers? Tap any question!',
            ctaText: actor ? 'Open Workspace' : 'Register Now',
            onAction: () => {
              if (actor) routeByRole(actor);
              else document.getElementById('partner-auth')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
        ]}
      />

      {/* Dark Cinematic Scenic Banner Header with Multi-Plane 3D Parallax Diorama */}
      <div id="partner-hero" className="max-w-6xl mx-auto px-3 sm:px-8 pt-4 sm:pt-6 w-full ks-3d-stage">
        <Hero3DParallax className="px-4 sm:px-10 py-8 sm:py-14 text-center">
          {/* Floating 3D Levitating Partner Chips (Wide Desktop Only — Zero Text Overlap) */}
          <div className="hidden xl:flex items-center gap-2 ks-hero-chip-dark ks-3d-float-slow rounded-2xl px-3.5 py-2 absolute left-6 bottom-6 text-left">
            <AnimatedAvatar3D name="Meera Founder" gender="female" motion="wave" size="xs" showBubble={false} />
            <div>
              <div className="text-[11px] font-bold text-[#DDF792]">⚡ Auto-Verify</div>
              <div className="text-[10px] font-semibold text-white/80">Instant role publishing</div>
            </div>
          </div>

          <div className="hidden xl:flex items-center gap-2 ks-hero-chip-dark ks-3d-float-alt rounded-2xl px-3.5 py-2 absolute right-6 bottom-6 text-left">
            <AnimatedAvatar3D name="Rohan CTO" gender="male" motion="celebrate" size="xs" showBubble={false} />
            <div>
              <div className="text-[11px] font-bold text-[#DDF792]">🏆 Branded Offers</div>
              <div className="text-[10px] font-semibold text-white/80">Real-time automations</div>
            </div>
          </div>

          <div className="relative z-10 max-w-xl mx-auto space-y-2.5 sm:space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1 rounded-full ks-hero-chip-dark text-[#DDF792] text-[10px] sm:text-[11px] font-extrabold tracking-wide max-w-full">
              UNIFIED PARTNER CONSOLE · STARTUPS &amp; COLLEGES
            </span>
            <h1 className="font-display ks-wordmark-3d text-[30px] sm:text-6xl font-black tracking-tighter lowercase text-white leading-[1.02] break-words">
              karyasprout partners
            </h1>
            <p className="text-xs sm:text-base font-bold text-white/95 leading-relaxed">
              Hire builders with proof of work, host live founder office hours, and run automated pipelines from one calm 3D console.
            </p>
          </div>
        </Hero3DParallax>
      </div>

      {/* Partner Capabilities Infinite Marquee */}
      <div className="ks-marquee-wrap overflow-hidden py-3 mt-6 border-y border-[var(--border-subtle)] bg-[var(--surface-card)]/60 backdrop-blur-md">
        <div className="ks-marquee-track gap-3">
          {[...PARTNER_MARQUEE, ...PARTNER_MARQUEE].map((pill, idx) => (
            <span
              key={`${pill}-${idx}`}
              className="inline-flex items-center px-4 py-1.5 rounded-full ks-glass-premium text-xs font-bold text-[var(--text-ink)] whitespace-nowrap"
            >
              {pill}
            </span>
          ))}
        </div>
      </div>

      <main id="partner-auth" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-6 sm:py-8 flex-1 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Left Column: Startup & College Value Prop */}
          <div className="lg:col-span-6 space-y-5 sm:space-y-6 min-w-0">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full ks-badge-lime text-[10px] sm:text-[11px] font-bold">
                UNIFIED OPERATIONS CONSOLE · STARTUPS &amp; COLLEGES
              </span>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-ink)] mt-3 leading-tight break-words">
                Hire builders who ship. Manage roles, office hours, and campus cohorts in one console.
              </h1>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
                Register your company or college with your official email, website, LinkedIn profile, and poster bio. We send a verification link to your inbox and run an instant automated background check.
              </p>
            </div>

            {actor && (
              <div className="p-4 rounded-2xl bg-[#164C39] text-white space-y-3 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#DDF792] font-bold truncate">Signed in as {actor.fullName}</div>
                    <div className="text-xs text-white/80 break-all">{actor.email}</div>
                  </div>
                  <button type="button" onClick={() => routeByRole(actor)} className="ks-btn-lime shrink-0">
                    Open Workspace <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {[
                {
                  icon: Building2,
                  title: 'Startup Founders & Hiring Teams',
                  desc: 'Post verified internships & full-time startup jobs, host live Office Hours, inspect candidate Builder Scores & live portfolios, schedule interviews, and send branded INR offers.',
                },
                {
                  icon: GraduationCap,
                  title: 'Colleges, Universities & Placement Cells',
                  desc: 'Verify your institute website, generate student batch invite codes, curate vetted startup openings, and track consented placement outcomes.',
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <Spatial3DCard key={card.title} maxTilt={7} scale={1.018} className="ks-card p-5 flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shrink-0 ks-3d-pop shadow-md">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 ks-3d-pop-sm">
                      <h2 className="font-display font-bold text-base">{card.title}</h2>
                      <p className="text-xs text-[#1C2720]/70 mt-1 leading-relaxed">{card.desc}</p>
                    </div>
                  </Spatial3DCard>
                );
              })}
            </div>
          </div>

          {/* Right Column: Detailed Company / College Registration & Auth Card with Rotating Light Beam */}
          <Reveal3D delay={120} className="lg:col-span-6 min-w-0">
            <div className="ks-beam-wrap shadow-[0_24px_65px_rgba(22,76,57,0.14)] dark:shadow-[0_24px_75px_rgba(0,0,0,0.55)]">
              <div className="ks-card rounded-[20px] sm:rounded-[24px] p-4 sm:p-6 space-y-4 overflow-hidden min-w-0">
            {error && (
              <div className="p-3 rounded-xl bg-[#A6412C]/10 border border-[#A6412C]/25 text-xs text-[#A6412C] break-words">
                {error}
              </div>
            )}
            {info && (
              <div className="p-3 rounded-xl bg-[#DDF792]/55 border border-[#164C39]/25 text-xs text-[#164C39] font-medium break-words">
                {info}
              </div>
            )}

            <div className="space-y-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39]">
                    Verified Partner Access
                  </div>
                  <h2 className="font-display text-2xl font-bold mt-1">
                    {authMode === 'signup'
                      ? 'Register Company or College'
                      : authMode === 'signin'
                      ? 'Partner & Admin Sign-In'
                      : 'Email Link Sign-In'}
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F8F6EF]">
                  {[
                    { id: 'signup', label: 'Register Org' },
                    { id: 'signin', label: 'Sign In' },
                    { id: 'emaillink', label: 'Email Link' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setAuthMode(t.id as any);
                        setError(null);
                        setInfo(null);
                      }}
                      className={`py-2 px-2 rounded-full text-xs font-bold transition-colors truncate ${
                        authMode === t.id ? 'bg-white text-[#164C39] shadow-xs' : 'text-[#1C2720]/65'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {authMode === 'emaillink' ? (
                  <form onSubmit={handleSendEmailLink} className="space-y-3">
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Work or college email address"
                        className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                      />
                    </div>
                    <button type="submit" disabled={busy} className="ks-btn-primary w-full">
                      {busy ? 'Sending sign-in link...' : 'Send Sign-In Link to Email'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleEmailPassword} className="space-y-3">
                    {authMode === 'signup' && (
                      <>
                        {/* Organization Type Toggle */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setRoleChoice('founder')}
                            className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 ${
                              roleChoice === 'founder'
                                ? 'bg-[#164C39] text-white border-[#164C39]'
                                : 'bg-white text-[#1C2720] border-[#1C2720]/15'
                            }`}
                          >
                            <Building2 className="w-4 h-4 shrink-0" />
                            <span>Startup / Company</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoleChoice('campus_admin')}
                            className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 ${
                              roleChoice === 'campus_admin'
                                ? 'bg-[#164C39] text-white border-[#164C39]'
                                : 'bg-white text-[#1C2720] border-[#1C2720]/15'
                            }`}
                          >
                            <GraduationCap className="w-4 h-4 shrink-0" />
                            <span>College / Institute</span>
                          </button>
                        </div>

                        {/* Org Name + City */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="relative min-w-0">
                            <Building2 className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                            <input
                              type="text"
                              required
                              minLength={2}
                              value={orgName}
                              onChange={(e) => setOrgName(e.target.value)}
                              placeholder={roleChoice === 'founder' ? 'Company / Startup name *' : 'College / Institute name *'}
                              className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                            />
                          </div>
                          <div className="relative min-w-0">
                            <MapPin className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                            <input
                              type="text"
                              required
                              value={city}
                              onChange={(e) => setCity(e.target.value)}
                              placeholder="City (e.g., Hyderabad) *"
                              className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                            />
                          </div>
                        </div>

                        {/* Official Website */}
                        <div className="relative">
                          <Globe className="w-4 h-4 text-[#164C39]/60 absolute left-3.5 top-3.5" />
                          <input
                            type="url"
                            required
                            value={websiteUrl}
                            onChange={(e) => setWebsiteUrl(e.target.value)}
                            placeholder={
                              roleChoice === 'founder'
                                ? 'Company website (https://yourstartup.in) *'
                                : 'Institute / College website (https://yourcollege.ac.in) *'
                            }
                            className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                          />
                        </div>

                        {/* About Company or College */}
                        <textarea
                          required
                          minLength={15}
                          rows={2}
                          value={orgAbout}
                          onChange={(e) => setOrgAbout(e.target.value)}
                          placeholder={
                            roleChoice === 'founder'
                              ? 'About your company: what you build, stage, team size & mission *'
                              : 'About your college / institute: departments, student strength & startup cell *'
                          }
                          className="w-full min-w-0 p-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                        />

                        {/* About the Job Poster / Coordinator */}
                        <div className="pt-1 border-t border-[#1C2720]/10">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39] mb-2">
                            About the {roleChoice === 'founder' ? 'Job Poster / Founder' : 'Campus Coordinator'}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div className="relative min-w-0">
                              <UserIcon className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                              <input
                                type="text"
                                required
                                minLength={2}
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Your full name *"
                                className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                              />
                            </div>
                            <div className="relative min-w-0">
                              <Briefcase className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                              <input
                                type="text"
                                required
                                minLength={2}
                                value={posterTitle}
                                onChange={(e) => setPosterTitle(e.target.value)}
                                placeholder={roleChoice === 'founder' ? 'Your title (e.g., CTO / Founder) *' : 'Title (e.g., Placement Lead) *'}
                                className="w-full min-w-0 min-h-[44px] pl-10 pr-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="relative">
                          <Linkedin className="w-4 h-4 text-[#164C39]/60 absolute left-3.5 top-3.5" />
                          <input
                            type="url"
                            required
                            value={linkedinUrl}
                            onChange={(e) => setLinkedinUrl(e.target.value)}
                            placeholder="Your LinkedIn profile link (https://linkedin.com/in/...) *"
                            className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                          />
                        </div>

                        <textarea
                          required
                          minLength={10}
                          rows={2}
                          value={posterBio}
                          onChange={(e) => setPosterBio(e.target.value)}
                          placeholder={
                            roleChoice === 'founder'
                              ? 'About you (job poster): what teams you lead & what you look for in builders *'
                              : 'About you (coordinator): how you support student internships & campus hiring *'
                          }
                          className="w-full min-w-0 p-3 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                        />
                      </>
                    )}

                    {/* Official Company / College Email + Password */}
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          roleChoice === 'founder'
                            ? 'Company email address (verification link sent here) *'
                            : 'Official college email address (verification link sent here) *'
                        }
                        className="w-full min-w-0 min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      {authMode === 'signin' && (
                        <div className="flex justify-end">
                          <Link href="/auth/forgot-password" className="text-xs font-semibold text-[#164C39] hover:underline">
                            Forgot password?
                          </Link>
                        </div>
                      )}
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#1C2720]/40 absolute left-3.5 top-3.5" />
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Password (min. 6 characters) *"
                          className="w-full min-w-0 min-h-[44px] pl-10 pr-11 rounded-xl border border-[#1C2720]/15 bg-[#F8F6EF]/60 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          aria-label="Toggle password visibility"
                          className="absolute right-2.5 top-2 w-8 h-8 rounded-lg hover:bg-[#1C2720]/5 flex items-center justify-center text-[#1C2720]/60"
                        >
                          {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button type="submit" disabled={busy} className="ks-btn-primary w-full">
                      {busy
                        ? 'Creating workspace...'
                        : authMode === 'signup'
                        ? 'Register & Send Verification Link to Email'
                        : 'Sign In with Email'}
                    </button>
                  </form>
                )}

                <div className="flex items-center gap-3 text-[11px] text-[#1C2720]/45 uppercase font-bold">
                  <div className="h-px bg-[#1C2720]/10 flex-1" />
                  <span>or continue with Google</span>
                  <div className="h-px bg-[#1C2720]/10 flex-1" />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[44px] px-4 rounded-full bg-white border border-[#1C2720]/20 hover:bg-[#F8F6EF] text-sm font-semibold text-[#1C2720] flex items-center justify-center gap-2.5 transition-colors"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
                    <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z" />
                    <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.96 6.72-4.96z" />
                  </svg>
                  <span>Continue with Google</span>
                </button>

                <div className="pt-3 border-t border-[#1C2720]/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1C2720]/65">
                  <Link href="/auth/forgot-password" className="hover:text-[#164C39] hover:underline">
                    Reset password
                  </Link>
                  <Link href="/auth/two-factor" className="inline-flex items-center gap-1 hover:text-[#164C39] hover:underline font-medium">
                    <KeyRound className="w-3.5 h-3.5" /> Two-factor auth
                  </Link>
                </div>
              </div>
              </div>
            </div>
          </Reveal3D>
        </div>
      </main>

      {/* Detailed Partner Capabilities Showcase */}
      <section id="partner-features" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-9 sm:py-14 w-full">
        <Reveal3D className="max-w-3xl space-y-2.5 sm:space-y-3 mb-7 sm:mb-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full ks-badge-lime text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 shrink-0" /> Built For Modern Startup &amp; Campus Hiring
          </span>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-[var(--text-ink)] tracking-tight leading-tight">
            Everything your team needs from first discovery to digitally signed offer.
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
            No scattered spreadsheets, unverified resumes, or ghosted interview threads. Every tool inside KaryaSprout Partners runs in one unified workspace with real-time candidate updates.
          </p>
        </Reveal3D>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {PARTNER_CAPABILITIES.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <Reveal3D key={cap.step} delay={idx * 70}>
                <Spatial3DCard
                  maxTilt={6}
                  scale={1.018}
                  className="ks-card p-6 h-full flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 rounded-2xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shadow-md ks-3d-pop">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--surface-muted)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                        {cap.step} · {cap.badge}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[var(--text-ink)] leading-snug">
                      {cap.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                      {cap.desc}
                    </p>
                  </div>

                  <ul className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                    {cap.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-[var(--text-ink)] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#164C39] dark:text-[#DDF792] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Spatial3DCard>
              </Reveal3D>
            );
          })}
        </div>
      </section>

      {/* Startups vs. Colleges Detailed Partner Tracks */}
      <section
        id="partner-tracks"
        className="w-full py-9 sm:py-14 border-y border-[var(--border-subtle)] bg-[var(--surface-muted)]/45"
      >
        <div className="max-w-6xl mx-auto px-3.5 sm:px-8 space-y-6 sm:space-y-8">
          <Reveal3D className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full ks-badge-lime text-[11px] font-extrabold uppercase tracking-wider">
                Two Dedicated Partner Tracks · Unlimited Access
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[var(--text-ink)] tracking-tight">
                Tailored workspaces for Startups &amp; Colleges.
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Choose your organization track during registration. Both tracks include unlimited active roles, unlimited seats, and automated verification at zero cost.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#164C39] text-[#DDF792] text-xs font-bold self-start md:self-auto shadow-sm">
              <Zap className="w-4 h-4" /> Free Unlimited Partner Access Active
            </div>
          </Reveal3D>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Startup Track */}
            <Reveal3D delay={60}>
              <Spatial3DCard maxTilt={5} scale={1.012} className="ks-card p-6 sm:p-8 h-full flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2.5">
                      <span className="w-11 h-11 rounded-2xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shadow-md">
                        <Building2 className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                          Track 01 · Employers
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[var(--text-ink)]">
                          Startups &amp; Founders
                        </h3>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold ks-badge-lime">
                      Unlimited Roles
                    </span>
                  </div>

                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    Built for seed-to-growth startups, engineering leads, and founders who want high-signal builders instead of 500 generic applications.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {[
                      'Unlimited internships & full-time startup roles',
                      'Timed Ship Tests (15–90 min practical tasks)',
                      'Blind Hiring Mode & team comparison voting',
                      'Young Talent Posts scouting & Direct Connect',
                      '1-click interview slots & Founder Office Hours',
                      'Logo-branded & custom PDF e-sign offer letters',
                      'Free hosted Startup Careers Page + embed code',
                      'Built-in auto-shortlist & stage funnel analytics',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2 text-xs text-[var(--text-ink)] font-medium">
                        <CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)]">
                    Verifies via official domain, website &amp; LinkedIn
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleChoice('founder');
                      setAuthMode('signup');
                      document.getElementById('partner-auth')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="ks-btn-primary text-xs px-5 py-2.5"
                  >
                    Register Startup <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Spatial3DCard>
            </Reveal3D>

            {/* College Track */}
            <Reveal3D delay={130}>
              <Spatial3DCard maxTilt={5} scale={1.012} className="ks-card p-6 sm:p-8 h-full flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2.5">
                      <span className="w-11 h-11 rounded-2xl bg-[#164C39] text-[#DDF792] flex items-center justify-center shadow-md">
                        <GraduationCap className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#164C39] dark:text-[#DDF792]">
                          Track 02 · Campuses
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[var(--text-ink)]">
                          Colleges &amp; Placement Cells
                        </h3>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold ks-badge-lime">
                      Unlimited Cohorts
                    </span>
                  </div>

                  <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                    Designed for TPOs, startup cells, and university placement coordinators connecting verified student batches with audited, zero-fee startups.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {[
                      'Official .ac.in / .edu institute verification',
                      'Instant cohort & department invite code generator',
                      'Approve vetted paid internships for your students',
                      'Zero unpaid-fee or scam-training listings allowed',
                      'Live consented placement & offer outcome tracking',
                      'Showcase top campus builders on Public Leaderboard',
                      'Direct coordinator messaging with startup founders',
                      'Zero subscription fees for colleges or students',
                    ].map((point) => (
                      <div key={point} className="flex items-start gap-2 text-xs text-[var(--text-ink)] font-medium">
                        <CheckCircle2 className="w-4 h-4 text-[#164C39] dark:text-[#DDF792] shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)]">
                    Verifies via official institute website &amp; coordinator email
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleChoice('campus_admin');
                      setAuthMode('signup');
                      document.getElementById('partner-auth')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="ks-btn-lime text-xs px-5 py-2.5"
                  >
                    Register College <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Spatial3DCard>
            </Reveal3D>
          </div>
        </div>
      </section>

      {/* 4-Step Partner Hiring Workflow */}
      <section id="partner-workflow" className="max-w-6xl mx-auto px-3.5 sm:px-8 py-9 sm:py-14 w-full">
        <Reveal3D className="text-center max-w-2xl mx-auto space-y-2.5 mb-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full ks-badge-lime text-[11px] font-extrabold uppercase tracking-wider">
            How Partner Hiring Works
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[var(--text-ink)] tracking-tight">
            From signup to signed builder in four calm steps.
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            No manual approval bottlenecks on every role — verify your organization once and run your entire hiring loop at startup speed.
          </p>
        </Reveal3D>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PARTNER_WORKFLOW.map((step, i) => (
            <Reveal3D key={step.num} delay={i * 80}>
              <Spatial3DCard maxTilt={6} scale={1.02} className="ks-card p-5 h-full space-y-3 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="font-display text-3xl font-black text-[#164C39]/25 dark:text-[#DDF792]/30">
                    {step.num}
                  </span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#164C39] dark:bg-[#DDF792]" />
                </div>
                <h3 className="font-display font-bold text-base text-[var(--text-ink)]">{step.title}</h3>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{step.desc}</p>
              </Spatial3DCard>
            </Reveal3D>
          ))}
        </div>
      </section>

      {/* Partner FAQ Accordion + Closing CTA */}
      <section id="partner-faq" className="max-w-4xl mx-auto px-4 sm:px-8 pb-10 pt-4 w-full space-y-10">
        <Reveal3D className="space-y-2 text-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full ks-badge-lime text-[11px] font-extrabold uppercase tracking-wider">
            Partner FAQ
          </span>
          <h2 className="font-display text-3xl font-bold text-[var(--text-ink)] tracking-tight">
            Common questions from founders &amp; placement leads
          </h2>
        </Reveal3D>

        <div className="space-y-3">
          {PARTNER_FAQS.map((item, idx) => {
            const isOpen = faqOpen === idx;
            return (
              <div
                key={item.q}
                className="ks-card overflow-hidden transition-all"
              >
                <button
                  type="button"
                  onClick={() => setFaqOpen(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="font-display font-bold text-sm sm:text-base text-[var(--text-ink)]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#164C39] dark:text-[#DDF792]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed border-t border-[var(--border-subtle)] pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Closing Partner Banner */}
        <Reveal3D>
          <div className="rounded-3xl bg-[#0F241B] text-white p-5 sm:p-10 border border-[#DDF792]/25 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-5 sm:gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-widest text-[#DDF792]">
                Start Hiring Today · Free Unlimited Access
              </div>
              <h3 className="font-display text-xl sm:text-3xl font-bold tracking-tight">
                Ready to meet verified builders who ship?
              </h3>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                Register your startup or college in under two minutes, get automatically verified, and publish your first role or campus cohort right away.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (actor) routeByRole(actor);
                  else document.getElementById('partner-auth')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="ks-btn-lime text-xs sm:text-sm px-5 py-2.5 sm:py-3"
              >
                {actor ? 'Open Partner Console' : 'Register Organization'} <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <a
                href={USER_PORTAL_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 sm:py-3 rounded-full border border-white/25 text-xs font-bold text-white hover:bg-white/10 transition-colors"
              >
                Candidate Portal <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </Reveal3D>
      </section>

      <SiteFooter />
    </div>
  );
}
