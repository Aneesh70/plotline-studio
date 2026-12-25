# Space Designers

**Designed to fit your plot.**

An architecture firm website and booking store. Clients save their project (type, city, plot size, floors, budget) and see the plans and packages that suit it. They can book a package with a fake payment, and an admin manages the catalogue and orders.

## Live URL
- Site: https://space-designers.vercel.app
- Code: https://github.com/Aneesh70/plotline-studio

The site runs on Supabase's free tier, which pauses when idle. Open it once before a demo to wake the database.

## Tech stack
- Next.js (App Router) and TypeScript, with server components and server actions
- Tailwind CSS and shadcn/ui
- Supabase: Postgres, Auth, Storage and Row Level Security
- Google Gemini API, called from the server only
- Vercel for hosting
- Zod for input checks, pdf-lib for brochures, Playwright and axe for tests

## Database
Supabase Postgres. The schema is in `supabase/migrations/` (0001 to 0006): tables, constraints, the `place_order()` booking function, Row Level Security policies, API grants and storage buckets. Seed data (27 catalogue items, 10 portfolio projects, 10 plot sizes, project types, bundles, reviews) is loaded by `npm run seed`.

Booking runs in one database transaction that checks and decrements slots, so two people cannot book the last slot.

## Roles
- **Visitor:** browses the public site, plans, portfolio, estimator and compare.
- **Client:** saves projects, sees what suits their plot, books, reviews what they booked.
- **Admin:** manages items, bundles, portfolio, plot sizes, project types, orders and messages.

## What was added beyond the minimum
- **"Suits your plot"** tag and filter, decided by code from each item's suits list
- **AI suitability checker:** code parses the plot size and gives the yes or no. Gemini only writes the one-line reason, and it is dropped if it names a size it was not given.
- **Reviews** from people who booked, with a Gemini "Clients say" summary (3 or more reviews, labelled as AI-generated, with a fallback to rating and reviews if the call fails)
- **"Use my location"** to fill city and pincode, with a manual fallback
- **Site visit add-on** (Rs 999) with a date picker
- **Bundles** with savings shown, and booking a bundle reduces the slots of each part
- **Cost-per-sq-ft estimator** with the working shown
- **Before/after slider** on portfolio projects
- **WhatsApp enquiry button** (shown only when `WHATSAPP_NUMBER` is set)
- **PDF brochure** for each plan
- **Compare plans** side by side
- Rate limits on the AI, contact, location and review endpoints

Left out on purpose: match score (SUIT-4), AI project brief, floor-plan viewer, admin dashboard charts and a booking status workflow. Reasons are in the decisions log in `TODO.md`.

## Test list
Run on 2026-12-22 against a local production build (`npm run build`, then the scripts below) and the real Supabase project. The main flows were then repeated on the live site with `npm run live:check` (27 checks, all Pass): public pages, login redirects, the plot filter, the AI checker with a real Gemini answer, a booking and order history, the admin pages and the 403 for a client opening `/admin`. Sign-up on the live site was not run, because of the Confirm email setting below.

| # | Test | Result |
|---|---|---|
| T1 | Save a project, then apply "Suits my plot": only matching items show | Pass |
| T2 | Open an item that does not suit the plot: no tag | Pass |
| T3 | Book a package: slots go down by one | Pass |
| T4 | Admin adds a plan: it appears on the public list | Pass |
| T5 | Check out with an empty cart: blocked with a message | Pass |
| T6 | Logged out, open `/cart`, `/checkout`, `/orders`: redirected to login | Pass |
| T7 | Client opens `/admin`: 403 | Pass |
| T8 | Client opens another client's order: 404 | Pass |
| T9 | Book an item with no slots: blocked, shown as "Fully booked" | Pass |
| T10 | Review from someone who has not booked: rejected | Pass |
| T11 | Rating of 0 or 6: rejected | Pass |
| T12 | AI checker given "abc": friendly message | Pass |
| T13 | Contact form with empty fields: errors, nothing saved | Pass |
| T14 | Site visit on a past date: rejected | Pass |
| T15 | Location button with permission denied: clear message, manual entry works | Pass |

Other checks:

| Check | Result |
|---|---|
| Security audit (`npm run audit`): every action checks the caller, no price or role read from the browser, no secrets in files, git history, logs or browser bundle | Pass |
| Accessibility (axe, WCAG A and AA) on all public, client and admin pages, keyboard use, alt text, no sideways scroll at 360 px | Pass |
| Speed: slowest public page 687 ms locally, pages under 1.5 MB, no picture over 300 KB | Pass |
| Sign-up logs the user in straight away (`verify:auth`) | **Fail**: Supabase "Confirm email" is still on, so new users must confirm by email first. It is a Supabase setting, not a code fault. |

### Run the tests yourself
```
npm install
npm run build
npm run audit
npm run verify:db        # database rules and Row Level Security
npm run verify:auth
npm run verify:catalog
npm run e2e:auth         # browser tests
npm run e2e:public
npm run e2e:catalog
npm run e2e:checkout
npm run e2e:admin
npm run e2e:extended
npm run e2e:reviews
npm run e2e:extras
npm run e2e:quality      # accessibility, keyboard, speed
npm run smoke:ai         # calls the real Gemini API
```
These need a `.env.local` with the values named in `.env.example`, and seeded data.

## Run it locally
```
npm install
cp .env.example .env.local   # then fill in the values
npm run seed
npm run dev
```
Secrets live only in `.env.local`, which is gitignored. `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` are server-only.

## Project documents
- [PRD.md](PRD.md): what to build
- [PLAN.md](PLAN.md): build plan
- [TODO.md](TODO.md): checklist, test results and decisions log
- [CLAUDE.md](CLAUDE.md): engineering rules
- `logs/`: exported Claude Code sessions
