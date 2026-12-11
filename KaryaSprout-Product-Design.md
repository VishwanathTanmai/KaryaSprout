# KaryaSprout
**Show what you can build. Meet the people building next.**

KaryaSprout is a working brand for a mobile-first Indian startup internship marketplace. Students apply with one piece of relevant work. Founders can reply inside the app, review candidates with their team, and move applicants through a shared status timeline. Pilot with Hyderabad startups and two or three college communities, then extend to Bengaluru, Pune and remote-first teams. Confirm trademark, domain and handle availability before committing to the name.

## TryEngage public audit · 10 December 2026

| Surface | Public evidence |
|---|---|
| Homepage | Minimal nav with How it works, Features, Pricing, Blog, light/dark toggle and sign-in. Centered hero, pastel pixel-art scenery, oversized lowercase wordmark, pill-shaped CTAs and a framed miniature inbox. The walkthrough uses role cards, a timeline, an outreach rewrite demo, character interactions and a pricing comparison. |
| Candidate workflow | Upload résumé → confirm skills and preferences → see ranked cards with fit reasons → select roles → approve applications and Gmail outreach. Public preview shows home, discover, applications and inbox, with an application board and crew threads. |
| Boba | Job matching, résumé tailoring by plan, saved answers and application submission to supported employer portals using a cloud browser. The public guide says it checks employer confirmation. |
| Pea | Finds a recruiting contact, drafts a founder or recruiter intro, sends via connected Gmail after approval and supports follow-ups by plan. This is external email outreach. |
| Mango and Lychee | Interview preparation and meeting workflow, plus reply monitoring and drafted responses. |
| Recruiter flow | The homepage and FAQ describe partner referrals. The waitlist invites recruiters, founders and university partners to contact the team. Separate recruiter, founder, college and internal admin portals remain unverified. Signed-in screens, actual permission boundaries and operational latency were outside the public audit. |
| Pricing | Standard Plus $9.99, Pro $29 and Ultra $49 per month for 200, 600 and 1,000 applications respectively. New outreach allowances are 100, 200 and 200 per 30 days. Pricing copy lists quarterly Pro $69.60 and Ultra $117.60. Launch discounts displayed on the homepage are distinct from standard rates. |
| Disclosed stack | Supabase for database/auth/storage, Vercel for web hosting, Google Cloud for backend hosting, Google for résumé parsing and matching, Composio for Gmail, Sequenzy for email, PostHog for analytics and Dodo Payments for billing. Frontend/backend frameworks, hosting topology, agent internals and database schema are unconfirmed. |

