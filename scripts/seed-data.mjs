// Seed content for Plotline Studio. Prices in rupees, areas in sq ft.
// All names, places, reviews and numbers are sample data for the demo.

export const plotSizes = [
  [20, 30], [20, 40], [25, 40], [25, 50], [30, 40],
  [30, 50], [40, 40], [40, 60], [50, 80], [60, 90],
].map(([w, l]) => ({ label: `${w}x${l}`, width_ft: w, length_ft: l }));

export const projectTypes = [
  { slug: "residential", label: "Residential" },
  { slug: "commercial", label: "Commercial" },
  { slug: "interior", label: "Interior" },
  { slug: "landscape", label: "Landscape" },
];

export const categories = [
  { slug: "house-plans", label: "House plans" },
  { slug: "interiors", label: "Interiors" },
  { slug: "landscape", label: "Landscape" },
  { slug: "commercial", label: "Commercial" },
  { slug: "consultation", label: "Consultation" },
];

const ALL = "ALL";
const RES = ["residential"];

// slug, name, category, kind, price, area, beds, floors, slotsTotal, slotsAvailable, plots, types, art, description
export const items = [
  // House plans
  ["terrace-1bhk-compact", "Terrace 1BHK Compact", "house-plans", "plan", 9500, 600, 1, 1, 20, 20, ["20x30"], RES, "house",
    "A compact one-bedroom home with an open living area and a usable terrace. Drawn for narrow 20x30 plots."],
  ["nook-2bhk-compact", "Nook 2BHK Compact", "house-plans", "plan", 14000, 900, 2, 1, 20, 18, ["20x40", "25x40"], RES, "house",
    "Two bedrooms and a shared courtyard light well, planned for 20x40 and 25x40 plots."],
  ["aangan-2bhk-courtyard", "Aangan 2BHK Courtyard", "house-plans", "plan", 18000, 1200, 2, 1, 20, 14, ["30x40", "25x40"], RES, "house",
    "A single-storey home built around a small open courtyard that brings light and air into every room."],
  ["verandah-3bhk-duplex", "Verandah 3BHK Duplex", "house-plans", "plan", 26500, 1850, 3, 2, 12, 3, ["30x40", "30x50"], RES, "house",
    "A two-storey family home with a deep front verandah, three bedrooms and a double-height living room."],
  ["sadan-3bhk-single-floor", "Sadan 3BHK Single Floor", "house-plans", "plan", 22000, 1500, 3, 1, 15, 12, ["30x50", "25x50"], RES, "house",
    "Three bedrooms on one level with a long garden side, suited to deeper 30x50 and 25x50 plots."],
  ["prakash-3bhk-north-light", "Prakash 3BHK North Light", "house-plans", "plan", 20000, 1400, 3, 1, 15, 15, ["25x50"], RES, "house",
    "Rooms arranged along a north-facing light strip for soft daylight without heat. Drawn only for 25x50."],
  ["haveli-4bhk-villa", "Haveli 4BHK Villa", "house-plans", "plan", 42000, 2800, 4, 2, 6, 1, ["40x60"], RES, "house",
    "A four-bedroom villa with a central court, home office and a covered porch for two cars."],
  ["cornerstone-3bhk-40x40", "Cornerstone 3BHK", "house-plans", "plan", 28000, 1900, 3, 2, 10, 9, ["40x40"], RES, "house",
    "A square-plot plan with a corner entrance, three bedrooms and a terrace garden."],
  ["grand-5bhk-estate", "Grand 5BHK Estate", "house-plans", "plan", 68000, 4200, 5, 2, 4, 3, ["50x80"], RES, "house",
    "Five bedrooms, a family lounge and a separate guest wing, planned for generous 50x80 plots."],
  ["sovereign-6bhk-60x90", "Sovereign 6BHK Residence", "house-plans", "plan", 85000, 5200, 6, 3, 3, 3, ["60x90"], RES, "house",
    "A three-storey residence with six bedrooms, a lift core and landscaped forecourt."],

  // Interiors
  ["warm-minimal-interiors", "Warm Minimal Interiors", "interiors", "package", 120000, 1200, null, null, 8, 5, ["30x40", "30x50", "25x40"], ["interior", "residential"], "interior",
    "Layouts, joinery and finishes in a calm, warm palette for a 2 to 3 bedroom home."],
  ["compact-smart-interiors", "Compact Smart Interiors", "interiors", "package", 70000, 600, null, null, 10, 8, ["20x30", "20x40"], ["interior", "residential"], "interior",
    "Space-saving furniture, storage and lighting for small homes."],
  ["modern-kitchen-wardrobe", "Modern Kitchen and Wardrobes", "interiors", "package", 95000, 400, null, null, 10, 7, ["30x40", "25x50", "30x50"], ["interior", "residential"], "interior",
    "A full modular kitchen and bedroom wardrobes, designed and detailed to your plan."],
  ["luxe-villa-interiors", "Luxe Villa Interiors", "interiors", "package", 280000, 2800, null, null, 2, 1, ["40x60", "50x80"], ["interior", "residential"], "interior",
    "Whole-villa interior design with bespoke furniture and lighting layouts."],
  ["office-fitout-essentials", "Office Fit-out Essentials", "interiors", "package", 150000, 1500, null, null, 6, 6, ["25x40", "30x50"], ["interior", "commercial"], "interior",
    "Workstations, meeting rooms and reception, planned for small and mid-size offices."],

  // Landscape
  ["courtyard-garden-pack", "Courtyard Garden Pack", "landscape", "package", 35000, 400, null, null, 8, 6, ["30x40", "30x50"], ["landscape", "residential"], "landscape",
    "Planting, seating and a small water feature for the open space on a 30x40 or 30x50 plot."],
  ["terrace-garden-kit", "Terrace Garden Kit", "landscape", "package", 18000, 200, null, null, 8, 5, ["20x30", "20x40"], ["landscape", "residential"], "landscape",
    "Planters, shade and drip irrigation for a rooftop or terrace."],
  ["villa-landscape-master", "Villa Landscape Master Plan", "landscape", "package", 120000, 3000, null, null, 4, 3, ["40x60", "50x80", "60x90"], ["landscape", "residential"], "landscape",
    "A full landscape master plan with lawns, paths, lighting and mature trees."],
  ["front-yard-entry-design", "Front Yard Entry Design", "landscape", "package", 22000, 250, null, null, 3, 0, ["25x40", "25x50", "30x40"], ["landscape", "residential"], "landscape",
    "A welcoming entry with paving, planting and a gate detail. Currently fully booked."],

  // Commercial
  ["shopfront-commercial-plan", "Shopfront Commercial Plan", "commercial", "plan", 22000, 1000, null, 2, 10, 9, ["20x40"], ["commercial"], "commercial",
    "A street-facing shop with storage and a mezzanine office."],
  ["showroom-two-floor", "Two-Floor Showroom", "commercial", "plan", 55000, 2400, null, 2, 6, 4, ["30x50", "40x40"], ["commercial"], "commercial",
    "A double-height display floor with a service area and staff facilities above."],
  ["clinic-layout-plan", "Clinic Layout Plan", "commercial", "plan", 30000, 1100, null, 1, 8, 8, ["25x40"], ["commercial"], "commercial",
    "Reception, two consulting rooms and a treatment room with clear patient flow."],

  // Consultation
  ["architect-consultation-1h", "Architect Consultation, 1 Hour", "consultation", "consultation", 1500, null, null, null, 30, 24, ALL, ALL, "consult",
    "One hour with an architect to review your brief, plot and budget."],
  ["plot-feasibility-review", "Plot Feasibility Review", "consultation", "consultation", 3500, null, null, null, 15, 12, ALL, ALL, "consult",
    "A written review of what your plot allows: setbacks, floor area and best orientation."],
  ["design-brief-workshop", "Design Brief Workshop", "consultation", "consultation", 6000, null, null, null, 10, 9, ALL, ALL, "consult",
    "A half-day workshop that turns your needs into a clear design brief."],
];

