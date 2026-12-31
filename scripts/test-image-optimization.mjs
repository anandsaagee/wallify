import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const {
  CLOUDINARY_WIDTHS,
  VARIANT_CONFIG,
  getImageUrl,
  getMosaicThumbnailUrl,
  getResponsiveImageAttributes,
  getThumbnailUrl,
  getPreviewUrl,
  getHeroUrl,
  isImageLoaded,
  markImageLoaded,
  isVariantImageLoaded,
  markVariantImageLoaded,
  getBestCachedImageUrl,
  preloadImageVariant,
} = loadTsModule(path.join(ROOT, 'src/utils/imageUrl.ts'));

const { buildProductPageJsonLd } = loadTsModule(path.join(ROOT, 'src/utils/productSchema.ts'));
const { SIZES, MAIN_FEED_ROWS } = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { getGridColumnCount } = loadTsModule(path.join(ROOT, 'src/utils/gridLayout.ts'));
const { shuffleArray } = loadTsModule(path.join(ROOT, 'src/utils/shuffle.ts'));

test('getImageUrl adds f_auto and q_auto for local paths and raw Cloudinary URLs', () => {
  assert.equal(
    getImageUrl('/assets/anime/anime-001.webp'),
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto/anime/anime-001.webp'
  );
  assert.equal(
    getImageUrl('/assets/automotive/automotive-001.webp', { width: 300, limit: true }),
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,c_limit,w_300/automotive/automotive-001.webp'
  );

  // Automotive batch paths (a1/a2/a3) map to root folders with .webp format
  assert.equal(
    getImageUrl('/assets/automotive/a1-001.jpg', { width: 300, limit: true }),
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,c_limit,w_300/a1/a1-001.webp'
  );
  assert.equal(
    getImageUrl('/assets/automotive/a2-015.jpg', { width: 600, limit: true }),
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,c_limit,w_600/a2/a2-015.webp'
  );
  assert.equal(
    getImageUrl('/assets/automotive/a3-137.jpg', { width: 1200, limit: true }),
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,c_limit,w_1200/a3/a3-137.webp'
  );
  assert.equal(
    getImageUrl('/assets/MUSIC/MUSIC-001.webp', { width: 300 }),
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,w_300/MUSIC/MUSIC-001.webp'
  );

  // Raw Cloudinary delivery URL without transforms gets optimized
  const rawCloudinary =
    'https://res.cloudinary.com/f3zwhcks/image/upload/v1798663772/SPIRITUAL/SPIRITUAL-007.webp';
  assert.equal(
    getImageUrl(rawCloudinary, { width: 300 }),
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,w_300/v1798663772/SPIRITUAL/SPIRITUAL-007.webp'
  );

  // Already-transformed Cloudinary URL is preserved without double-transforming
  const alreadyOptimized =
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,w_600/anime/anime-001.webp';
  assert.equal(getImageUrl(alreadyOptimized, { width: 300 }), alreadyOptimized);

  // Data URIs and non-Cloudinary URLs pass through unchanged
  assert.equal(getImageUrl('data:image/svg+xml,<svg/>'), 'data:image/svg+xml,<svg/>');
  assert.equal(getImageUrl('https://example.com/poster.jpg'), 'https://example.com/poster.jpg');
});

test('getMosaicThumbnailUrl applies low-bandwidth Hero transform without double-transforming', () => {
  const raw =
    'https://res.cloudinary.com/f3zwhcks/image/upload/v1798663772/SPIRITUAL/SPIRITUAL-007.webp';
  const expected =
    'https://res.cloudinary.com/f3zwhcks/image/upload/w_90,h_126,c_fill,q_auto:low,f_auto/v1798663772/SPIRITUAL/SPIRITUAL-007.webp';

  assert.equal(getMosaicThumbnailUrl(raw), expected);
  assert.equal(getMosaicThumbnailUrl(expected), expected);
});

