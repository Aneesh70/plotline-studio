# Product Requirements Document

## Space Designers: Architecture Firm Website and Booking Store

| Document control | |
|---|---|
| **Document** | PRD-001 |
| **Product** | Space Designers |
| **Tagline** | Designed to fit your plot. |
| **Version** | 1.3 |
| **Date** | 2026-12-21 |
| **Status** | Approved for build |
| **Owner** | Product / Project lead |
| **Related documents** | `TODO.md` (execution checklist), `PLAN.md` (build plan), `CLAUDE.md` (engineering rules), `README.md` (delivery and test results) |

### Revision history
| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-21 | Initial draft |
| 1.1 | 2026-12-21 | Added executive summary, success metrics, assumptions, glossary, requirement traceability; tightened wording |
| 1.2 | 2026-12-21 | AI provider changed from Anthropic to Google Gemini |
| 1.3 | 2026-12-21 | Bundles modelled as items of kind `bundle` plus `bundle_items` |

---

## Table of contents
1. Executive summary
2. Problem and opportunity
3. Goals, success metrics and non-goals
4. Users and roles
5. Scope and release phases
6. Functional requirements
7. Data model
8. Seed data
9. System architecture
10. AI feature specifications
11. Non-functional requirements
12. Brand and UX principles
13. Acceptance criteria
14. Test plan
15. Milestones
16. Assumptions, dependencies and risks
17. Deliverables
18. Open questions
19. Glossary

---

## 1. Executive summary

Space Designers is an architecture firm that sells ready-made house plans, design packages (architecture, interior, landscape) and consultations, and showcases a portfolio of completed work. The product is a public firm website combined with a booking store.

Its defining capability is **plot-fit**. A client saves their project (type, city, plot size, floors, budget) and the site shows which plans and packages actually suit it, with a "Suits your plot" tag and a filter. AI features answer plot-fit questions and summarise client reviews.

The product is delivered in three phases: the required minimum, the required extended features, and differentiating features of our own.

## 2. Problem and opportunity

**Problem.** Clients buy plans that do not fit their land. A 2BHK plan drawn for a 30x40 plot is no use on a 20x30 plot. The result is wasted money, redesign delays and lost trust in the firm.

**Opportunity.** By recording which plot sizes and project types each item suits, the site can answer "Will this work on my plot?" before the client pays, which makes the firm easier to trust and easier to buy from.

## 3. Goals, success metrics and non-goals

### 3.1 Goals
| # | Goal |
|---|---|
| G1 | A client can save a project and see only the items that suit it. |
| G2 | A client can book and fake-pay for an item and later review it in their history. |
| G3 | An admin can manage the full catalogue and see all bookings. |
| G4 | The site looks and behaves like a real architecture firm. |
| G5 | The product shows thoughtful use of AI beyond the minimum. |

### 3.2 Success metrics
| Metric | Target |
|---|---|
| Core features working on the live URL | 8 of 8 |
| Required "Done when" checks passing | 4 of 4 (Section 13) |
| Extended features implemented | 6 of 6 |
| Own-idea features implemented | 3 or more |
| Catalogue size | 30 or more items |
| Plot sizes and project types | 10 or more |
| Documented tests, with results | 8 to 10, including wrong-use cases |
| Secrets found in repo or logs | 0 |
| Live URL opens in a private window with no passcode | Yes |

### 3.3 Non-goals
- Real payments or real money handling.
- Native mobile apps.
- Real-time chat, video consultations or calendar sync.
- Multiple languages.
- A full 3D modelling or walkthrough tool.

## 4. Users and roles

| Role | Description | Key needs |
|---|---|---|
| **Visitor** | Logged-out user browsing the public site | Understand the firm, see the portfolio, browse plans, contact the firm |
| **Client** | Registered user | Save a project, find plans that suit it, shortlist, book, pay (fake), review, see history |
| **Admin** | Firm staff | Add and edit plans, packages, portfolio and bundles; set suits lists; view bookings and messages |

