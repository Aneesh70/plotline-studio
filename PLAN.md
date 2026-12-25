# Space Designers: Build Plan

**Written:** 2026-12-21, before any build prompting.
**Companions:** `PRD.md` (what to build), `TODO.md` (checklist), `CLAUDE.md` (rules).

## Approach
Build in vertical order: foundation, data, access control, public pages, catalogue, transactions, admin, extended features, extras, hardening, deploy. Each phase ends with an exit check. The next phase starts only after the check passes.

## Stack
Next.js (App Router) + TypeScript, Tailwind CSS + shadcn/ui, Supabase (Postgres, Auth, Storage, RLS), Google Gemini API (server-side), Vercel.

## Steps, in order

| # | Phase | Goal | Main output | Exit check |
|---|---|---|---|---|
| 0a | Docs and repo | Plan and rules in place, own git repo | PLAN.md, CLAUDE.md, .gitignore, .env.example, logs/, README stub | Repo is separate from the home repo, first commit made |
| 0b | Scaffold and cloud | Running app and live deploy | Next.js app, Tailwind, shadcn/ui, brand theme, Supabase project, GitHub remote, Vercel link | App runs locally, deployed URL loads |
| 1 | Database and seed | Schema and data | Migrations, RLS, booking function, 30+ items, 10+ plot sizes and types | Queries return seeded data |
| 2 | Auth and roles | Safe access | Sign up, login, role guard, ownership checks | Tests T6, T7, T8 pass |
| 3 | Public site | A real firm site | Home, About, Services, Portfolio, Contact | All pages load from the DB |
| 4 | Catalogue and fit | Core value | Lists, filters, detail, project profile, suits tag and filter | AC-1, AC-2 pass |
| 5 | Cart and bookings | Revenue flow | Cart, fake checkout, slot decrement, history | AC-3, T5, T9 pass |
| 6 | Admin | Content control | Admin CRUD for items, portfolio, bundles, orders | AC-4 passes |
| 7 | Extended features | Required extras | Location, Gemini checker, site visit, bundles, reviews and AI summary | AC-5 to AC-8 pass |
| 8 | Own ideas | Differentiation | Estimator, before/after slider, WhatsApp, then others as time allows | At least 3 delivered |
| 9 | Hardening and QA | Trust | Security review, tests T1 to T15, accessibility, performance | Results recorded |
| 10 | Deploy and submit | Delivery | Live URL, README with test list, logs, public repo | Works in an incognito window |

## Working rules for the build
1. One phase at a time, one TODO item at a time.
2. Verify before ticking a box in TODO.md.
3. Export each Claude Code session to `logs/` with `/export`, and strip keys first.
4. Authorization lives in server code. RLS is the backstop.
5. Record decisions in the TODO.md decisions log.

## Risks to watch
- RLS gaps, so test with two clients and one admin.
- Overselling slots, so use one transactional booking function.
- Free-tier Supabase pausing, so wake it before demos.
- Secret leaks, so scan the repo and logs before each push.
- Scope creep, so finish Phase 7 before any Phase 8 work.

## Deferred
Real payments, native apps, chat, multi-language, full 3D tooling.