test('getResponsiveImageAttributes reuses canonical widths and avoids 900w bloat', () => {
  const thumb = getResponsiveImageAttributes('/assets/anime/anime-001.webp', 'thumb');
  assert.equal(
    thumb.src,
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,w_300/anime/anime-001.webp'
  );
  assert.equal(thumb.srcSet, undefined);

  const listing = getResponsiveImageAttributes('/assets/anime/anime-001.webp', 'listing');
  assert.equal(listing.src, thumb.src);
  assert.ok(listing.srcSet?.includes('w_300/anime/anime-001.webp 300w'));
  assert.ok(listing.srcSet?.includes('w_600/anime/anime-001.webp 600w'));
  assert.ok(!listing.srcSet?.includes('w_900'), 'listing srcSet must not generate 900w');

  const preview = getResponsiveImageAttributes('/assets/anime/anime-001.webp', 'preview');
  assert.equal(
    preview.src,
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,w_1200/anime/anime-001.webp'
  );
  assert.ok(preview.srcSet?.includes('w_600/anime/anime-001.webp 600w'));
  assert.ok(preview.srcSet?.includes('w_1200/anime/anime-001.webp 1200w'));
  assert.ok(!preview.srcSet?.includes('q_auto:low'), 'preview must preserve high quality');

  // Automotive uses c_limit consistently across presets
  const autoListing = getResponsiveImageAttributes('/assets/automotive/automotive-001.webp', 'listing', {
    limit: true,
  });
  assert.ok(autoListing.src.includes('f_auto,q_auto,c_limit,w_300'));
  assert.ok(autoListing.srcSet?.includes('f_auto,q_auto,c_limit,w_600'));

  // Legacy helper exports stay intact
  assert.equal(CLOUDINARY_WIDTHS.thumb, 300);
  assert.equal(VARIANT_CONFIG.preview.srcWidth, 1200);
  assert.ok(getThumbnailUrl('/assets/anime/anime-001.webp').includes('w_400'));
  assert.ok(getPreviewUrl('/assets/anime/anime-001.webp').includes('w_800'));
  assert.ok(getHeroUrl('/assets/anime/anime-001.webp').includes('w_1200'));
});

test('A6, A5, A4, and A3 variants share consistent preview image URLs', () => {
  const autoDoc = buildProductPageJsonLd({
    id: 'p242',
    title: 'Jeep Wrangler Rubicon Overland Poster – Automotive 001',
    category: 'Automotive',
    image: '/assets/automotive/automotive-001.webp',
    description: 'Trail-ready overland muscle.',
  });
  const group = autoDoc['@graph'].find((n) => n['@type'] === 'ProductGroup');
  assert.equal(group.hasVariant.length, SIZES.length);
  const expectedUrl =
    'https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,c_limit,w_1200/automotive/automotive-001.webp';
  assert.equal(group.image[0], expectedUrl);
  for (const variant of group.hasVariant) {
    assert.equal(variant.image[0], expectedUrl);
  }
});

test('feed generator aligns Automotive c_limit with ProductPreview and schema', () => {
  const feedScript = fs.readFileSync(
    path.join(ROOT, 'scripts/generate-google-merchant-feed.cjs'),
    'utf8'
  );
  assert.ok(
    feedScript.includes('getImageUrl(product.image, { width: 1200, limit: isAutomotive })'),
    'Merchant feed must pass limit: isAutomotive for URL reuse'
  );
});

test('index.html preconnects to Cloudinary, optimizes fonts, and vercel.json configures cache headers', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('href="https://res.cloudinary.com"'), 'Missing Cloudinary preconnect');
  assert.ok(
    html.includes('family=DM+Serif+Display&family=DM+Sans:wght@400;500;600;700;800&display=swap'),
    'Fonts URL should load only needed DM Serif Display and DM Sans weights with swap'
  );

  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const assetsHeader = vercelCfg.headers.find((h) => h.source === '/assets/(.*)');
  assert.ok(assetsHeader, 'Missing /assets/(.*) cache header rule in vercel.json');
  assert.ok(
    assetsHeader.headers.some(
      (hdr) => hdr.key === 'Cache-Control' && hdr.value.includes('immutable')
    ),
    '/assets/(.*) must specify immutable caching'
  );
});