Roles are stored in the database (`profiles.role` = `client` or `admin`). Sign-up always creates a `client`.

**Personas**
- **Meera, first-time home builder.** Owns a 30x40 plot in Pune with a Rs 40 lakh budget. Wants a ready plan and an honest answer on fit.
- **Rahul, small developer.** Owns a 20x50 commercial plot. Wants a consultation and a site visit.
- **Anita, firm administrator.** Adds new plans and checks new bookings daily.

## 5. Scope and release phases

| Phase | Name | Contents |
|---|---|---|
| **A** | Required minimum | Core 8 features, project profile, suits lists, "Suits your plot" tag and filter, category and price filters, public pages, slot reduction on booking |
| **B** | Required extended | Roles and private pages, "Use my location", AI suitability checker, site visit booking, bundles, reviews with AI summary |
| **C** | Own ideas | See priorities below |

**Phase C priorities**
| Priority | Feature |
|---|---|
| P1 | Cost-per-sq-ft estimator, before/after slider, WhatsApp enquiry button |
| P2 | PDF brochure, compare plans, match score and recommendations |
| P3 | AI project brief, floor-plan viewer, admin dashboard and booking status workflow |

Phase B starts only when Phase A passes its checks. Phase C starts only when Phase B is stable.

## 6. Functional requirements

Priority key: **M** must, **S** should, **C** could.

### 6.1 Authentication and roles (AUTH)
| ID | Requirement | Pri |
|---|---|---|
| AUTH-1 | Users sign up with name, email and password, and can log in and out. | M |
| AUTH-2 | Each user has a role saved in the database. Sign-up creates `client` only. | M |
| AUTH-3 | Cart, checkout, profile and order history require login. A logged-out visitor is redirected to login and returned to the intended page afterwards. | M |
| AUTH-4 | Admin pages and admin actions are permitted for `admin` only, enforced on the server, including when the URL is typed directly. | M |
| AUTH-5 | A client cannot read another client's order by changing the id in the URL (404 or 403). | M |

### 6.2 Project profile (PROF)
| ID | Requirement | Pri |
|---|---|---|
| PROF-1 | A client saves projects with type, city, pincode (optional), plot size, floors and budget. | M |
| PROF-2 | One project is the active project used for suitability. | M |
| PROF-3 | "Use my location" fills city and pincode from browser geolocation, with a clear message and manual entry if permission is denied or fails. | M |
| PROF-4 | Validation: plot size format, floors 1 to 10, budget above 0. | M |

### 6.3 Catalogue (CAT)
| ID | Requirement | Pri |
|---|---|---|
| CAT-1 | Items load from the database. Kinds: house plan, interior package, landscape package, commercial plan, consultation, bundle. | M |
| CAT-2 | Each item has name, category, price, image, area (sq ft), bedrooms, description, suits list and slots or stock. | M |
| CAT-3 | List page with search by name and filters for category, price range, bedrooms and "Suits my plot". | M |
| CAT-4 | Sorting by price and newest. | S |
| CAT-5 | Detail page with gallery, specifications, description, suits list, price, slots remaining and actions. | M |
| CAT-6 | Empty-result state that points to a consultation. | S |

### 6.4 Suitability (SUIT)
| ID | Requirement | Pri |
|---|---|---|
| SUIT-1 | An item matches the active project when its suits list contains the project's plot size and project type. | M |
| SUIT-2 | Matching items show the "Suits your plot" tag. Non-matching items show no tag. | M |
| SUIT-3 | The "Suits my plot" filter shows matching items only. Without a saved project, the user is prompted to save one. | M |
| SUIT-4 | Match score ranking using plot, type and budget fit. | C |

### 6.5 Cart (CART)
| ID | Requirement | Pri |
|---|---|---|
| CART-1 | Logged-in users add and remove items in a cart stored in the database. | M |
| CART-2 | The cart persists across sessions and devices. | M |
| CART-3 | Line totals, discounts and the total are computed on the server. | M |

