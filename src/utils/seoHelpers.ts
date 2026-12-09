/**
 * Technical SEO Helper Utilities for WallifyStore
 *
 * Provides automated, data-driven title generation, alt text,
 * canonical URL builders, legacy slug resolution, and schema helpers.
 */

import { SITE_URL } from '../data/config';
import { LEGACY_PRODUCT_ALIASES } from '../data/legacyProductAliases';

/** Normalize arbitrary text into a lowercase hyphenated URL slug. */
export function slugifyText(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

/**
 * Cleans raw product titles that might contain legacy repetitive suffixes.
 * E.g. "Abstract 001 Minimalist Abstract Poster – Premium Matte Finish" -> "Abstract 001"
 */
export function getCleanPosterName(rawTitle: string): string {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/\s+Minimalist\s+[A-Za-z0-9\s]+Poster\s+–\s+Premium\s+Matte\s+Finish/gi, '')
    .replace(/\s+Poster\s+–\s+Premium\s+Matte\s+Finish/gi, '')
    .trim();
}

const CATALOG_CODE_PATTERN = '(?:[A-Za-z]+\\s+(?:[A-Za-z0-9]+-)?\\d{2,})';
const TRAILING_CODE_RE = new RegExp(`^(.*?)\\s+[–-]\\s+(${CATALOG_CODE_PATTERN})$`);
const LEADING_CODE_RE = new RegExp(`^(${CATALOG_CODE_PATTERN})\\s+[–-]\\s+(.*)$`);

/**
 * Split a standardized poster title into its descriptive display name and catalog ID code.
 * Supports both "<Display Name> – <ID Code>" and legacy "<ID Code> – <Display Name>" formats.
 */
export function splitPosterTitle(rawTitle: string): { displayName: string; idCode: string } {
  const clean = getCleanPosterName(rawTitle);
  if (!clean) return { displayName: '', idCode: '' };

  const trailing = clean.match(TRAILING_CODE_RE);
  if (trailing) {
    return {
      displayName: trailing[1].trim(),
      idCode: trailing[2].trim(),
    };
  }

  const leading = clean.match(LEADING_CODE_RE);
  if (leading) {
    return {
      idCode: leading[1].trim(),
      displayName: leading[2].trim(),
    };
  }

  const sepIdx = clean.indexOf(' – ');
  if (sepIdx !== -1) {
    return {
      displayName: clean.slice(0, sepIdx).trim(),
      idCode: clean.slice(sepIdx + 3).trim(),
    };
  }

  return { displayName: clean, idCode: '' };
}

/**
 * Reconstruct legacy "<ID Code> – <Display Name>" string so canonical URL slugs
 * remain stable when visible titles use "<Display Name> – <ID Code>".
 */
function getLegacySlugBase(rawTitle: string): string {
  const { displayName, idCode } = splitPosterTitle(rawTitle);
  return idCode ? `${idCode} – ${displayName}` : displayName;
}

function combineBaseAndSeoSlug(baseName: string, seoTitle?: string): string {
  if (seoTitle && seoTitle.trim().length > 0) {
    const cleanSeo = seoTitle
      .replace(/\s+–\s+.*$/g, '')
      .replace(/Wall\s+Poster/gi, '')
      .replace(/Poster/gi, '')
      .trim();

    const prefix = baseName.toLowerCase();
    const seoLower = cleanSeo.toLowerCase();
    const combined = seoLower.includes(prefix) ? cleanSeo : `${baseName} ${cleanSeo}`;

    return slugifyText(combined);
  }

  return slugifyText(baseName);
}

/**
 * Generates an SEO-optimized URL slug that incorporates the descriptive subject/car name
 * while preserving the folder/collection identifier.
 */
export function getProductSlug(product: { id?: string; title: string; seoTitle?: string }): string {
  return combineBaseAndSeoSlug(getLegacySlugBase(product.title), product.seoTitle);
}