test('simplified Hero removes randomized Cloudinary mosaic while Header & App enforce layout order', () => {
  const heroSrc = fs.readFileSync(path.join(ROOT, 'src/components/Hero.tsx'), 'utf8');
  assert.ok(!heroSrc.includes('POSTER_POOL'), 'Hero must not contain randomized POSTER_POOL');
  assert.ok(!heroSrc.includes('res.cloudinary.com'), 'Hero must not load Cloudinary poster mosaic');
  assert.ok(heroSrc.includes('6500+ posters delivered'), 'Hero must show 6500+ posters delivered');
  assert.ok(heroSrc.includes('ordering now'), 'Hero must show live ordering status');
  assert.ok(heroSrc.includes('this week'), 'Hero must show weekly order status');

  const headerSrc = fs.readFileSync(path.join(ROOT, 'src/components/Header.tsx'), 'utf8');
  assert.ok(headerSrc.includes('#25D366'), 'Header must include green WhatsApp icon');
  assert.ok(headerSrc.includes('Instagram'), 'Header must include Instagram link');
  assert.ok(headerSrc.includes('View cart'), 'Header must include Cart button');

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(!appSrc.includes('HeroBestSellers'), 'App must remove Best Sellers section');
  const catIdx = appSrc.indexOf('<FeaturedCategories');
  const revIdx = appSrc.indexOf('<ReviewCarousel');
  assert.ok(catIdx !== -1 && revIdx !== -1 && catIdx < revIdx, 'Categories must render before Reviews');

  const featCatSrc = fs.readFileSync(path.join(ROOT, 'src/components/FeaturedCategories.tsx'), 'utf8');
  assert.ok(!featCatSrc.includes('Math.random'), 'FeaturedCategories must use deterministic fixed posters');
  assert.ok(featCatSrc.includes('FIXED_CATEGORY_THUMBNAILS'), 'FeaturedCategories must define fixed category thumbnails');
  const primarySectionMatch = featCatSrc.match(/const PRIMARY = \[([\s\S]*?)\] as const;/);
  assert.ok(primarySectionMatch, 'FeaturedCategories must define PRIMARY list');
  assert.ok(
    primarySectionMatch[1].includes("name: 'Anime'") &&
      primarySectionMatch[1].includes("name: 'Mollywood'") &&
      primarySectionMatch[1].includes("name: 'Automotive'"),
    'PRIMARY highlighted categories must include Anime, Mollywood, and Automotive'
  );

  const filterSrc = fs.readFileSync(path.join(ROOT, 'src/hooks/useProductFilters.ts'), 'utf8');
  assert.ok(!filterSrc.includes('Math.random'), 'useProductFilters must not randomize category posters');
});

test('image memory cache tracks loaded deterministic Cloudinary URLs without query string busting', () => {
  const sampleUrl = getImageUrl('/assets/anime/anime-001.webp', { width: CLOUDINARY_WIDTHS.listing });
  assert.ok(!sampleUrl.includes('?'), 'Cloudinary URL must never append query string cache-busters');
  assert.equal(isImageLoaded(sampleUrl), false);
  markImageLoaded(sampleUrl);
  assert.equal(isImageLoaded(sampleUrl), true);

  const imageUrlSrc = fs.readFileSync(path.join(ROOT, 'src/utils/imageUrl.ts'), 'utf8');
  assert.ok(!imageUrlSrc.includes('Math.random'), 'imageUrl.ts must never use random URL parameters');

  const optImgSrc = fs.readFileSync(path.join(ROOT, 'src/components/OptimizedImage.tsx'), 'utf8');
  assert.ok(optImgSrc.includes('isImageLoaded'), 'OptimizedImage must initialize from session loaded-image cache');
  assert.ok(optImgSrc.includes('markImageLoaded'), 'OptimizedImage must record loaded image URLs');

  const searchBarSrc = fs.readFileSync(path.join(ROOT, 'src/components/PosterSearchBar.tsx'), 'utf8');
  assert.ok(searchBarSrc.includes('isImageLoaded'), 'PosterSearchBar must reuse already-cached poster URLs');
  assert.ok(searchBarSrc.includes('markImageLoaded'), 'PosterSearchBar must record loaded suggestion URLs');
});

