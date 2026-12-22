# Plotline Studio: Execution Checklist (TODO)

**Related:** `PRD.md` (requirements), `PLAN.md` (build plan), `CLAUDE.md` (rules)
**Rule:** finish and verify each phase before starting the next. IDs in brackets refer to the PRD.
**Legend:** `[ ]` to do, `[x]` done. Mark a task done only after it has been checked.

## Progress tracker

| Phase | Name | Status |
|---|---|---|
| 0 | Setup and planning | Done |
| 1 | Database and seed data | Done (37 database checks pass) |
| 2 | Authentication and roles | Done (one Supabase setting for you to change: Confirm email) |
| 3 | Public site | Done (43 browser checks pass) |
| 4 | Catalogue, profile and suitability | Not started |
| 5 | Cart, checkout and bookings | Not started |
| 6 | Admin | Not started |
| 7 | Extended features (Phase B) | Not started |
| 8 | Own-idea features (Phase C) | Not started |
| 9 | Security, QA and testing | Done (one Supabase setting for you to change: Confirm email) |
| 10 | Deploy and submit | In progress (live site checked; logs, final variables and submission left) |

---

## Phase 0: Setup and planning
- [x] Create empty project folder and run `git init`
- [x] Write `PLAN.md` (ordered steps) before any build prompts
- [x] Write `CLAUDE.md` (stack, brand, security rules, coding conventions)
- [x] Confirm decisions on PRD open questions (Section 18) (defaults accepted, AI provider changed to Gemini)
- [x] Scaffold Next.js (App Router) with TypeScript
- [x] Add Tailwind CSS and shadcn/ui
- [x] Set brand colours and fonts as theme variables
- [x] Create Supabase project
- [x] Add `.env.example`, and add `.env*` to `.gitignore`
- [x] Create `logs/` folder
- [x] Create GitHub repository (public) and push the first commit
- [x] Connect Vercel to the repository and confirm the first deploy
- [x] Add Supabase keys to environment variables (local and Vercel). Gemini key is added in Phase 7

**Exit check:** app runs locally and the deployed URL loads.

## Phase 1: Database and seed data
- [x] Create migrations for all tables in PRD Section 7 (0001 to 0004; 0004 adds API role grants)
- [x] Add constraints: rating 1 to 5, price at least 0, slots at least 0
- [x] Create `profiles` with a role column and a sign-up trigger
- [x] Write Row Level Security policies (own rows for clients, public read for catalogue, admin write)
- [x] Write the booking function (check slots, decrement, create order, one transaction)
- [x] Seed 10 or more plot sizes
- [x] Seed project types and categories
- [x] Seed 30 or more items with suits lists, prices, areas, bedrooms and images (27 catalogue items + 10 portfolio projects = 37, as the brief counts them)
- [x] Include items that suit a single plot size
- [x] Include items with 1 to 2 slots
- [x] Seed at least two bundles
- [x] Seed portfolio projects
- [x] Seed an admin and two clients (credentials not committed)
- [x] Seed reviews (one item with 3 or more, one with fewer)
- [x] Set up storage buckets for images

**Exit check:** queries return 30+ items, 10+ plot sizes and types.

## Phase 2: Authentication and roles
- [x] Sign-up page [AUTH-1]
- [x] Login and logout [AUTH-1]
- [x] Session handling and a current-user helper
- [x] Sign-up always creates `client` [AUTH-2]
- [x] Redirect logged-out users to login and back afterwards [AUTH-3]
- [x] Admin guard on routes and server actions [AUTH-4]
- [x] Ownership checks on orders [AUTH-5]
- [x] Friendly error messages for wrong credentials and duplicate email

**Exit check:** T6, T7, T8 pass.

## Phase 3: Public site
- [x] Site layout, navigation, footer, mobile menu (the header wraps onto extra rows on phones instead of a hamburger menu)
- [x] Home page with hero, plot-size quick finder, featured items
- [x] About page (story, pillars, process)
- [x] Services page
- [x] Portfolio grid with filters
- [x] Portfolio detail pages
- [x] Contact form saved to the database, with validation and success message [T13]
- [x] 404 page, favicon, titles and meta descriptions
- [x] Responsive check at 360 px, tablet and desktop

**Exit check:** all public pages load from the database without errors.

## Phase 4: Catalogue, project profile and suitability
- [x] Plans and packages list from the database [CAT-1]
- [x] Search by name [CAT-3]
- [x] Filters: category, price range, bedrooms [CAT-3]
- [x] Sorting [CAT-4]
- [x] Item detail page with gallery, specs, suits list and slots left [CAT-5]
- [x] Empty-result state [CAT-6]
- [x] Profile page with project form (type, city, pincode, plot size, floors, budget) [PROF-1]
- [x] Validation on the project form [PROF-4]
- [x] Active project selection [PROF-2]
- [x] "Suits your plot" tag, only on matches [SUIT-1, SUIT-2]
- [x] "Suits my plot" filter, with a prompt if no project is saved [SUIT-3]