/** Slug from the bare clean product title without seoTitle concatenation (e.g. Dec 2 sitemap slugs). */
export function getBareTitleSlug(product: { title: string }): string {
  return slugifyText(getLegacySlugBase(product.title));
}

/** Slug of the catalog code (e.g. "automotive-001", "automotive-a1-001", "mollywood-001"). */
export function getIdCodeSlug(product: { title: string }): string {
  const { idCode } = splitPosterTitle(product.title);
  return idCode ? slugifyText(idCode) : '';
}

/** Slug of the descriptive poster name without the catalog code (used by pre-Dec-2 Anime/Auto URLs). */
export function getDisplayTitleSlug(product: { title: string }): string {
  const { displayName } = splitPosterTitle(product.title);
  return slugifyText(displayName);
}

/** Pre-Dec-2 slug combining descriptive poster name and seoTitle without the catalog code. */
export function getDisplayTitlePlusSeoSlug(product: { title: string; seoTitle?: string }): string {
  const { displayName } = splitPosterTitle(product.title);
  return combineBaseAndSeoSlug(displayName, product.seoTitle);
}

/** Build canonical pathname (/posters/:category/:slug) for a product. */
export function getCanonicalProductPath(product: {
  id?: string;
  title: string;
  category: string;
  seoTitle?: string;
}): string {
  return `/posters/${product.category.toLowerCase()}/${getProductSlug(product)}`;
}

/** Build absolute self-referencing canonical URL for a product. */
export function getCanonicalProductUrl(product: {
  id?: string;
  title: string;
  category: string;
  seoTitle?: string;
}): string {
  return `${SITE_URL}${getCanonicalProductPath(product)}`;
}

/** Exact legacy Nov-2026 Anime slug where word "print" was later dropped from title. */
const LEGACY_PRODUCT_ID_BY_KEY: Record<string, string> = {
  'anime:death-note-l-light-ryuk-vintage-manga-print-poster': 'p185',
};

/**
 * Category-scoped, priority-ordered product resolver for /posters/:category/:slug.
 * Enforces category matching and resolves canonical slugs first so prefix fallbacks
 * can never hijack another product's canonical URL.
 */
export function resolveProductFromPath<
  T extends { id: string; title: string; category: string; seoTitle?: string; label?: string }
>(catalog: readonly T[], pathname: string): T | null {
  const match = pathname.toLowerCase().match(/^\/posters\/([a-z0-9_-]+)\/([a-z0-9_-]+)\/?$/);
  if (!match) return null;

  const [, catSlug, slug] = match;
  const inCategory = catalog.filter((p) => p.category.toLowerCase() === catSlug);
  if (inCategory.length === 0) return null;

  const directMatch =
    inCategory.find((p) => getProductSlug(p) === slug) ||
    inCategory.find((p) => getBareTitleSlug(p) === slug) ||
    inCategory.find((p) => slugifyText(getCleanPosterName(p.title)) === slug) ||
    inCategory.find((p) => getIdCodeSlug(p) === slug) ||
    inCategory.find((p) => getDisplayTitleSlug(p) === slug) ||
    inCategory.find((p) => getDisplayTitlePlusSeoSlug(p) === slug);
  if (directMatch) return directMatch;

  const legacyId =
    LEGACY_PRODUCT_ID_BY_KEY[`${catSlug}:${slug}`] ||
    LEGACY_PRODUCT_ALIASES[`${catSlug}/${slug}`];
  if (legacyId) {
    const legacyMatch = inCategory.find((p) => p.id.toLowerCase() === legacyId);
    if (legacyMatch) return legacyMatch;
  }

  return (
    inCategory.find((p) => {
      const code = getIdCodeSlug(p);
      return Boolean(code) && slug.startsWith(`${code}-`);
    }) ||
    inCategory.find((p) => p.id.toLowerCase() === slug) ||
    null
  );
}