test('state management, memoization, navigation preservation, and session consistency', () => {
  const cartSrc = fs.readFileSync(path.join(ROOT, 'src/hooks/useCart.tsx'), 'utf8');
  assert.ok(cartSrc.includes('const contextValue = useMemo'), 'useCart must memoize CartContext provider value');

  const reviewsSrc = fs.readFileSync(path.join(ROOT, 'src/components/ReviewCarousel.tsx'), 'utf8');
  assert.ok(reviewsSrc.includes('SESSION_REVIEWS'), 'ReviewCarousel must keep shuffled order consistent for the session');
  assert.ok(reviewsSrc.includes('memo('), 'ReviewCarousel must be memoized');

  const gridSrc = fs.readFileSync(path.join(ROOT, 'src/components/ProductGrid.tsx'), 'utf8');
  assert.ok(!gridSrc.includes('cardClickHandlers'), 'ProductGrid must pass stable handler instead of recreating Map per batch');
  assert.ok(gridSrc.includes('memo('), 'ProductGrid must be memoized');

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('fullCatalogRequestedRef'), 'App must guard against duplicate loadAllProducts calls');
  assert.ok(appSrc.includes('hasVisitedStore'), 'App must keep visited storefront mounted across checkout/policy navigation');
  assert.ok(appSrc.includes('RewardUnlockedBanner'), 'App must isolate cart totals from AppContent root');
  assert.ok(appSrc.includes('FloatingCartButton'), 'App must isolate floating cart count from AppContent root');
});

test('instant preview rendering reuses best cached image resolution and preloads on interaction', () => {
  const poster = '/assets/anime/anime-099.webp';
  assert.equal(getBestCachedImageUrl(poster), null);

  const thumbUrl = getImageUrl(poster, { width: CLOUDINARY_WIDTHS.thumb });
  markImageLoaded(thumbUrl);
  assert.equal(getBestCachedImageUrl(poster), thumbUrl);

  const listingUrl = getImageUrl(poster, { width: CLOUDINARY_WIDTHS.listing });
  markImageLoaded(listingUrl);
  assert.equal(getBestCachedImageUrl(poster), listingUrl);

  // Automotive respects c_limit consistently
  const autoPoster = '/assets/automotive/automotive-099.webp';
  const autoListing = getImageUrl(autoPoster, { width: CLOUDINARY_WIDTHS.listing, limit: true });
  markImageLoaded(autoListing);
  assert.equal(getBestCachedImageUrl(autoPoster, { limit: false }), null);
  assert.equal(getBestCachedImageUrl(autoPoster, { limit: true }), autoListing);

  // Safe no-op in non-browser environments
  assert.doesNotThrow(() => preloadImageVariant(poster, 'preview'));

  const optImgSrc = fs.readFileSync(path.join(ROOT, 'src/components/OptimizedImage.tsx'), 'utf8');
  assert.ok(optImgSrc.includes('getBestCachedImageUrl'), 'OptimizedImage must render cached fallback immediately');
  assert.ok(!optImgSrc.includes('duration-500'), 'OptimizedImage must not apply a 500ms fade delay on load');

  const gridSrc = fs.readFileSync(path.join(ROOT, 'src/components/ProductGrid.tsx'), 'utf8');
  assert.ok(gridSrc.includes('preloadImageVariant'), 'ProductGrid must preload preview on card pointer/hover interaction');
  assert.ok(gridSrc.includes('maxRows'), 'ProductGrid must support maxRows limit without infinite scroll');
});