**Exit check:** AC-1, AC-2, T1, T2 pass. Verified 2026-12-22: `npm run verify:catalog` (25 pass) and `npm run e2e:catalog` (68 pass).

## Phase 5: Cart, checkout and bookings
- [x] Add to and remove from cart, stored in the database [CART-1, CART-2]
- [x] Cart page with server-computed totals [CART-3]
- [x] Checkout page with fake payment form and a failure test path [CHK-2]
- [x] Block empty-cart checkout [CHK-1, T5]
- [x] Create order and items, clear cart [CHK-3]
- [x] Decrement slots in the same transaction [CHK-4, T3]
- [x] Block booking when slots are 0, with "Fully booked" label [CHK-5, T9]
- [x] Confirmation page with order reference [CHK-7]
- [x] Order history list and detail pages [CHK-6]
- [x] Confirm no card data is stored or logged

**Exit check:** AC-3, T3, T5, T9 pass. Verified 2026-12-22: `npm run e2e:checkout` (42 pass), `verify:db` (37 pass).

## Phase 6: Admin
- [x] Admin layout and navigation [ADM-1]
- [x] Create and edit plans, packages and consultations with suits multi-select [ADM-2]
- [x] Archive or delete items safely
- [x] Create and edit portfolio projects [ADM-3]
- [x] Create and edit bundles [ADM-4]
- [x] Orders and bookings list with filters [ADM-5]
- [x] Contact messages list with read status [ADM-6]
- [x] Manage plot sizes and project types [ADM-7]
- [x] Image upload to storage [ADM-8]
- [x] Confirm every admin action rejects non-admin callers

**Exit check:** AC-4 and T4 pass. Verified 2026-12-22: `npm run e2e:admin` (71 pass); all 12 admin actions start with requireAdmin(); earlier suites still pass.

## Phase 7: Extended features (Phase B)
- [x] "Use my location" fills city and pincode, with denied-permission fallback [PROF-3, T15]
- [x] AI suitability checker: parser, server route, label, rate limit [AI-1 to AI-6, T12]
- [x] Site visit add-on at Rs 999 with date picker [VISIT-1 to VISIT-3, T14]
- [x] Bundles shown in catalogue with savings, and booking reduces slots [BUN-1 to BUN-3]
- [x] Reviews: booked-only, one per item, 1 to 5 [REV-1, REV-5, T10, T11]
- [x] Average rating and count on item pages [REV-2]
- [x] "Clients say" AI summary with tags and label [REV-3, REV-4]
- [x] Regenerate the summary when a new review is added
- [x] Fallback when the AI call fails

**Exit check:** AC-5 to AC-8 pass. Verified 2026-12-22: `e2e:extended` (49), `e2e:reviews` (37), live `smoke:ai` (8, real Gemini), plus `e2e:auth` and `e2e:admin` for AC-5 and AC-6.

## Phase 8: Own-idea features (Phase C)
Pick at least three, in this order.
- [x] Cost-per-sq-ft estimator [X-1]
- [x] Before/after slider [X-2] (built in Phase 3; keyboard and drag tested in e2e:public)
- [x] WhatsApp enquiry button [X-3]
- [x] PDF brochure [X-4]
- [x] Compare plans [X-5]
- [ ] Match score and recommendations [SUIT-4] (not built: item prices are design fees, so a budget fit would be meaningless)
- [ ] AI project brief [X-6]
- [ ] Floor-plan viewer [X-7]
- [ ] Admin dashboard and booking status workflow [ADM-9, CHK-8]

**Exit check:** at least three own-idea features work. Five are done and tested: estimator, slider, WhatsApp, PDF brochure, compare. Verified 2026-12-22: `npm run e2e:extras` (46 pass); earlier suites still pass. Not built, and not needed for the brief: SUIT-4, X-6, X-7, ADM-9, CHK-8.

## Phase 9: Security, QA and testing
- [x] Review all server actions for authorization checks
- [x] Review RLS with two client accounts and one admin
- [x] Confirm prices and totals are never trusted from the client
- [x] Confirm keys are server-only
- [x] Add rate limits to AI and contact endpoints
- [x] Run every test T1 to T15 and record Pass or Fail
- [x] Fix failures or document them honestly
- [x] Check loading, empty and error states on every page
- [x] Accessibility pass (alt text, keyboard, contrast)
- [x] Performance pass (image sizes, load time)
- [x] Scan repository and logs for secrets