// Bundles: sold as one item at a lower total. parts are item slugs.
export const bundles = [
  {
    slug: "full-home-bundle-30x40",
    name: "Full Home Bundle, 30x40",
    price: 159000,
    slots: [8, 3],
    parts: ["verandah-3bhk-duplex", "warm-minimal-interiors", "courtyard-garden-pack"],
    description: "Architecture, interiors and landscape for a 30x40 plot, at a lower total than buying each separately.",
  },
  {
    slug: "starter-home-bundle-20x30",
    name: "Starter Home Bundle, 20x30",
    price: 84000,
    slots: [8, 8],
    parts: ["terrace-1bhk-compact", "compact-smart-interiors", "terrace-garden-kit"],
    description: "A complete small home: plan, interiors and terrace garden for a 20x30 plot.",
  },
];

export const portfolio = [
  ["lakeview-residence-pune", "Lakeview Residence", "Pune", 2400, 2024, "house",
    "A two-storey home facing a lake, with deep verandahs and a shaded courtyard."],
  ["sunrise-duplex-nashik", "Sunrise Duplex", "Nashik", 1850, 2023, "house",
    "A duplex on a 30x40 plot with a double-height living room."],
  ["courtyard-house-indore", "Courtyard House", "Indore", 1500, 2023, "house",
    "A single-floor home organised around an open courtyard."],
  ["atelier-office-bengaluru", "Atelier Office", "Bengaluru", 1800, 2024, "interior",
    "A small design studio with flexible desks and a light-filled meeting room."],
  ["terrace-retreat-mumbai", "Terrace Retreat", "Mumbai", 600, 2022, "landscape",
    "A rooftop garden with shade structures and low-water planting."],
  ["harvest-clinic-nagpur", "Harvest Clinic", "Nagpur", 1100, 2024, "commercial",
    "A family clinic with a calm waiting area and clear patient flow."],
  ["stone-villa-jaipur", "Stone Villa", "Jaipur", 4200, 2022, "house",
    "A five-bedroom villa clad in local sandstone."],
  ["market-street-shops-surat", "Market Street Shops", "Surat", 3000, 2023, "commercial",
    "A row of six shopfronts with a shared arcade."],
  ["garden-bungalow-kochi", "Garden Bungalow", "Kochi", 2100, 2021, "landscape",
    "A bungalow set in a tropical garden with a pond and winding paths."],
  ["loft-apartment-hyderabad", "Loft Apartment", "Hyderabad", 1300, 2024, "interior",
    "A warm, minimal apartment interior with custom joinery."],
].map(([slug, title, location, area_sqft, year, art, description]) => ({
  slug, title, location, area_sqft, year, art, description,
}));
// The first four portfolio projects also get before/after images for the slider.
export const portfolioWithBeforeAfter = portfolio.slice(0, 4).map((p) => p.slug);