test('main All feed randomizes per visit and caps strictly at 10 rows while categories stay deterministic', () => {
  assert.equal(MAIN_FEED_ROWS, 10);
  assert.equal(getGridColumnCount(375), 2);
  assert.equal(getGridColumnCount(640), 3);
  assert.equal(getGridColumnCount(768), 4);
  assert.equal(getGridColumnCount(1024), 5);
  assert.equal(getGridColumnCount(1280), 6);

  const sample = Array.from({ length: 120 }, (_, i) => ({ id: `p${i}` }));
  const shuffled = shuffleArray(sample);
  assert.equal(shuffled.length, sample.length);
  assert.equal(new Set(shuffled.map((x) => x.id)).size, sample.length);
  assert.notDeepEqual(shuffled.map((x) => x.id), sample.map((x) => x.id));

  const filterSrc = fs.readFileSync(path.join(ROOT, 'src/hooks/useProductFilters.ts'), 'utf8');
  assert.ok(filterSrc.includes('shuffleArray(catalog)'), 'All feed must randomize per visit via shuffleArray');
  assert.ok(filterSrc.includes('visitFeedCacheRef'), 'All feed shuffle must remain stable within a visit');

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(
    appSrc.includes('maxRows={isMainAllFeed ? MAIN_FEED_ROWS : undefined}'),
    'App must cap only the main All feed to MAIN_FEED_ROWS (10 rows)'
  );
});

test('SaleBanner shows once per session as a compact non-blocking top notification', () => {
  const saleSrc = fs.readFileSync(path.join(ROOT, 'src/components/SaleBanner.tsx'), 'utf8');
  assert.ok(saleSrc.includes('sessionStorage'), 'SaleBanner must persist shown state in sessionStorage');
  assert.ok(saleSrc.includes('hasSeenSalePopup'), 'SaleBanner must skip showing again on refresh');
  assert.ok(!saleSrc.includes('inset: 0'), 'SaleBanner must not render a full-screen backdrop');
  assert.ok(saleSrc.includes("top: 'max(68px,"), 'SaleBanner must sit as a top notification below the header');
  assert.ok(saleSrc.includes('maxWidth: 360'), 'SaleBanner notification must stay compact');
});

test('OptimizedImage avoids position conflicts, uses light skeleton, retries failures, and tracks srcSet variants', () => {
  const w300 = getImageUrl('/assets/anime/anime-050.webp', { width: 300 });
  const w600 = getImageUrl('/assets/anime/anime-050.webp', { width: 600 });
  const variantKey = `${w300}|(max-width: 640px) 46vw`;
  assert.equal(isVariantImageLoaded(variantKey), false);
  markVariantImageLoaded(variantKey, w600);
  // Not considered loaded until the resolved URL itself is in loadedImageUrls
  assert.equal(isVariantImageLoaded(variantKey), false);
  markImageLoaded(w600);
  assert.equal(isVariantImageLoaded(variantKey), true);

  const imageUrlSrc = fs.readFileSync(path.join(ROOT, 'src/utils/imageUrl.ts'), 'utf8');
  assert.ok(
    imageUrlSrc.includes('preloadedVariantKeys.delete(key)'),
    'preloadImageVariant must clear failed preload keys so retries can occur'
  );

  const optImgSrc = fs.readFileSync(path.join(ROOT, 'src/components/OptimizedImage.tsx'), 'utf8');
  assert.ok(!optImgSrc.includes('bg-[#121212]'), 'OptimizedImage must not hide light skeletons on dark #121212');
  assert.ok(optImgSrc.includes('hasPositionClass'), 'OptimizedImage must not override caller absolute positioning with relative');
  assert.ok(optImgSrc.includes('isVariantImageLoaded'), 'OptimizedImage must check resolved srcSet variant cache');
  assert.ok(optImgSrc.includes('MAX_IMAGE_RETRIES'), 'OptimizedImage must retry transient load failures');
  assert.ok(optImgSrc.includes('fallbackActive'), 'OptimizedImage must keep cached fallback instead of error box when high-res fails');

  const gridSrc = fs.readFileSync(path.join(ROOT, 'src/components/ProductGrid.tsx'), 'utf8');
  assert.ok(!gridSrc.includes('Image unavailable'), 'ProductCard must not render a permanent duplicate error overlay over OptimizedImage');

  const featCatSrc = fs.readFileSync(path.join(ROOT, 'src/components/FeaturedCategories.tsx'), 'utf8');
  assert.ok(featCatSrc.includes('priority={true}'), 'PRIMARY category cards should load with priority');
  assert.ok(featCatSrc.includes('loading="eager"'), 'Horizontal SECONDARY category cards should load eagerly');
});
