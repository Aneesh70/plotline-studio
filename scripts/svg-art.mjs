// Generates the placeholder illustrations used by seed items and portfolio projects.
// Pure functions, no network. Brand palette only. Replace with real photography later.

const C = {
  ink: "#1F2A27",
  paper: "#F6F2EA",
  terra: "#C4623A",
  sage: "#8DA399",
  stone: "#D9D2C5",
  sky: "#E7EDEA",
};
const ROOFS = [C.terra, "#B08968", "#6D7F78", "#8A5A44"];
const WALLS = [C.paper, "#EFE6D6", "#E9EEEA", "#F3EBDD"];

function hash(s) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}
const pick = (arr, seed, salt = 0) => arr[(seed + salt) % arr.length];

const wrap = (inner, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 440" role="img" aria-label="${label}">` +
  `<rect width="720" height="440" fill="${C.sky}"/>${inner}</svg>\n`;

const ground = `<rect y="360" width="720" height="80" fill="${C.sage}" opacity=".5"/>`;
const win = (x, y, w = 80, h = 62) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${C.stone}" stroke="${C.ink}" stroke-width="3"/>`;

function house(slug, label) {
  const h = hash(slug);
  const roof = pick(ROOFS, h);
  const wall = pick(WALLS, h, 1);
  const style = h % 3; // 0 gable, 1 flat duplex, 2 low hip
  let body;
  if (style === 0) {
    body =
      `<rect x="140" y="180" width="440" height="180" fill="${wall}" stroke="${C.ink}" stroke-width="3"/>` +
      `<polygon points="110,184 360,76 610,184" fill="${roof}" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="330" y="260" width="60" height="100" fill="${C.ink}"/>` +
      win(180, 230) + win(460, 230);
  } else if (style === 1) {
    body =
      `<rect x="160" y="110" width="400" height="250" fill="${wall}" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="140" y="92" width="440" height="24" fill="${C.ink}"/>` +
      `<path d="M160 235 H560" stroke="${C.ink}" stroke-width="3"/>` +
      win(195, 140) + win(445, 140) + win(195, 270) + win(445, 270) +
      `<rect x="330" y="260" width="60" height="100" fill="${roof}"/>`;
  } else {
    body =
      `<rect x="120" y="230" width="480" height="130" fill="${wall}" stroke="${C.ink}" stroke-width="3"/>` +
      `<polygon points="100,232 160,160 560,160 620,232" fill="${roof}" stroke="${C.ink}" stroke-width="3"/>` +
      win(160, 262, 120, 56) + `<rect x="450" y="262" width="70" height="98" fill="${C.ink}"/>`;
  }
  const tree = `<circle cx="640" cy="320" r="38" fill="${C.sage}"/><rect x="636" y="340" width="8" height="24" fill="${C.ink}"/>`;
  return wrap(ground + body + tree, label);
}

function interior(slug, label) {
  const h = hash(slug);
  const accent = pick(ROOFS, h);
  return wrap(
    `<rect x="60" y="60" width="600" height="300" fill="${C.paper}" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="60" y="300" width="600" height="60" fill="${C.stone}"/>` +
      `<rect x="120" y="230" width="230" height="70" rx="10" fill="${accent}" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="120" y="200" width="230" height="36" rx="10" fill="${accent}" opacity=".8" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="430" y="110" width="170" height="110" fill="${C.sky}" stroke="${C.ink}" stroke-width="3"/>` +
      `<path d="M515 110 V220 M430 165 H600" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="470" y="250" width="110" height="14" fill="${C.ink}"/><rect x="480" y="264" width="8" height="36" fill="${C.ink}"/><rect x="562" y="264" width="8" height="36" fill="${C.ink}"/>` +
      `<path d="M200 80 V140" stroke="${C.ink}" stroke-width="3"/><circle cx="200" cy="150" r="16" fill="${C.terra}"/>`,
    label,
  );
}

function landscape(slug, label) {
  const h = hash(slug);
  const trees = [90, 210, 330, 470, 610]
    .map((x, i) => {
      const r = 34 + ((h >> i) % 3) * 8;
      return `<rect x="${x - 5}" y="${320 - r}" width="10" height="${r + 40}" fill="${C.ink}"/><circle cx="${x}" cy="${300 - r / 2}" r="${r}" fill="${C.sage}" stroke="${C.ink}" stroke-width="2"/>`;
    })
    .join("");
  return wrap(
    `<rect y="340" width="720" height="100" fill="${C.sage}" opacity=".6"/>` +
      `<path d="M0 410 Q180 350 360 390 T720 370" stroke="${C.stone}" stroke-width="26" fill="none"/>` +
      trees +
      `<ellipse cx="520" cy="402" rx="70" ry="18" fill="${C.sky}" stroke="${C.ink}" stroke-width="3"/>`,
    label,
  );
}

function commercial(slug, label) {
  const h = hash(slug);
  const sign = pick(ROOFS, h);
  return wrap(
    ground +
      `<rect x="110" y="120" width="500" height="240" fill="${C.paper}" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="110" y="120" width="500" height="50" fill="${sign}" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="150" y="200" width="200" height="160" fill="${C.sky}" stroke="${C.ink}" stroke-width="3"/>` +
      `<rect x="390" y="200" width="70" height="160" fill="${C.ink}"/>` +
      `<rect x="490" y="200" width="90" height="100" fill="${C.sky}" stroke="${C.ink}" stroke-width="3"/>`,
    label,
  );
}

function consult(slug, label) {
  return wrap(
    `<rect x="70" y="250" width="580" height="22" fill="${C.ink}"/><rect x="100" y="272" width="12" height="90" fill="${C.ink}"/><rect x="608" y="272" width="12" height="90" fill="${C.ink}"/>` +
      `<rect x="150" y="120" width="260" height="130" fill="${C.paper}" stroke="${C.ink}" stroke-width="3" transform="rotate(-4 280 185)"/>` +
      `<path d="M180 150 H370 M180 180 H330 M180 210 H350" stroke="${C.stone}" stroke-width="6" transform="rotate(-4 280 185)"/>` +
      `<rect x="470" y="190" width="14" height="60" fill="${C.terra}" transform="rotate(25 477 220)"/>` +
      `<rect x="520" y="200" width="70" height="50" rx="6" fill="${C.sage}" stroke="${C.ink}" stroke-width="3"/>`,
    label,
  );
}

function before(slug, label) {
  return wrap(
    `<rect y="300" width="720" height="140" fill="${C.sage}" opacity=".4"/>` +
      `<rect x="120" y="190" width="480" height="150" fill="none" stroke="${C.ink}" stroke-width="3" stroke-dasharray="12 8"/>` +
      `<path d="M120 190 L90 160" stroke="${C.terra}" stroke-width="5" stroke-linecap="round"/>` +
      `<circle cx="640" cy="300" r="26" fill="${C.sage}"/><rect x="636" y="320" width="8" height="30" fill="${C.ink}"/>`,
    label,
  );
}

export function art(kind, slug, label) {
  switch (kind) {
    case "house": return house(slug, label);
    case "interior": return interior(slug, label);
    case "landscape": return landscape(slug, label);
    case "commercial": return commercial(slug, label);
    case "consult": return consult(slug, label);
    case "before": return before(slug, label);
    default: throw new Error(`Unknown art kind: ${kind}`);
  }
}
