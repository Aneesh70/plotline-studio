# CLAUDE.md: Plotline Studio

Rules and context for every Claude Code session on this project. Read `PRD.md`, `PLAN.md` and `TODO.md` before starting work.

## Project
Plotline Studio is an architecture firm website and booking store. Clients save a project (type, city, plot size, floors, budget) and see plans and packages that suit it. Tagline: "Designed to fit your plot."

Roles: visitor, client, admin. Requirements and IDs live in `PRD.md`. The checklist is `TODO.md`.

## Stack
- Next.js (App Router) + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase: Postgres, Auth, Storage, Row Level Security
- Google Gemini API, called from the server only
- Hosting: Vercel (app) and Supabase (backend)

## Brand
- Palette: ink `#1F2A27`, paper `#F6F2EA`, terracotta `#C4623A`, sage `#8DA399`, stone `#D9D2C5`. Define them once as theme variables.
- Fonts: serif for headings (Fraunces or Playfair Display), sans for body (Inter or DM Sans), tabular or mono figures for plot sizes.
- Voice: warm, confident, plain-spoken. No jargon, no hype.
- The "Suits your plot" tag always uses the terracotta accent.

## Code conventions
- TypeScript strict. No `any` without a comment explaining why.
- Use server components and server actions by default. Use client components only when needed.
- Validate all input on the server (Zod). Use parameterised queries only.
- Keep database changes in numbered migration files. Keep seed data in a seed script.
- Every list and form has loading, empty and error states.
- Mobile first. Check 360 px and desktop.
- Reference requirement IDs (for example `CHK-4`) in commit messages and comments where useful.

## Security rules (non-negotiable)
1. Check authorization in server code on every admin route and action. RLS is a second layer, not the only one.
2. Never trust prices, totals, roles or user ids from the client. Compute and read them on the server.
3. Booking must run in one database transaction that checks and decrements slots.
4. `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` are server-only. Never import them into client code and never prefix them with `NEXT_PUBLIC_`.
5. Never print, log, commit or paste secrets. `.env*` stays gitignored except `.env.example`, which holds names only.
6. The fake payment form must not store or log card data.
7. A client must never see another client's orders, projects, cart or reviews drafts.
8. Rate limit the Gemini and contact endpoints.

## AI rules
- Suitability checker: code parses the plot size and decides yes or no from the item's suits list. The model only writes the one-line reason, and must not invent plot sizes.
- Review summary: generate only with 3 or more reviews. Label it "AI-generated from client reviews". Regenerate on a new review. If the call fails, fall back to rating and reviews only.

## Working rules
1. Work one phase at a time, in the order in `PLAN.md`. Finish and verify the exit check before the next phase.
2. Tick a box in `TODO.md` only after you have checked it works. Do not tick on intent.
3. Report test results honestly. Record failures as Fail.
4. Prefer the simplest approach that meets the requirement. Do not add features outside the PRD without asking.
5. Ask before destructive or outward-facing actions (deleting data, pushing, deploying, changing cloud settings).
6. Record decisions in the `TODO.md` decisions log.
7. Export each session to `logs/` with `/export`. Remove any keys or passwords before committing.

## Commands (fill in after the Phase 0b scaffold)
- Install: `npm install`
- Dev: `npm run dev`
- Build: `npm run build`
- Lint: `npm run lint`
- Tests: to be added

## Definition of done for a feature
Works on the live site, passes its PRD acceptance criteria, handles wrong input, has loading, empty and error states, and is ticked in `TODO.md`.