/**
 * Builds standard On-Page <title> (50-60 characters, primary keyword first, brand last).
 * Pattern: "[Poster Name] Poster – [Size/Type] Wall Art | WallifyStore"
 */
export function buildPosterMetaTitle(rawTitle: string, category: string, sizeLabel: string): string {
  const cleanName = ensureSinglePosterSuffix(
    getCleanPosterName(rawTitle),
    `${category} Wall Poster`
  );
  const base = `${cleanName} – ${sizeLabel} Wall Art | WallifyStore`;
  if (base.length <= 60) return base;
  return `${cleanName} – ${sizeLabel} | WallifyStore`;
}

/**
 * Builds high-converting, benefit-driven Meta Description (140-160 characters).
 */
export function buildPosterMetaDescription(rawTitle: string, category: string): string {
  const cleanName = getCleanPosterName(rawTitle);
  return `Buy ${cleanName} ${category} wall poster online in India. Printed on thick 300 GSM matte art paper with fade-resistant inks. Fast delivery. Order now!`;
}

/**
 * Generates descriptive image alt text (8 to 15 words, under 125 characters).
 * Describes what is visibly depicted + primary keyword naturally without "image of".
 */
export function generatePosterAltText(rawTitle: string, category: string, customAlt?: string): string {
  if (customAlt && customAlt.trim().length > 0) return customAlt;
  const cleanName = getCleanPosterName(rawTitle);
  return `${cleanName} ${category.toLowerCase()} wall poster printed on high quality glare-free matte art paper`;
}

/**
 * Generates human-friendly caption line for <figure><figcaption>.
 */
export function generatePosterCaption(rawTitle: string, category: string, sizeLabel: string): string {
  const cleanName = getCleanPosterName(rawTitle);
  return `${cleanName} • ${category} Wall Art • Available in ${sizeLabel} & Custom Sizes`;
}

/**
 * Generates unique, natural product description (80-130 words).
 * Covers subject, art style, 300 GSM paper, archival inks, framing, and ideal room placement.
 */
export function generatePosterProductDescription(rawTitle: string, category: string): string {
  const cleanName = getCleanPosterName(rawTitle);
  const cat = category.toLowerCase();

  let roomPlacement = 'bedroom, living room, study area, or modern workspace';
  let vibe = 'contemporary aesthetic';

  if (cat.includes('anime')) {
    roomPlacement = 'bedroom, gaming setup, college hostel, or creative studio';
    vibe = 'vibrant anime aesthetic with crisp linework';
  } else if (cat.includes('auto')) {
    roomPlacement = 'garage, bedroom, home office, or lounge';
    vibe = 'high-octane automotive energy and precision styling';
  } else if (cat.includes('movie') || cat.includes('hollywood') || cat.includes('mollywood') || cat.includes('tamil')) {
    roomPlacement = 'home theater, entertainment corner, bedroom, or living room';
    vibe = 'cinematic nostalgia and iconic visual storytelling';
  } else if (cat.includes('football')) {
    roomPlacement = 'sports corner, bedroom, gym, or game room';
    vibe = 'stadium adrenaline and legendary sporting legacy';
  } else if (cat.includes('quote')) {
    roomPlacement = 'study desk, home office, workstation, or personal gym';
    vibe = 'focused, minimalist motivation and clean typography';
  }

  return `Transform your walls with the ${cleanName} ${category} wall poster from WallifyStore. Precision-printed on premium 300 GSM thick archival art paper, this print delivers vivid colors, deep contrast, and a glare-free matte finish designed to resist fading for years. Perfect for styling your ${roomPlacement}, it brings a ${vibe} to any interior. Available in A6, A5, A4, and A3 formats with optional crystal-clear acrylic framing for instant, hassle-free display.`;
}

// ---------------------------------------------------------------------------
// Automotive-scoped SEO & topical clustering helpers
// ---------------------------------------------------------------------------

