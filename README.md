# KaryaSprout

**Show what you can build. Meet the people building next.**

KaryaSprout is a mobile-first Indian startup internship marketplace built with **React + Next.js (multi-portal)**, **Node.js domain microservices**, **Firebase Authentication (Email/Password & Google Sign-In)**, **Cloud Firestore**, and **Supabase PostgreSQL**.

## Architecture

### Two Next.js Portals (`apps/`)
1. **User Portal (`apps/user-portal`, Port `3000`)** — Public Marketplace & Student Workspace:
   - `/` — Editorial homepage, searchable live roles, verified startups, founder office hours, INR pricing
   - `/internships/[slug]` — Role detail (stipend in INR/paise, deliverables, IST deadlines, proof-first Apply drawer)
   - `/startups/[slug]` — Verified startup profile, team, live roles, office hours, Report action
   - `/student/discover`, `/student/applications`, `/student/inbox`, `/student/office-hours`, `/student/profile`
2. **Unified Admin & Partner Portal (`apps/admin-portal`, Port `3001`)** — One console for all operational & partner roles:
   - **Platform Staff Admin (`/admin`)**: First-admin bootstrap + real RFC 6238 TOTP MFA, verification queue, listing reviews, reports, sanctions/appeals, immutable audit log
   - **Startup Founders & Recruiters (`/founder/*`)**: `/founder/pipeline`, `/founder/roles`, `/founder/company`, `/founder/billing`
   - **College / Campus Coordinators (`/campus`)**: Verified cohort invite codes, approved partner roles, consented aggregate outcomes

### Authentication & Data Sync (Zero Mock Data)
- **Google Sign-In & Email/Password** via Firebase Authentication (`projectId: karyasprout`), cryptographically verified (RS256) by `identity-service` and automatically synced into **Supabase PostgreSQL** (`ks_profiles` + `ks_auth_identities`) and **Cloud Firestore** (`users/{uid}`, `student_profiles/{uid}`, `saved_listings`).
- Also supports native Supabase Auth Google OAuth token exchange (`POST /v1/auth/supabase`).
- Zero seeded mock rows or demo accounts exist anywhere in the database or UI.

## Scripts

```bash
npm install
npm run db:migrate      # Apply Supabase PostgreSQL migrations (001 + 002)
npm run db:clean        # Truncate all app tables in Supabase
npm run staff:grant -- you@domain.com super_admin
npm run build
npm run start
npm run verify:e2e      # Verify clean production flows (leaves zero test data)
```