// Demo accounts. Emails use example.com; passwords are generated at seed time.
export const demoUsers = [
  { key: "admin", email: "plotline-admin@example.com", name: "Anita Rao", role: "admin" },
  { key: "meera", email: "plotline-meera@example.com", name: "Meera Kulkarni", role: "client" },
  { key: "rahul", email: "plotline-rahul@example.com", name: "Rahul Deshmukh", role: "client" },
  { key: "anita", email: "plotline-anita@example.com", name: "Anita Joshi", role: "client" },
  { key: "vikram", email: "plotline-vikram@example.com", name: "Vikram Shah", role: "client" },
  { key: "sana", email: "plotline-sana@example.com", name: "Sana Khan", role: "client" },
];

export const demoProjects = [
  { user: "meera", name: "Our Pune home", type: "residential", city: "Pune", pincode: "411001", plot: "30x40", floors: 2, budget: 4000000, active: true },
  { user: "rahul", name: "Nagpur clinic", type: "commercial", city: "Nagpur", pincode: "440001", plot: "25x40", floors: 1, budget: 2500000, active: true },
];

// user, item slug, rating, review text. Each also creates a paid order so the review is allowed.
export const demoReviews = [
  ["meera", "verandah-3bhk-duplex", 5, "The team replied within hours and the drawings were detailed enough for our contractor to start without questions."],
  ["rahul", "verandah-3bhk-duplex", 5, "Clear communication throughout. The verandah and living room work beautifully on our plot."],
  ["anita", "verandah-3bhk-duplex", 4, "Lovely layout and very responsive. Revisions took a week longer than promised."],
  ["vikram", "verandah-3bhk-duplex", 5, "Good value. The structural notes saved us from two mistakes on site."],
  ["sana", "verandah-3bhk-duplex", 4, "Great design, but the approval paperwork was slow to arrive."],
  ["meera", "aangan-2bhk-courtyard", 5, "The courtyard makes the whole house feel open and bright."],
  ["anita", "aangan-2bhk-courtyard", 4, "Practical plan. We adjusted the kitchen size and the team helped quickly."],
  ["rahul", "haveli-4bhk-villa", 5, "Generous spaces and a thoughtful plan for a large family."],
  ["meera", "warm-minimal-interiors", 5, "Calm palette and excellent joinery details."],
  ["vikram", "warm-minimal-interiors", 4, "Beautiful result. Delivery of some materials ran late."],
  ["sana", "warm-minimal-interiors", 4, "Very organised designers who respected our budget."],
];

export const verandahSummary = {
  summary_text:
    "Clients praise the clear drawings and quick replies from the team. Most found the layout easy to build from. A few say revisions and approval paperwork took longer than promised.",
  tags: ["Communication: great", "Drawings: detailed", "Timelines: slow"],
};