### 6.6 Checkout and bookings (CHK)
| ID | Requirement | Pri |
|---|---|---|
| CHK-1 | Checkout with an empty cart is blocked with a clear message. | M |
| CHK-2 | Fake payment form with a success path and a failure test path. No card data is stored or logged. | M |
| CHK-3 | On success, an order and its items are created and the cart is cleared. | M |
| CHK-4 | Booking decrements the item's available slots or stock in the same transaction as the order. Overselling is impossible. | M |
| CHK-5 | An item with no slots shows "Fully booked" and is rejected at checkout. | M |
| CHK-6 | Order history lists the user's orders, with a detail page for each. | M |
| CHK-7 | Confirmation page with an order reference. | M |
| CHK-8 | Booking status workflow: Pending, Confirmed, Completed, Cancelled. | C |

### 6.7 Site visit (VISIT)
| ID | Requirement | Pri |
|---|---|---|
| VISIT-1 | A client adds a site visit for Rs 999 and picks a date. | M |
| VISIT-2 | Past dates and dates outside the configured window are rejected. | M |
| VISIT-3 | The visit is saved with the order and shown in history. | M |

### 6.8 Bundles (BUN)
| ID | Requirement | Pri |
|---|---|---|
| BUN-1 | An admin creates a bundle of items with a total lower than the sum of its parts. | M |
| BUN-2 | Bundles appear in the catalogue and show the saving. | M |
| BUN-3 | Booking a bundle reduces the slots of each included item. | S |

### 6.9 Reviews (REV)
| ID | Requirement | Pri |
|---|---|---|
| REV-1 | Only logged-in clients who booked an item may rate it 1 to 5 and review it. One review per user per item. | M |
| REV-2 | The item page shows the average rating and review count. | M |
| REV-3 | With 3 or more reviews, a "Clients say" summary shows 2 to 3 sentences and 3 to 4 short tags, such as "Communication: great". | M |
| REV-4 | The summary is labelled "AI-generated from client reviews" and updates when a new review is added. | M |
| REV-5 | Invalid ratings, empty reviews and reviews from non-bookers are rejected. | M |

### 6.10 AI suitability checker (AI)
| ID | Requirement | Pri |
|---|---|---|
| AI-1 | On an item page the client can ask, for example, "Will this plan work on a 25x50 plot?" | M |
| AI-2 | The answer is yes or no with one line of reasoning, based only on the item's suits list. | M |
| AI-3 | The model never invents plot sizes. | M |
| AI-4 | Invalid input returns a friendly prompt such as "Please enter a plot size like 30x40". | M |
| AI-5 | Calls are server-side, the key is never exposed to the browser, and requests are rate limited. | M |
| AI-6 | Results carry a small "AI answer" label. | S |

### 6.11 Public pages (PUB)
| Page | Content | Pri |
|---|---|---|
| Home | Hero, plot-size quick finder, featured plans, services, featured portfolio, testimonials, call to action | M |
| About | Story, pillars, team, process | M |
| Services | Plans, packages, consultation, site visit, bundles | M |
| Portfolio | Project grid with filters | M |
| Portfolio detail | Gallery, location, area, year, description, before/after slider | M |
| Contact | Form saved to the database with validation, success message and WhatsApp button | M |
| Shared | 404 page, favicon, page titles and meta descriptions | S |

### 6.12 Administration (ADM)
| ID | Requirement | Pri |
|---|---|---|
| ADM-1 | The admin area is reachable by admins only. | M |
| ADM-2 | Create, edit and archive plans, packages and consultations, including price, area, bedrooms, slots, images and suits list. | M |
| ADM-3 | Create and edit portfolio projects with images and optional before/after images. | M |
| ADM-4 | Create and edit bundles. | M |
| ADM-5 | View all orders and bookings with filters. | M |
| ADM-6 | View contact messages and mark them as read. | S |
| ADM-7 | Manage the plot-size and project-type lists. | S |
| ADM-8 | Image upload to storage. | S |
| ADM-9 | Dashboard with booking totals, revenue and top items. | C |