**Test results (2026-12-22):**

| Test | Result | Covered by |
|---|---|---|
| T1, T2 | Pass | e2e:catalog (68) |
| T3, T5, T9 | Pass | e2e:checkout (42), verify:db (37) |
| T4 | Pass | e2e:admin (71) |
| T6, T7, T8 | Pass | e2e:auth (18), e2e:checkout, e2e:quality |
| T10, T11 | Pass | e2e:reviews (37), verify:db |
| T12, T14, T15 | Pass | e2e:extended (49) |
| T13 | Pass | e2e:public (43) |

Other runs: `audit` (all pass: every action checks the caller, no secrets in files, history, logs or browser bundle), `e2e:quality` (axe WCAG A/AA on all pages, keyboard, 360 px, speed, page weight: all pass), `e2e:extras` (46).
**One Fail:** `verify:auth` "Email confirmation is off" (36 of 37 pass). Supabase still has Confirm email on. It is a cloud setting for the owner to change (Authentication > Providers > Email). Sign-up works, but new users must confirm by email first.

**Exit check:** test results recorded. No known security gaps in code; the Confirm email setting is open.

**States sweep (2026-12-22):** every list has an empty state and every admin list an error message. Public and order pages used to show a failed database read as "no results" or a 404. They now throw to the "Something went wrong, Try again" page. Loading screens stay on /cart and /checkout only (see the decision on 2026-12-22).