export interface AutomotiveSubcollection {
  id: string;
  label: string;
  shortLabel: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  description: string;
  matches: (text: string) => boolean;
}

export const AUTOMOTIVE_SUBCOLLECTIONS: readonly AutomotiveSubcollection[] = [
  {
    id: 'jdm',
    label: 'JDM & Japanese Legends',
    shortLabel: 'JDM',
    h1: 'JDM Car Posters – Skyline GT-R, Supra MK4 & RX-7',
    metaTitle: 'JDM Posters India – Skyline GT-R, Supra MK4 & RX-7 | WallifyStore',
    metaDescription:
      'Shop 120+ JDM car wall posters online in India: Nissan Skyline GT-R R34/R35, Toyota Supra MK4, Mazda RX-7, NSX & Evo on 300 GSM matte paper.',
    metaKeywords:
      'jdm posters india, nissan skyline gtr poster, r34 wall poster, toyota supra mk4 poster, rx7 poster, japanese car wall art',
    description: 'Nissan Skyline GT-R R34/R35, Toyota Supra MK4, Mazda RX-7, Honda NSX, Celica & Mitsubishi Evo posters.',
    matches: (t) =>
      /\b(jdm|skyline|gt-?r|r34|r35|r32|supra|mk4|rx-?7|nsx|silvia|s15|s13|240sx|evo|lancer|impreza|miata|mx-5|ae86|civic|3000gt|fairlady|350z|370z|datsun|nissan|toyota|mazda|honda|subaru|mitsubishi|lexus\s+lfa)\b/i.test(t),
  },
  {
    id: 'porsche',
    label: 'Porsche Wall Art',
    shortLabel: 'Porsche',
    h1: 'Porsche 911 GT3 RS, Carrera & Turbo Wall Posters',
    metaTitle: 'Porsche Posters India – 911 GT3 RS, Carrera & 962 Art | WallifyStore',
    metaDescription:
      'Buy 120+ Porsche wall posters in India featuring 911 GT3 RS, Carrera, Turbo S & classic air-cooled prints on 300 GSM matte paper with optional frames.',
    metaKeywords:
      'porsche poster india, porsche 911 gt3 rs poster, porsche wall art, porsche blueprint poster, porsche framed poster india',
    description: 'Porsche 911 GT3 RS, Carrera, Turbo S, 918 Spyder, 962 & classic air-cooled prints.',
    matches: (t) => /\b(porsche|gt3|gt2|911|carrera|taycan|918|cayman|boxster|964|992|962)\b/i.test(t),
  },
  {
    id: 'f1',
    label: 'Formula 1 & Motorsport',
    shortLabel: 'F1',
    h1: 'Formula 1 & F1 Driver Wall Posters',
    metaTitle: 'Formula 1 & F1 Posters India – Ferrari, Red Bull & Drivers | WallifyStore',
    metaDescription:
      'Shop Formula 1 wall posters in India: Charles Leclerc, Max Verstappen, Ayrton Senna, Ferrari SF-24, Red Bull & Mercedes F1 prints on 300 GSM matte paper.',
    metaKeywords:
      'f1 posters india, formula 1 wall posters, max verstappen poster, charles leclerc poster, ayrton senna poster, f1 room decor',
    description: 'Formula 1 race cars, Scuderia Ferrari, Red Bull Racing, Mercedes-AMG Petronas, Verstappen, Leclerc & Senna art.',
    matches: (t) =>
      /\b(f1|formula\s*1|formula\s*one|verstappen|hamilton|leclerc|ayrton\s*senna|schumacher|red\s*bull\s*racing|petronas|w15|sf-?24|mcl38|grand\s*prix|scuderia\s*ferrari\s*#?16|ferrari\s*no\s*16)\b/i.test(t),
  },
  {
    id: 'bmw',
    label: 'BMW M Series',
    shortLabel: 'BMW',
    h1: 'BMW M3 E30, M4 & M5 Wall Posters',
    metaTitle: 'BMW Posters India – E30 M3, M4 Competition & M5 Art | WallifyStore',
    metaDescription:
      'Explore 100+ BMW wall posters in India: E30 M3, M4 Competition, M5 E28, E46 & Motorsport spec art printed on thick 300 GSM matte paper.',
    metaKeywords:
      'bmw poster india, bmw m3 e30 poster, bmw m4 poster, bmw m5 wall art, bmw car posters for room',
    description: 'BMW E30 M3, M4 Competition, M5, E36, E46 & Motorsport heritage posters.',
    matches: (t) => /\b(bmw|e30|e36|e46|e92|m3|m4|m5|m8|3\.0\s*csl)\b/i.test(t),
  },
  {
    id: 'ferrari',
    label: 'Ferrari Supercars',
    shortLabel: 'Ferrari',
    h1: 'Ferrari F40, LaFerrari & Scuderia Wall Posters',
    metaTitle: 'Ferrari Posters India – F40, LaFerrari, SF90 & F1 Art | WallifyStore',
    metaDescription:
      'Shop 45+ Ferrari wall posters online in India: Ferrari F40 Rosso Corsa, LaFerrari, SF90, F8 & Scuderia prints on 300 GSM archival matte paper.',
    metaKeywords:
      'ferrari poster india, ferrari f40 poster, laferrari wall art, scuderia ferrari poster, red supercar poster',
    description: 'Ferrari F40, LaFerrari, SF90, 488 Pista, F8, Testarossa & Maranello icons.',
    matches: (t) => /\b(ferrari|f40|f50|laferrari|enzo|sf90|488|458|296|testarossa|monza)\b/i.test(t),
  },
  {
    id: 'lamborghini',
    label: 'Lamborghini Posters',
    shortLabel: 'Lamborghini',
    h1: 'Lamborghini Aventador SVJ, Countach & Diablo Posters',
    metaTitle: 'Lamborghini Posters India – Aventador SVJ & Countach | WallifyStore',
    metaDescription:
      'Buy Lamborghini wall posters in India featuring Aventador SVJ, Countach, Diablo & Huracán prints on 300 GSM matte paper with free India delivery.',
    metaKeywords:
      'lamborghini poster india, aventador svj poster, countach wall poster, lamborghini diablo art, supercar room posters',
    description: 'Lamborghini Aventador SVJ, Countach, Diablo, Huracán & Revuelto wall prints.',
    matches: (t) => /\b(lamborghini|aventador|huracan|countach|diablo|revuelto|svj|murcielago|gallardo)\b/i.test(t),
  },
  {
    id: 'mercedes-mclaren',
    label: 'Mercedes-AMG & McLaren',
    shortLabel: 'AMG & McLaren',
    h1: 'Mercedes-AMG & McLaren Supercar Posters',
    metaTitle: 'Mercedes-AMG & McLaren Posters India – G63, GT & 765LT | WallifyStore',
    metaDescription:
      'Shop 50+ Mercedes-AMG & McLaren posters online in India: AMG GT Black Series, Brabus G63, 190E Evo II, McLaren Senna & 765LT on 300 GSM matte paper.',
    metaKeywords:
      'mercedes amg poster india, brabus g63 poster, mclaren senna poster, mclaren 765lt wall art, amg gt black series poster',
    description: 'Mercedes-AMG GT Black Series, G63 Brabus, 190E Evo II, McLaren 765LT, P1 & Senna posters.',
    matches: (t) => /\b(mercedes|amg|brabus|g-?63|g-?wagon|w140|w124|190e|mclaren|765lt|720s|mclaren\s+p1|mclaren\s+senna)\b/i.test(t),
  },
  {
    id: 'muscle',
    label: 'Muscle Cars & Ford',
    shortLabel: 'Muscle',
    h1: 'Mustang, Shelby & American Muscle Car Posters',
    metaTitle: 'Mustang & Muscle Car Posters India – Shelby, Charger & Camaro | WallifyStore',
    metaDescription:
      'Buy 90+ Ford Mustang Shelby GT350/GT500, Dark Horse, Dodge Challenger, Charger & Corvette wall posters in India on 300 GSM matte paper.',
    metaKeywords:
      'mustang poster india, ford mustang shelby poster, dodge challenger poster, american muscle car wall art, camaro corvette poster',
    description: 'Ford Mustang Shelby GT350/GT500, Dark Horse, Dodge Challenger Hellcat, Charger, Camaro & Corvette prints.',
    matches: (t) =>
      /\b(mustang|shelby|gt350|gt500|ford\s+gt|dodge|challenger|charger|hellcat|viper|camaro|corvette|chevrolet|plymouth|pontiac|oldsmobile)\b/i.test(t),
  },
  {
    id: 'hypercars',
    label: 'Hypercars & Exotics',
    shortLabel: 'Hypercars',
    h1: 'Koenigsegg, Bugatti & Pagani Hypercar Posters',
    metaTitle: 'Hypercar Posters India – Koenigsegg, Bugatti & Pagani | WallifyStore',
    metaDescription:
      'Shop Koenigsegg Jesko & Regera, Bugatti Chiron, Pagani Utopia & Huayra hypercar wall posters in India on 300 GSM matte paper.',
    metaKeywords:
      'hypercar posters india, koenigsegg jesko poster, bugatti chiron poster, pagani wall art, exotic car posters',
    description: 'Koenigsegg Jesko & Regera, Bugatti Chiron, Pagani Huayra/Utopia & Aston Martin prints.',
    matches: (t) => /\b(koenigsegg|jesko|regera|agera|bugatti|chiron|veyron|pagani|huayra|zonda|utopia|aston\s*martin|maserati)\b/i.test(t),
  },
  {
    id: 'blueprint-spec',
    label: 'Spec & Blueprint Posters',
    shortLabel: 'Spec & Blueprint',
    h1: 'Car Spec Sheet & Technical Blueprint Posters',
    metaTitle: 'Car Spec & Blueprint Posters India – Telemetry Wall Art | WallifyStore',
    metaDescription:
      'Explore 70+ car spec sheet and chassis blueprint posters in India featuring horsepower, top-speed telemetry & CAD layouts on 300 GSM matte paper.',
    metaKeywords:
      'car spec poster india, car blueprint poster, automotive telemetry wall art, supercar spec sheet poster',
    description: 'Technical car spec sheets, horsepower telemetry & CAD blueprint artwork.',
    matches: (t) => /\b(blueprint|spec|telemetry|cad|chassis)\b/i.test(t),
  },
];

export function getAutomotiveSubcollectionById(id: string | null | undefined): AutomotiveSubcollection | null {
  if (!id) return null;
  const normalized = id.toLowerCase().trim();
  return AUTOMOTIVE_SUBCOLLECTIONS.find((s) => s.id === normalized) || null;
}

export function getAutomotiveSubcollectionPath(id: string): string {
  return `/category/automotive/${id.toLowerCase()}`;
}

export function getAutomotiveSubcollectionUrl(id: string): string {
  return `${SITE_URL}${getAutomotiveSubcollectionPath(id)}`;
}

export function matchesAutomotiveSubcollection(
  sub: AutomotiveSubcollection,
  product: { title: string; seoTitle?: string }
): boolean {
  return sub.matches(`${product.title} ${product.seoTitle || ''}`);
}

/**
 * Strip internal catalog code (e.g. "Automotive A1-042 – " or " – Automotive A1-042") from an Automotive title.
 */
export function stripAutomotiveSkuPrefix(rawTitle: string): string {
  const { displayName } = splitPosterTitle(rawTitle);
  return displayName
    .replace(/^Automotive\s+[A-Za-z0-9-]+\s+[–-]\s+/i, '')
    .replace(/\s+[–-]\s+Automotive\s+[A-Za-z0-9-]+$/i, '')
    .trim();
}

/**
 * Ensure "Poster" is not appended twice (fixes "... Poster Poster").
 */
export function ensureSinglePosterSuffix(name: string, fallback = 'Automotive Wall Poster'): string {
  const trimmed = (name || '').trim();
  if (!trimmed) return fallback;
  return /\bposters?\b/i.test(trimmed) ? trimmed : `${trimmed} Poster`;
}

/**
 * Clean human-facing product display name shared across H1, Breadcrumb, cards, and JSON-LD.
 * Preserves "[Subject] – [Category] [ID]" format without duplicating "Poster".
 */
export function getProductDisplayName(product: {
  title: string;
  category?: string;
  seoTitle?: string;
}): string {
  const clean = getCleanPosterName(product.title);
  const fallback = product.category ? `${product.category} Wall Poster` : 'Wall Poster';
  return ensureSinglePosterSuffix(clean || product.seoTitle || '', fallback);
}

/**
 * Clean human-facing product display name for Automotive H1, Breadcrumb, cards, and Product schema.
 * Preserves "[Subject] – [Category] [ID]" format without duplicating "Poster".
 */
export function buildAutomotiveProductDisplayName(product: { title: string; seoTitle?: string }): string {
  return getProductDisplayName({ ...product, category: 'Automotive' });
}

/**
 * Brand-aware Automotive <title> tag keeping keywords front-loaded and length <= 65 chars when possible.
 */
export function buildAutomotiveMetaTitle(
  product: { title: string; seoTitle?: string },
  sizeLabel: string
): string {
  const base =
    product.seoTitle && product.seoTitle.trim().length > 0
      ? product.seoTitle.trim()
      : buildPosterMetaTitle(stripAutomotiveSkuPrefix(product.title), 'Automotive', sizeLabel);

  if (/wallify/i.test(base)) return base;
  if (base.length + ' | WallifyStore'.length <= 65) return `${base} | WallifyStore`;
  if (base.length + ' | Wallify'.length <= 65) return `${base} | Wallify`;
  return base;
}

/**
 * Automotive-specific meta keywords (replaces inherited index.html Malayalam keywords).
 */
export function buildAutomotiveMetaKeywords(product: { title: string; seoTitle?: string }): string {
  const subject = stripAutomotiveSkuPrefix(product.title).replace(/\s+Poster$/i, '').trim();
  const sub = getAutomotiveSubcollection(product);
  const subPart = sub ? `${sub.shortLabel} posters, ` : '';
  return `${subject} poster, buy ${subject} wall art india, ${subPart}car posters for room, automotive posters 300 gsm, framed car posters india`;
}

/**
 * Concise, Google-Images-friendly alt text (<= 150 chars) avoiding multi-sentence fluff.
 */
export function buildAutomotiveConciseAltText(product: {
  title: string;
  seoTitle?: string;
  seoAltText?: string;
}): string {
  const rawAlt = (product.seoAltText || '').trim();
  if (rawAlt.length > 0 && rawAlt.length <= 150) {
    return rawAlt;
  }
  if (rawAlt.length > 150) {
    const firstSentence = rawAlt.split(/(?<=[.!?])\s+/)[0] || rawAlt;
    if (firstSentence.length <= 150) return firstSentence;
    const clipped = rawAlt.slice(0, 147);
    const lastSpace = clipped.lastIndexOf(' ');
    return `${(lastSpace > 80 ? clipped.slice(0, lastSpace) : clipped).replace(/[,\s]+$/, '')}.`;
  }
  const cleanSubject = stripAutomotiveSkuPrefix(product.title).replace(/\s+Poster$/i, '').trim();
  return `${cleanSubject} automotive wall poster printed on 300 GSM matte art paper`;
}

/**
 * Clean caption preserving the section name and catalog ID.
 */
export function buildAutomotiveCaption(
  product: { title: string },
  sizeLabel: string
): string {
  const cleanName = getCleanPosterName(product.title);
  return `${cleanName} • Automotive Wall Art • ${sizeLabel} & Custom Sizes`;
}

/**
 * Rich, unique Automotive product copy combining per-poster description,
 * metaDescription, paper specs, and size/frame options for non-thin HTML.
 */
export function buildAutomotiveProductLongDescription(
  product: { title: string; description?: string; metaDescription?: string },
  sizeLabel: string
): string {
  const parts: string[] = [];
  const meta = (product.metaDescription || '').trim();
  const desc = (product.description || '').trim();

  if (meta) parts.push(meta.endsWith('.') ? meta : `${meta}.`);
  if (desc && desc.toLowerCase() !== meta.toLowerCase()) {
    parts.push(desc.endsWith('.') ? desc : `${desc}.`);
  }
  if (parts.length === 0) {
    parts.push(generatePosterProductDescription(stripAutomotiveSkuPrefix(product.title), 'Automotive'));
    return parts[0];
  }

  parts.push(
    `Printed to order on 300 GSM archival matte art paper with fade-resistant HD inks, ideal for garage, bedroom, study, or gaming setups. Default ${sizeLabel} option shown; available in A6, A5, A4, and A3 sizes with optional matte black acrylic framing and free prepaid shipping across India.`
  );
  return parts.join(' ');
}

/**
 * Match an Automotive product to its primary sub-collection.
 */
export function getAutomotiveSubcollection(product: {
  title: string;
  seoTitle?: string;
  description?: string;
}): AutomotiveSubcollection | null {
  const text = `${product.title} ${product.seoTitle || ''}`;
  for (const sub of AUTOMOTIVE_SUBCOLLECTIONS) {
    if (sub.id !== 'blueprint-spec' && sub.matches(text)) {
      return sub;
    }
  }
  const blueprint = AUTOMOTIVE_SUBCOLLECTIONS.find((s) => s.id === 'blueprint-spec');
  if (blueprint && blueprint.matches(text)) return blueprint;
  return null;
}

const TOKEN_STOPWORDS = new Set([
  'automotive', 'poster', 'wall', 'art', 'print', 'spec', 'studio', 'edition',
  'classic', 'retro', 'vintage', 'matte', 'black', 'white', 'red', 'blue',
  'yellow', 'silver', 'grey', 'green', 'orange', 'purple', 'side', 'rear', 'front',
]);

/**
 * Deterministic related Automotive products (make/model/subcollection overlap)
 * for internal linking and crawl depth reduction.
 */
export function getRelatedAutomotiveProducts<
  T extends { id: string; title: string; category: string; seoTitle?: string; description?: string }
>(catalog: readonly T[], currentProduct: T, limit = 8): T[] {
  const autoItems = catalog.filter(
    (p) => p.category === 'Automotive' && p.id !== currentProduct.id
  );
  if (autoItems.length === 0) return [];

  const currentTokens = new Set(
    stripAutomotiveSkuPrefix(currentProduct.title)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 2 && !TOKEN_STOPWORDS.has(w))
  );
  const currentSub = getAutomotiveSubcollection(currentProduct);

  const scored = autoItems.map((candidate, idx) => {
    const candTokens = stripAutomotiveSkuPrefix(candidate.title)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 2 && !TOKEN_STOPWORDS.has(w));
    let score = 0;
    for (const tok of candTokens) {
      if (currentTokens.has(tok)) score += 3;
    }
    const candSub = getAutomotiveSubcollection(candidate);
    if (currentSub && candSub && currentSub.id === candSub.id) {
      score += 2;
    }
    return { candidate, score, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.slice(0, limit).map((s) => s.candidate);
}