### 6.13 Own-idea features (X)
| ID | Feature | Behaviour |
|---|---|---|
| X-1 | Cost estimator | Plot size, floors and finish level give a budget range from a configurable rate per sq ft, with a consultation call to action. |
| X-2 | Before/after slider | Draggable and keyboard-accessible comparison on portfolio pages. |
| X-3 | WhatsApp button | Prefilled message that includes the item name. |
| X-4 | PDF brochure | Downloadable specification sheet per item. |
| X-5 | Compare | Up to three items in a side-by-side table. |
| X-6 | AI project brief | Free text fills the project form for the client to confirm. |
| X-7 | Floor-plan viewer | Zoom and pan on the plan image. |

## 7. Data model

All tables have a UUID primary key plus `created_at` and `updated_at`.

| Table | Key fields |
|---|---|
| `profiles` | id (auth user id), full_name, email, phone, role |
| `projects` | user_id, project_type_id, city, pincode, plot_size_id, floors, budget, is_active |
| `plot_sizes` | label, width_ft, length_ft, area_sqft |
| `project_types` | slug, label |
| `categories` | slug, label |
| `items` | slug, name, category_id, kind, price, area_sqft, bedrooms, description, image_url, gallery, slots_total, slots_available, is_active |
| `item_suits_plot` | item_id, plot_size_id |
| `item_suits_type` | item_id, project_type_id |
| `portfolio_projects` | slug, title, location, area_sqft, year, description, cover_image, gallery, before_image, after_image |
| `bundle_items` | bundle_id (an item with kind `bundle`), item_id. A bundle is an item, so it uses the same cart, checkout and slots |
| `cart_items` | user_id, item_id, quantity, site_visit_date |
| `orders` / `order_items` | user_id, total, status, payment_status / order_id, item_id, price_at_purchase, quantity, site_visit_date |
| `reviews` | user_id, item_id, rating, body (unique per user and item) |
| `review_summaries` | item_id, summary_text, tags, review_count_at_generation, generated_at |
| `contact_messages` | name, email, phone, message, is_read |

**Database rules**
- Constraints: rating between 1 and 5, price at least 0, slots available at least 0.
- Booking runs as one Postgres function that checks slots, decrements them and creates the order in a single transaction.
- Row Level Security: clients read and write only their own rows. The catalogue is publicly readable. Catalogue writes are admin only.
- A trigger or application code creates a `client` profile at sign-up.

## 8. Seed data

- 30 or more items in total across plans, packages and portfolio projects, including at least two bundles.
- 10 or more plot sizes and project types. Suggested plot sizes: 20x30, 20x40, 25x40, 25x50, 30x40, 30x50, 40x40, 40x60, 50x80, 60x90. Project types: residential, commercial, interior, landscape.
- Realistic cities, prices in rupees, areas in sq ft and 1 to 5 bedrooms.
- Some items suit a single plot size so non-matching cases are testable.
- A few items with 1 to 2 slots to test sold-out behaviour.
- A seeded admin and two seeded clients, with credentials kept out of the repository.
- Reviews on some items: at least one with 3 or more, and one with fewer than 3.

## 9. System architecture

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) with TypeScript |
| UI | Tailwind CSS and shadcn/ui |
| Database and auth | Supabase (Postgres, Auth, Storage, Row Level Security) |
| Server logic | Server components, server actions, route handlers |
| AI | Google Gemini API, called from the server only |
| PDF | `@react-pdf/renderer` (optional) |
| Hosting | Vercel (application) and Supabase (backend) |
| Testing | Manual test list and Playwright for key flows |

