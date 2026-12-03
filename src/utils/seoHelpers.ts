/**
 * Technical SEO Helper Utilities for WallifyStore
 *
 * Provides automated, data-driven title generation, alt text,
 * canonical URL builders, legacy slug resolution, and schema helpers.
 */

import { SITE_URL } from '../data/config';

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

/**
 * Generates an SEO-optimized URL slug that incorporates the descriptive subject/car name
 * while preserving the folder/collection identifier.
 */
export function getProductSlug(product: { id?: string; title: string; seoTitle?: string }): string {
  const cleanName = getCleanPosterName(product.title);

  if (product.seoTitle && product.seoTitle.trim().length > 0) {
    const cleanSeo = product.seoTitle
      .replace(/\s+–\s+.*$/g, '')
      .replace(/Wall\s+Poster/gi, '')
      .replace(/Poster/gi, '')
      .trim();

    const prefix = cleanName.toLowerCase();
    const seoLower = cleanSeo.toLowerCase();
    const combined = seoLower.includes(prefix) ? cleanSeo : `${cleanName} ${cleanSeo}`;

    return slugifyText(combined);
  }

  return slugifyText(cleanName);
}

/** Slug from the bare clean product title without seoTitle concatenation (e.g. Dec 2 sitemap slugs). */
export function getBareTitleSlug(product: { title: string }): string {
  return slugifyText(getCleanPosterName(product.title));
}

/** Slug of the leading catalog code before " – " (e.g. "automotive-001", "automotive-a1-001", "mollywood-001"). */
export function getIdCodeSlug(product: { title: string }): string {
  const clean = getCleanPosterName(product.title);
  const sepIdx = clean.indexOf(' – ');
  return sepIdx === -1 ? '' : slugifyText(clean.slice(0, sepIdx));
}

/** Slug of the descriptive part after " – " (used by pre-Dec-2 Anime URLs). */
export function getDisplayTitleSlug(product: { title: string }): string {
  const clean = getCleanPosterName(product.title);
  const sepIdx = clean.indexOf(' – ');
  return sepIdx === -1 ? slugifyText(clean) : slugifyText(clean.slice(sepIdx + 3));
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

  const legacyId = LEGACY_PRODUCT_ID_BY_KEY[`${catSlug}:${slug}`];
  if (legacyId) {
    const legacyMatch = inCategory.find((p) => p.id.toLowerCase() === legacyId);
    if (legacyMatch) return legacyMatch;
  }

  return (
    inCategory.find((p) => getProductSlug(p) === slug) ||
    inCategory.find((p) => getBareTitleSlug(p) === slug) ||
    inCategory.find((p) => getIdCodeSlug(p) === slug) ||
    inCategory.find((p) => getDisplayTitleSlug(p) === slug) ||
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
  const cleanName = getCleanPosterName(rawTitle);
  const base = `${cleanName} Poster – ${sizeLabel} Wall Art | WallifyStore`;
  if (base.length <= 60) return base;
  return `${cleanName} Wall Poster – ${sizeLabel} | WallifyStore`;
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