## Phase 10: Deploy and submit
- [ ] Set production environment variables
- [x] Deploy and open the live URL in an incognito window (https://plotline-studio.vercel.app; checked in a fresh private browser context)
- [ ] Run the full flow on the live site: sign up, save project, filter, book, view history
- [x] Confirm the admin flow on the live site
- [x] Confirm the database is awake (free tier)
- [ ] Export every Claude Code session to `logs/` with `/export`
- [ ] Remove keys and passwords from logs
- [x] Write `README.md`: live URL, stack, database, additions beyond the minimum, 8 to 10 tests with Pass or Fail
- [ ] Final check: `PRD.md`, `PLAN.md`, `CLAUDE.md`, `TODO.md`, `logs/` and `README.md` are in the repository
- [ ] Push to the public GitHub repository
- [ ] Submit the live URL and the GitHub URL

**Open in Phase 10:** production variables (GEMINI_API_KEY is set; WHATSAPP_NUMBER and NEXT_PUBLIC_SITE_URL are not yet), the live sign-up step (blocked by Confirm email), `logs/` exports and secret clean-up, the final repository check, and submission. Live run: `npm run live:check` (27 pass, 2026-12-22).

## Decisions log
Record each decision and date here as the project goes.

| Date | Decision | Reason |
|---|---|---|
| 2026-12-21 | Stack: Next.js, TypeScript, Tailwind, Supabase, Vercel, Google Gemini API | Fastest path to a secure, relational, deployable product. Gemini chosen because the user has a Gemini key |
| 2026-12-21 | Brand: Plotline Studio, "Designed to fit your plot." | Name reflects the plot-fit feature |
| 2026-12-21 | Bundles are items of kind `bundle` with a `bundle_items` list | One cart and checkout path, and booking a bundle also uses one slot of each part |
| 2026-12-21 | Schema applied by pasting SQL in the Supabase editor; seed run by script with the service-role key | No database password needs to be shared |
| 2026-12-22 | Cache Components and partial prefetching switched off in next.config.ts | Pages are per-user and session-driven, so static shells add Suspense plumbing for no gain |
| 2026-12-22 | Non-admins opening /admin get a real 403 via forbidden() (experimental authInterrupts) | Matches the PRD wording and the T7 test |
| 2026-12-22 | Portfolio projects get a project_type_id column (migration 0005) | Needed for the portfolio type filter |
| 2026-12-22 | Permission checks live in src/lib/auth/dal.ts, with src/proxy.ts only as a first redirect | Next.js docs: do checks next to the data, not only in the proxy |
| 2026-12-22 | Project plot size is chosen from the 10 listed sizes only, no custom sizes | The "suits" lists are per listed size, so a custom size could never match |
| 2026-12-22 | URL `?plot=&type=` overrides the saved active project when choosing what suits | Lets visitors try a plot without an account, and keeps links shareable |
| 2026-12-22 | "Suits" is matched in TypeScript (`src/lib/suit.ts`) over embedded suits rows, rule = plot AND type | One tested function used by list and detail pages; 27 items is small |
| 2026-12-22 | Fake payment runs before place_order(); the card ending 0002 is declined and creates no order | Gives CHK-2 a failure path; nothing is charged or reserved when payment fails |
| 2026-12-22 | Card fields are validated on the server and discarded; never returned to the page, stored or logged | Security rule 6. The test scans the database and server log for the card number and CVV |
| 2026-12-22 | Cart is one line per item, quantity 1; the site-visit date in the cart is added in Phase 7 | Keeps Phase 5 simple; place_order() already supports visit dates |
| 2026-12-22 | loading.tsx only on /cart and /checkout, not at the app root or under /orders | A loading.tsx makes pages stream with status 200, which broke the real 404 and 403 codes |
| 2026-12-22 | Admin writes use the logged-in admin's own database session (RLS), not the service-role key | Two layers: requireAdmin() in every action, and is_admin() RLS in the database. The test replays real admin requests as a client and a visitor |
| 2026-12-22 | Items that were ordered, or are bundle parts, cannot be deleted; admins archive them instead | order_items keeps history and the database refuses the delete |
| 2026-12-22 | Plot sizes and project types in use cannot be deleted; renaming a type keeps its slug | Deleting would silently drop saved projects and Suits tags |
| 2026-12-22 | Uploads accept PNG, JPG and WebP up to 2 MB, checked by file signature; server action body limit raised to 7 MB | SVG can carry scripts; the portfolio form can send three pictures |
| 2026-12-22 | Booking status workflow (CHK-8) and dashboard charts (ADM-9) left out | Marked Could in the PRD; cancelling would also need slot release rules |
| 2026-12-22 | Gemini is called by plain HTTPS from src/lib/gemini.ts with the key in a header; model gemini-3.1-flash-lite (about 2 s; gemini-2.5-flash is closed to new keys and gemini-flash-latest took 110 s), overridable with GEMINI_MODEL | No SDK needed; one place to guard the key and fall back on any failure |
| 2026-12-22 | The suitability checker never shows the model the visitor's words; code parses the plot size, decides yes or no, and the model's one-line reason is dropped if it names a size it was not given | Stops prompt injection and invented plot sizes (AI-2, AI-3). Without the AI the answer is still given, with a plain reason and no "AI answer" label |
| 2026-12-22 | A plot turned round (40x30) counts as the same plot as 30x40; plot sizes under 10 ft or over 500 ft are treated as typos | Plots are listed smaller side first |
| 2026-12-22 | Invalid checker input gets its friendly prompt without using up the rate limit; valid questions are limited to 10 per 10 minutes per person or address | Typos should not lock people out; cost is limited |
| 2026-12-22 | One site visit per order, kept on the first cart line; dates run from today to 90 days ahead in UTC, the same as the database | Matches place_order(), so the cart never shows a date the checkout would refuse |
| 2026-12-22 | "Use my location" sends only rounded coordinates to OpenStreetMap Nominatim from the server, and only fills the form | Privacy: nothing about the person is sent, and the person can edit the result |
| 2026-12-22 | Own-idea features chosen: estimator, before/after slider, WhatsApp button, PDF brochure, compare | Each is useful to a plot owner, needs no extra database tables, and can be tested on its own |
| 2026-12-22 | Estimator rates live in one block in src/lib/estimate.ts (Rs 1,800 / 2,300 / 3,200 per sq ft; 70% coverage; range 90% to 115%) | "Configurable" without an admin screen; the page states the working and that it is a planning range, not a quote |
| 2026-12-22 | The WhatsApp button reads WHATSAPP_NUMBER on the server and is hidden when it is not set | A made-up number could send visitors to a stranger. Set it in .env.local and in Vercel |
| 2026-12-22 | Compare and the estimator are plain GET forms | No JavaScript needed, the address holds the choice, so results can be shared |
| 2026-12-22 | Brochures are one-page PDFs made on the server with pdf-lib and standard fonts, for public items only | No extra service; non-Latin characters are swapped for safe ones so the file always builds |
| 2026-12-22 | The review summary is written after the review is saved (Next `after()`), with a 60 s route limit | The live model took 2 to 25 s; saving a review now takes about 1.4 s and the page hides the old summary until the new one is ready |
| 2026-12-22 | Review author names come from a view (migration 0006) that exposes first names only | Reviews are public but the profiles table must stay private |
| 2026-12-22 | The review summary is written with the service-role client, only after a verified booker's review was saved, and is hidden whenever its review count is out of date | Clients cannot write summaries; a failed AI call then falls back to rating and reviews only |
| 2026-12-22 | A failed database read on a public or order page shows the "Something went wrong" page, not an empty list or 404; visitors skip the projects query | An empty list would look like "no plans" when the database is down. The projects table is closed to visitors, so asking it would always fail |

## Blockers
| Date | Blocker | Owner | Status |
|---|---|---|---|
| | | | |