Sources [Homepage](https://www.tryengage.app/) · [How it works](https://www.tryengage.app/how-it-works) · [FAQ](https://www.tryengage.app/faq) · [Pricing](https://www.tryengage.app/pricing) · [Privacy](https://www.tryengage.app/privacy) · [Partner waitlist](https://www.tryengage.app/waitlist)

## Indian market position and pricing

Internshala offers free student applications and a free employer entry point. Unstop combines postings with hiring metrics and campus hiring workflows. Wellfound offers free startup job postings. AICTE offers free verified internships to students and advertises support for 22 scheduled languages. The paid product should therefore save employers time through team review, candidate collaboration and campus partnerships. Start with English, then translate the discovery and status flows based on pilot usage.

| Plan | Pricing hypothesis | Access |
|---|---:|---|
| Student | ₹0 | Unlimited eligible applications, project portfolio, founder replies, interviews, offers and status tracking |
| Startup Starter | ₹0 | One active role, one recruiter seat, applicant inbox and status pipeline |
| Startup Growth | ₹999/month | Five active roles, three seats, shortlists, templates and funnel metrics |
| Startup Team | ₹2,499/month | 15 active roles, ten seats, reviewer notes, structured scorecards and exports |
| College pilot | ₹15,000/semester | One campus, verified cohort invitations, approved partner roles and aggregated outcomes |

These are proposed pilot prices. Validate conversion and support cost with paying founders. Display the payable total and applicable taxes before checkout. Evaluate Razorpay for INR checkout and eligible UPI mandates. Keep paid upgrades separate from student ranking and founder replies. Block employers from requesting recruitment fees or deposits from applicants.

Sources [Internshala](https://staging.internshala.com/products_services/) · [Unstop](https://unstop.com/job-board) · [Wellfound](https://wellfound.com/recruit/overview) · [AICTE](https://internship.aicte-india.org/about)

## Visual system

Editorial workspace with warm ivory #F8F6EF, white cards, deep ink #1C2720, forest #164C39, lime #DDF792 and rust #A6412C for alerts. Use Bricolage Grotesque for display and DM Sans for UI. Build 12-column desktop and 4-column mobile grids, 16 px card radius, 44 px targets, visible focus, and reduced motion. Use authentic photos of small startup teams on the public site. The dashboard uses wordmarks, type and compact tables. The public homepage opens with a two-column hero and a searchable role preview, followed by verified startups, founder office hours and pricing.

On desktop use a persistent sidebar, content rail and contextual detail panel. On mobile use a bottom nav for Discover, Applications, Inbox and Profile. Open details as full pages and keep Apply visible above the bottom nav. Label statuses with text and colour. Every data screen has a skeleton, empty state, retry state and last-synced indicator where relevant.

## Screen inventory

| Portal and route | Layout and actions |
|---|---|
| Public / | Browse live roles, find founders, view pricing, sign in by email. |
| Public /internships/:slug | Role mission, founder, verified company label, monthly stipend or unpaid disclosure, work mode, city, eligibility, workload, start and deadline in IST, apply action. |
| Public /startups/:slug | Team profile, current roles, office-hour schedule and Report listing. |
| Student /student/profile | College, graduation year, skills, availability, proof cards, résumé privacy and email preferences. |
| Student /student/discover | Search and filters for stipend floor, work mode, city, duration, skills and start date. Explain suggested matches with concrete evidence. Save roles. |
| Student /student/applications | Each row opens an event timeline with status, next step and Withdraw where eligible. Show offer deadline and response actions. |
| Student /student/inbox | Application threads with unread markers and a composer. Allow questions once an authorized thread opens. Provide reporting and block controls. |
| Student /student/office-hours | Founder Q&A roster, schedule and RSVP. Add waitlist and calendar export after pilot. |
| Founder /founder/company | Company details, verification request, team roles and invitation links. |
| Founder /founder/roles | Draft, edit, submit for review, publish after approval, pause or close. Use stipend, workload and expected deliverables fields. |
| Founder /founder/pipeline | Role-scoped applicant views, proof links, private notes, candidate-facing messages, interview invites, status changes and offers. Mobile uses stacked status lists. |
| Founder /founder/billing | Plan limits, invoices, payment state, renewal/cancellation and seat use. |
| Admin /admin | Staff-only console. Verification queue, listing reviews, reports, sanctions, appeals and action audit. Label decisions with reason and time. Scope staff access by responsibility. |
| College /campus | Later phase. Cohort invitations, approved postings and aggregate outcomes. Publish student-level data only with the appropriate sharing permission. |

## Core journeys and rules

- **Student applies:** Select a role, attach a project link or private résumé and answer one role-specific prompt. Confirm exactly what the startup will receive. Create the application and first timeline event together. One application per student and role.
- **Founder responds:** Review project evidence, message the student, then choose Shortlisted, Interview, Offer or Closed with a candidate-visible update. Internal notes stay company-scoped. Let the student accept, decline or withdraw through explicit actions.
- **Admin verifies:** Confirm company domain and evidence, review stipend and deliverable disclosures, approve or return with a reason. Suspend a listing with an audit event and notify impacted users. Resume access stays limited to the hiring team and authorized moderation workflows.
- **Founder access:** Allow one short project-backed intro per role, accept/reply to open a thread, and rate-limit cold requests. Office hours provide a second path without handing out private emails or phone numbers.
- **Later releases:** Alumni mentorship, campus cohorts, attendance-based workshops, paid micro-projects, verified completion references, multilingual discovery and an AI draft assistant with review. Avoid automated hire/reject decisions. Add human-reviewed matching explanations based on declared skills and work evidence.

## React and Node.js architecture

Use React + TypeScript with Vite and route-based bundles. Run an Express Node.js API behind the same public origin and persist in Supabase PostgreSQL. Use Supabase email OTP with Google authentication disabled, private resume storage with short-lived authorized links, and signed sessions. Keep public/student, founder and staff applications deployable independently with the same API and design tokens. Staff sign-in requires MFA and an invitation-controlled role. Use versioned migrations and enforce tenant ownership using row-level security and API checks.

| Domain | Data and enforcement |
|---|---|
| Identity | profiles, student_profiles, organizations, memberships, staff_roles. Company access comes from a current membership with an explicit permission. |
| Listings | listings, listing_skills, verification_reviews. Public reads allow approved, published rows only. Store rupee amounts in integer paise. |
| Hiring | applications, application_events, interviews, offers, private_notes. Unique (listing_id, student_id); transition validation and event insert in one transaction. Use version checks to handle two recruiters editing concurrently. |
| Messaging | conversations, conversation_members, messages, receipts. Participant-only reads, server-derived sender IDs and per-sender idempotency IDs. |
| Operations | reports, audit_events, subscriptions and outbox. Webhook signature verification and unique provider event IDs. Staff audit includes actor, target, action and reason. |

API examples: GET /v1/internships, POST /v1/internships/:id/applications, PATCH /v1/applications/:id/stage, POST /v1/conversations/:id/messages, GET /v1/applications/:id/events, POST /v1/admin/reviews/:id/decision. Use cursor pagination. Resolve actor identity on the server.

For live updates, commit the message or stage change and an outbox row together. A worker publishes change IDs via private Supabase Broadcast channels scoped to authorized participants. React updates cached queries and refetches authoritative state after reconnect. Use server timestamps and message IDs to reconcile optimistic UI and prevent duplicates. Queue notification emails with a retry cap and suppression preferences. Keep sensitive data out of broadcast payloads.

## Launch sequence and acceptance criteria

1. **Pilot:** Email sign-in, verified startup listings, proof-first applications, founder inbox, shared timeline and admin approval/reporting. Start with founder-recruited roles so students find active openings on launch.
2. **Monetization:** Team seats, study of pricing conversion, structured reviews, INR billing, notification preferences and interview scheduling.
3. **Distribution:** Colleges, founder office hours, portfolio workshops, multilingual search and campus analytics.

Pilot acceptance: a student and founder use two separate sessions. Apply once despite a double click, both sessions see the same application, each message appears once and survives reload, and a shortlist change reaches the student without refresh. Reconnect after going offline and verify the missed events are recovered. Attempt cross-organization and cross-student record access in staging and confirm denial. Track median time to first founder reply, applications receiving a response, interview conversion, offer acceptance, and stale roles. Aim for under two seconds for in-app updates in pilot load tests and report measured percentiles.

Realtime reference [Supabase database changes and Broadcast guidance](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)