**Routes**
| Route | Access |
|---|---|
| `/`, `/about`, `/services`, `/portfolio`, `/portfolio/[slug]`, `/contact`, `/plans`, `/plans/[slug]`, `/login`, `/signup` | Public |
| `/profile` | Client |
| `/cart`, `/checkout`, `/orders`, `/orders/[id]` | Client, own data only |
| `/admin/**` | Admin only |

**Security principles**
- Authorization is enforced in server code on every admin route and action, with Row Level Security as a second layer.
- Prices and totals are always computed on the server.
- Service-role and AI keys are server-only environment variables, never committed, never logged.
- All input is validated on the server and all queries are parameterised.
- The AI and contact endpoints are rate limited.

## 10. AI feature specifications

### 10.1 Suitability checker
- **Input:** item name, suits list and the user's question or plot size.
- **Rule:** code parses the plot size and decides yes or no from the suits list. The model writes only the one-line reason.
- **Output:** `{ answer: "yes" | "no", reason: string }`.
- **No plot size in the question:** respond with a request for one.

### 10.2 Review summary
- **Trigger:** 3 or more reviews, regenerated on every new review.
- **Output:** 2 to 3 sentences and 3 to 4 tags of the form "Topic: sentiment".
- **Display:** labelled "AI-generated from client reviews".
- **Storage:** saved with the review count it was based on, so stale summaries can be detected.
- **Fallback:** if the call fails, show the average rating and reviews only.

## 11. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Main pages load in under 3 seconds on a normal connection. Images are optimised. |
| Responsiveness | Usable from 360 px mobile to desktop. |
| Accessibility | Semantic HTML, alt text, keyboard-usable forms and slider, sufficient contrast. |
| Security | See Section 9. No secrets in the repository, README or logs. |
| Reliability | Transactional bookings, no double booking, friendly error messages. |
| SEO | Unique titles and descriptions, readable URLs. |
| Availability | Public URL opens in an incognito window with no passcode. |
| Maintainability | TypeScript, consistent structure, `.env.example`, migration and seed scripts in the repo. |

## 12. Brand and UX principles

- **Name and tagline:** Space Designers, "Designed to fit your plot."
- **Palette:** ink `#1F2A27`, paper `#F6F2EA`, terracotta accent `#C4623A`, sage `#8DA399`, stone `#D9D2C5`.
- **Typography:** serif for headings (Fraunces or Playfair Display), sans-serif for body (Inter or DM Sans), monospace or tabular figures for plot sizes.
- **Look:** large photography, thin line drawings and dimension lines as dividers, generous white space.
- **Voice:** warm, confident, plain-spoken.
- **Consistency:** the "Suits your plot" tag uses the terracotta accent everywhere.
- **States:** every list and form has loading, empty and error states.

## 13. Acceptance criteria

| # | Criterion |
|---|---|
| AC-1 | A client saves a project and filters to items that suit it. |
| AC-2 | An item that does not suit shows no tag. |
| AC-3 | A client books a package and its available slots drop. |
| AC-4 | An admin adds a new plan and it appears on the site. |
| AC-5 | A logged-out visitor is redirected to login for cart, checkout and history. |
| AC-6 | A client cannot open admin pages or another client's order. |
| AC-7 | The AI checker returns yes or no with one line of reasoning from the suits list. |
| AC-8 | With 3 or more reviews, the "Clients say" summary appears with its AI label and updates on a new review. |

## 14. Test plan

| # | Test | Expected result |
|---|---|---|
| T1 | Save a project, then apply "Suits my plot" | Only matching items shown |
| T2 | Open a non-suiting item | No tag |
| T3 | Book a package | Slots decrease by one |
| T4 | Admin adds a plan | Appears on the public list |
| T5 | Checkout with an empty cart | Blocked with a message |
| T6 | Logged out, open `/cart`, `/checkout`, `/orders` | Redirect to login |
| T7 | Client opens `/admin` | Redirect or 403 |
| T8 | Client opens another client's `/orders/[id]` | 404 or 403 |
| T9 | Book an item with no slots | Blocked |
| T10 | Review from a user who has not booked | Rejected |
| T11 | Rating of 0 or 6 | Rejected |
| T12 | AI checker given "abc" | Friendly validation message |
| T13 | Contact form with empty fields | Validation errors, nothing saved |
| T14 | Site visit on a past date | Rejected |
| T15 | Location button with permission denied | Clear message, manual entry works |

Eight to ten of these, plus any extras, go into the README, each marked Pass or Fail honestly.

## 15. Milestones

| Phase | Deliverable | Exit check |
|---|---|---|
| 0 | Repository, PLAN.md, CLAUDE.md, scaffold, environment | App runs locally and deploys |
| 1 | Schema, RLS, seed data | 30+ items, 10+ plot sizes and types present |
| 2 | Authentication and roles | Sign-up, login and role guard work |
| 3 | Public pages | Home, About, Services, Portfolio, Contact work |
| 4 | Catalogue, profile, suitability | Tag and filter match AC-1 and AC-2 |
| 5 | Cart, checkout, bookings, history | AC-3 and T5, T9 pass |
| 6 | Admin | AC-4 passes |
| 7 | Phase B features | AC-5 to AC-8 pass |
| 8 | Phase C extras | At least three delivered |
| 9 | Security pass and QA | All tests run and recorded |
| 10 | Deploy and submit | Live URL works in incognito, README complete |

## 16. Assumptions, dependencies and risks

### Assumptions
- Payment is simulated only, and no real card data is handled.
- Plot sizes are expressed in feet as width x length.
- All prices are in Indian rupees.
- Image assets are licensed or free to use.

### Dependencies
- Supabase project (database, auth, storage).
- Vercel project linked to the GitHub repository.
- Google Gemini API key for the AI features.
- Browser geolocation support for "Use my location".

### Risks
| Risk | Impact | Mitigation |
|---|---|---|
| RLS policies wrong or too open | Data exposure | Server-side checks plus RLS, tested with two clients and one admin |
| Overselling slots | Incorrect bookings | Single transactional function and a non-negative constraint |
| Incorrect AI yes or no | Loss of trust | Code decides, model only phrases the reason |
| Supabase free tier pauses | Live URL fails | Open the site before demos and on submission day |
| Secrets leaked in repo or logs | Security failure | `.env` ignored, scan before every push |
| Scope creep | Core unfinished | Finish Phase A before B, and B before C |
| Image licensing | Legal or quality issue | Use licensed or free images and record sources |

## 17. Deliverables

| Item | Description |
|---|---|
| Live URL | Public, no passcode, opens in a private window |
| GitHub repository | Public, built from an empty folder |
| `PRD.md` | This document |
| `PLAN.md` | Ordered build plan, written before prompting |
| `CLAUDE.md` | Rules and context given to Claude Code |
| `TODO.md` | Execution checklist |
| `logs/` | Every Claude Code session exported, with keys and passwords removed |
| `README.md` | Live URL, stack, database, additions beyond the minimum, and the 8 to 10 item test list |

## 18. Open questions

| # | Question | Default if undecided |
|---|---|---|
| Q1 | Which Gemini model runs the checker and summary? | A fast, low-cost Gemini Flash model |
| Q2 | Do bundles use each item's slots or their own count? | Each item's slots |
| Q3 | Is the cart also the shortlist? | Yes, one list |
| Q4 | Image source: stock, generated or placeholders? | Licensed or free stock |
| Q5 | Should the contact form also send an email? | Save to database only |

## 19. Glossary

| Term | Meaning |
|---|---|
| Plot | The piece of land a project is built on |
| Plot size | Width x length in feet, for example 30x40 |
| Suits list | The plot sizes and project types an item is designed for |
| Slot | One bookable unit of a package or consultation |
| Bundle | Several items sold together at a reduced total |
| Site visit | Paid visit to the client's plot, Rs 999 |
| RLS | Row Level Security, database rules limiting row access per user |
| RPC | A database function called from the application |
