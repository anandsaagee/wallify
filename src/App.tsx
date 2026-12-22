import React, { useState, useCallback, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import type { ProductItem } from './data/products';
import {
  loadCategoryProducts,
  loadAllProducts,
  hasAllProductsLoaded,
  getCachedCategoryProducts,
} from './data/catalogLoader';
import { useProductFilters } from './hooks/useProductFilters';
import { Header } from './components/Header';
import { CategoryFilter } from './components/CategoryFilter';
import { ProductGrid } from './components/ProductGrid';
import { BottomSheet } from './components/BottomSheet';
import { ProductPreview } from './components/ProductPreview';
import { SEO } from './components/SEO';
import { CATEGORY_SEO } from './data/categorySeo';

import { CartProvider, useCart } from './hooks/useCart';
import { BulkOffers } from './components/BulkOffers';
import { Footer } from './components/Footer';
import { Search, X, Gift, ShoppingBag } from 'lucide-react';
import { trackProductClick } from './utils/bestSellerTracker';
import { trackMetaPageView, trackMetaSearch } from './utils/metaPixel';
import {
  getCleanPosterName,
  ensureSinglePosterSuffix,
  getCanonicalProductPath,
  getCanonicalProductUrl,
  resolveProductFromPath,
  AUTOMOTIVE_SUBCOLLECTIONS,
  buildAutomotiveProductDisplayName,
  getAutomotiveSubcollectionById,
  getAutomotiveSubcollectionPath,
  getAutomotiveSubcollectionUrl,
  matchesAutomotiveSubcollection,
} from './utils/seoHelpers';
import { getImageUrl, CLOUDINARY_WIDTHS } from './utils/imageUrl';
import { CATEGORIES, FALLBACK_IMAGE, SIZES, SITE_URL } from './data/config';
import { getSearchSuggestions, SearchSuggestion } from './utils/productSearch';
import { buildOrganizationSchema, WEBSITE_ID } from './data/ecommercePolicy';

const Hero = lazy(() => import('./components/Hero').then((m) => ({ default: m.Hero })));
const FeaturedCategories = lazy(() =>
  import('./components/FeaturedCategories').then((m) => ({ default: m.FeaturedCategories }))
);
const ReviewCarousel = lazy(() =>
  import('./components/ReviewCarousel').then((m) => ({ default: m.ReviewCarousel }))
);
const FAQ = lazy(() => import('./components/FAQ').then((m) => ({ default: m.FAQ })));
const Checkout = lazy(() => import('./components/Checkout').then((m) => ({ default: m.Checkout })));
const ContentPolicyPage = lazy(() =>
  import('./components/ContentPolicyPage').then((m) => ({ default: m.ContentPolicyPage }))
);

type View = 'store' | 'checkout' | 'content-policy';

function isPolicyPath(path: string): boolean {
  const normalized = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  return (
    normalized === '/content-policy' ||
    normalized === '/policies' ||
    normalized === '/shipping-policy' ||
    normalized === '/return-policy' ||
    normalized === '/cancellation-policy'
  );
}

/** Resolve the initial view from the URL on first load */
function getInitialView(): View {
  if (typeof window === 'undefined') return 'store';
  const path = window.location.pathname.toLowerCase();
  if (isPolicyPath(path)) return 'content-policy';
  if (path === '/checkout' || path === '/checkout/') return 'checkout';
  return 'store';
}

function isValidCategoryRoutePath(path: string): boolean {
  const autoSubMatch = path.match(/^\/category\/automotive\/([a-z0-9_-]+)\/?$/);
  if (autoSubMatch) {
    return Boolean(getAutomotiveSubcollectionById(autoSubMatch[1]));
  }
  const catMatch = path.match(/^\/category\/([a-z0-9_-]+)\/?$/);
  if (catMatch) {
    const slug = catMatch[1];
    return CATEGORIES.some((c) => c !== 'All' && c.toLowerCase() === slug);
  }
  const legacyCatMatch = path.match(/^\/([a-z0-9_-]+)-wall-posters\/?$/);
  if (legacyCatMatch) {
    const slug = legacyCatMatch[1];
    return CATEGORIES.some((c) => c !== 'All' && c.toLowerCase() === slug);
  }
  return false;
}

function getRouteCatalogScope(pathname: string): string {
  const path = pathname.toLowerCase();
  const posterMatch = path.match(/^\/posters\/([a-z0-9_-]+)\/[a-z0-9_-]+\/?$/);
  if (posterMatch) {
    const slug = posterMatch[1];
    if (CATEGORIES.some((c) => c !== 'All' && c.toLowerCase() === slug)) {
      return slug;
    }
  }
  if (path.match(/^\/category\/automotive\/([a-z0-9_-]+)\/?$/)) {
    return 'automotive';
  }
  const catMatch = path.match(/^\/category\/([a-z0-9_-]+)\/?$/);
  if (catMatch) {
    const slug = catMatch[1];
    if (CATEGORIES.some((c) => c !== 'All' && c.toLowerCase() === slug)) {
      return slug;
    }
  }
  const legacyMatch = path.match(/^\/([a-z0-9_-]+)-wall-posters\/?$/);
  if (legacyMatch) {
    const slug = legacyMatch[1];
    if (CATEGORIES.some((c) => c !== 'All' && c.toLowerCase() === slug)) {
      return slug;
    }
  }
  return 'all';
}

const initialCatalogScope =
  typeof window !== 'undefined' ? getRouteCatalogScope(window.location.pathname) : 'all';

const initialCatalogPromise: Promise<ProductItem[]> =
  typeof window !== 'undefined'
    ? initialCatalogScope === 'all'
      ? loadAllProducts()
      : loadCategoryProducts(initialCatalogScope)
    : Promise.resolve([]);

type ProductData = ProductItem;

/** Read optional ?size=A6|A5|A4|A3 from URL query string for Merchant Center variation landing */
function getInitialSizeFromSearch(search: string = typeof window !== 'undefined' ? window.location.search : ''): string | undefined {
  if (!search) return undefined;
  const raw = new URLSearchParams(search).get('size');
  if (!raw) return undefined;
  const normalized = raw.trim().toUpperCase();
  return SIZES.some((s) => s.id === normalized) ? normalized : undefined;
}

function isUnmatchedStorePath(pathname: string, selectedProduct: ProductData | null): boolean {
  const path = pathname.toLowerCase();
  if (path === '/' || path === '') return false;
  if (isPolicyPath(path) || path === '/checkout' || path === '/checkout/') return false;
  if (selectedProduct) return false;
  if (isValidCategoryRoutePath(path)) return false;
  return true;
}

const SuggestionThumbnail: React.FC<{ src: string; alt?: string }> = ({ src, alt = '' }) => {
  const [imgSrc, setImgSrc] = useState(() => getImageUrl(src, { width: CLOUDINARY_WIDTHS.micro }));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setImgSrc(getImageUrl(src, { width: CLOUDINARY_WIDTHS.micro }));
    setLoaded(false);
  }, [src]);

  return (
    <div className="w-10 shrink-0 aspect-[3/4] rounded-lg overflow-hidden bg-black/5 border border-black/[0.06] relative">
      {!loaded && <div className="absolute inset-0 bg-black/[0.06] animate-pulse" aria-hidden="true" />}
      <img
        src={imgSrc}
        alt={alt}
        width={40}
        height={53}
        loading="eager"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (imgSrc !== FALLBACK_IMAGE) {
            setImgSrc(FALLBACK_IMAGE);
          }
          setLoaded(true);
        }}
        className={`w-full h-full object-cover transition-opacity duration-150 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
};

const AppContent: React.FC = () => {
  const [view, setView] = useState<View>(getInitialView);
  const { totals } = useCart();

  const [catalog, setCatalog] = useState<ProductItem[]>(
    () => getCachedCategoryProducts(initialCatalogScope === 'all' ? 'All' : initialCatalogScope) || []
  );
  const [catalogReady, setCatalogReady] = useState<boolean>(() => catalog.length > 0);

  const {
    selectedCategory,
    setSelectedCategory,
    automotiveSubcollection,
    setAutomotiveSubcollection,
    searchQuery,
    setSearchQuery,
    applySearchSuggestion,
    filteredProducts,
    handleClearFilters
  } = useProductFilters(catalog);

  const [selectedProduct, setSelectedProduct] = useState<ProductData | null>(() => {
    if (typeof window === 'undefined' || catalog.length === 0) return null;
    return resolveProductFromPath(catalog, window.location.pathname);
  });
  const [selectedProductSizeId, setSelectedProductSizeId] = useState<string | undefined>(() =>
    getInitialSizeFromSearch()
  );
  const [notFoundPath, setNotFoundPath] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname.toLowerCase();
    if (path.startsWith('/posters/')) {
      if (catalog.length === 0) return null;
      return resolveProductFromPath(catalog, window.location.pathname)
        ? null
        : window.location.pathname;
    }
    return isUnmatchedStorePath(window.location.pathname, null)
      ? window.location.pathname
      : null;
  });

  // Resolve initial preloaded catalog chunk (or full catalog on homepage)
  useEffect(() => {
    let active = true;
    initialCatalogPromise.then((items) => {
      if (!active) return;
      setCatalog(items);
      setCatalogReady(true);
      if (typeof window !== 'undefined' && window.location.pathname.toLowerCase().startsWith('/posters/')) {
        const prod = resolveProductFromPath(items, window.location.pathname);
        setSelectedProduct(prod);
        setNotFoundPath(prod ? null : window.location.pathname);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Ensure full catalog is fetched when browsing All, searching globally, or switching categories
  const ensureFullCatalog = useCallback(() => {
    if (hasAllProductsLoaded()) return;
    loadAllProducts().then((all) => setCatalog(all));
  }, []);

  useEffect(() => {
    if (selectedCategory === 'All' || searchQuery.trim().length > 0) {
      ensureFullCatalog();
      return;
    }
    const slug = selectedCategory.toLowerCase();
    if (!hasAllProductsLoaded() && !getCachedCategoryProducts(slug)) {
      loadCategoryProducts(slug).then((items) => {
        setCatalog((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          const merged = [...prev];
          for (const item of items) {
            if (!seen.has(item.id)) merged.push(item);
          }
          return merged;
        });
      });
    }
  }, [selectedCategory, searchQuery, ensureFullCatalog]);
  const [cartToast, setCartToast] = useState<{ title: string; image: string; size: string; category: string } | null>(null);
  const [cartBouncing, setCartBouncing] = useState(false);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Search autocomplete state
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastTrackedSearchRef = useRef('');

  const emitSearchTrack = useCallback((rawQuery: string) => {
    const normalized = rawQuery.trim();
    if (normalized.length < 2) return;
    const lowered = normalized.toLowerCase();
    if (lastTrackedSearchRef.current === lowered) return;
    lastTrackedSearchRef.current = lowered;
    trackMetaSearch(normalized);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length === 0) {
      lastTrackedSearchRef.current = '';
      return;
    }
    if (trimmed.length < 2) return;
    const timer = setTimeout(() => {
      emitSearchTrack(trimmed);
    }, 850);
    return () => clearTimeout(timer);
  }, [searchQuery, emitSearchTrack]);

  // Build ranked suggestions from the loaded catalog
  const suggestions = useMemo(
    () => getSearchSuggestions(searchQuery, selectedCategory, 8, catalog),
    [searchQuery, selectedCategory, catalog]
  );

  const handleSelectSuggestion = useCallback(
    (suggestion: SearchSuggestion) => {
      emitSearchTrack(searchQuery.trim() || suggestion.displayTitle);
      applySearchSuggestion(suggestion.product, suggestion.displayTitle);
      setShowSuggestions(false);
      setActiveSuggestion(-1);
      searchInputRef.current?.blur();
    },
    [applySearchSuggestion, emitSearchTrack, searchQuery]
  );

  // Close suggestions when tapping or clicking outside
  useEffect(() => {
    const handleClickOutside = (e: PointerEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  const handleAddedToCart = useCallback((product: ProductData, sizeLabel: string) => {
    setCartToast({ title: product.title, image: product.image, size: sizeLabel, category: product.category });
    setCartBouncing(true);
    setTimeout(() => setCartBouncing(false), 800);

    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setCartToast(null);
    }, 3200);
  }, []);

  // Canonicalize legacy / trailing-slash / alias URLs on initial load when resolved cleanly
  useEffect(() => {
    if (typeof window === 'undefined' || !catalogReady) return;
    if (selectedProduct) {
      const canonicalPath = getCanonicalProductPath(selectedProduct);
      if (window.location.pathname !== canonicalPath) {
        window.history.replaceState(
          { posterId: selectedProduct.id },
          '',
          `${canonicalPath}${window.location.search}`
        );
      }
      return;
    }
    if (view === 'store' && selectedCategory !== 'All' && !notFoundPath) {
      const validSub =
        selectedCategory === 'Automotive' && automotiveSubcollection !== 'all'
          ? getAutomotiveSubcollectionById(automotiveSubcollection)
          : null;
      const canonicalCatPath = validSub
        ? getAutomotiveSubcollectionPath(validSub.id)
        : `/category/${selectedCategory.toLowerCase()}`;
      if (window.location.pathname !== canonicalCatPath) {
        window.history.replaceState(
          { category: selectedCategory, subcollection: validSub?.id || 'all' },
          '',
          `${canonicalCatPath}${window.location.search}`
        );
      }
    }
  }, [catalogReady, selectedProduct, view, selectedCategory, automotiveSubcollection, notFoundPath]);

  // Sync view and modal state with browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.toLowerCase();
      if (isPolicyPath(path)) {
        setView('content-policy');
        setSelectedProduct(null);
        setNotFoundPath(null);
        return;
      }
      if (path === '/checkout' || path === '/checkout/') {
        setView('checkout');
        setSelectedProduct(null);
        setNotFoundPath(null);
        return;
      }
      if (path.startsWith('/posters/')) {
        setView('store');
        const prod = resolveProductFromPath(catalog, window.location.pathname);
        if (prod) {
          setSelectedProduct(prod);
          setSelectedProductSizeId(getInitialSizeFromSearch(window.location.search));
          setNotFoundPath(null);
        } else if (!hasAllProductsLoaded()) {
          const scope = getRouteCatalogScope(path);
          const loader = scope === 'all' ? loadAllProducts() : loadCategoryProducts(scope);
          loader.then((items) => {
            setCatalog((prev) => (prev.length >= items.length ? prev : items));
            const resolved = resolveProductFromPath(items, window.location.pathname);
            setSelectedProduct(resolved);
            setSelectedProductSizeId(getInitialSizeFromSearch(window.location.search));
            setNotFoundPath(resolved ? null : window.location.pathname);
          });
        } else {
          setSelectedProduct(null);
          setNotFoundPath(window.location.pathname);
        }
        return;
      }
      setView('store');
      setSelectedProduct(null);
      if (path === '/' || path === '' || isValidCategoryRoutePath(path)) {
        setNotFoundPath(null);
      } else {
        setNotFoundPath(window.location.pathname);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [catalog]);

  // SMART CLICK HANDLER
  const handleProductClick = useCallback((product: ProductData) => {
    if (!product?.id) return;

    try {
      trackProductClick(product.id);
    } catch (err) {
      console.warn('Click tracking failed:', err);
    }

    const url = getCanonicalProductPath(product);
    window.history.pushState({ posterId: product.id }, '', url);

    setNotFoundPath(null);
    setSelectedProductSizeId(undefined);
    setSelectedProduct(product);
  }, []);

  const handleCloseProduct = useCallback(() => {
    setSelectedProduct(null);
    setNotFoundPath(null);
    if (window.history.state?.posterId) {
      window.history.back();
    } else {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const handleSetView = useCallback((nextView: View) => {
    setSelectedProduct(null);
    setNotFoundPath(null);
    setView(nextView);
    const pathMap: Record<View, string> = {
      store: '/',
      checkout: '/checkout',
      'content-policy': '/content-policy',
    };
    window.history.pushState({}, '', pathMap[nextView]);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleSelectCategory = useCallback(
    (category: string, subcollectionId?: string) => {
      setNotFoundPath(null);
      setSelectedCategory(category, subcollectionId);
    },
    [setSelectedCategory]
  );

  const handleClearFiltersWithRoute = useCallback(() => {
    setNotFoundPath(null);
    handleClearFilters();
  }, [handleClearFilters]);

  const scrollToCollection = useCallback(() => {
    document.getElementById('collection-header')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const showFreeGiftBanner = totals.eligibleFreeGifts > 0 && totals.freeGiftCount < totals.eligibleFreeGifts;

  // Dynamic SEO configuration based on active category & Automotive sub-collection
  const activeCategorySeo = CATEGORY_SEO[selectedCategory] || CATEGORY_SEO['All'];
  const isAutomotiveView = selectedCategory === 'Automotive';
  const activeSubcollection = isAutomotiveView
    ? getAutomotiveSubcollectionById(automotiveSubcollection)
    : null;
  const hasUrlSearchQuery =
    typeof window !== 'undefined' &&
    Boolean(new URLSearchParams(window.location.search).get('search')?.trim());
  const isPendingProductResolution =
    !catalogReady &&
    typeof window !== 'undefined' &&
    window.location.pathname.toLowerCase().startsWith('/posters/');

  // Track SPA route changes as Meta Pixel PageView (initial load is tracked by index.html)
  const currentRouteKey = useMemo(() => {
    if (view === 'checkout') return 'checkout';
    if (view === 'content-policy') return 'content-policy';
    if (selectedProduct) return `product:${selectedProduct.id}`;
    if (notFoundPath) return `404:${notFoundPath}`;
    if (selectedCategory === 'Automotive' && automotiveSubcollection !== 'all') {
      return `category:automotive:${automotiveSubcollection}`;
    }
    if (selectedCategory !== 'All') {
      return `category:${selectedCategory.toLowerCase()}`;
    }
    return 'home';
  }, [view, selectedProduct, notFoundPath, selectedCategory, automotiveSubcollection]);

  const lastTrackedRouteKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (isPendingProductResolution) return;
    if (lastTrackedRouteKeyRef.current === null) {
      lastTrackedRouteKeyRef.current = currentRouteKey;
      return;
    }
    if (lastTrackedRouteKeyRef.current !== currentRouteKey) {
      lastTrackedRouteKeyRef.current = currentRouteKey;
      trackMetaPageView();
    }
  }, [currentRouteKey, isPendingProductResolution]);

  const effectiveSeoTitle = activeSubcollection
    ? activeSubcollection.metaTitle
    : activeCategorySeo.metaTitle;
  const effectiveSeoDescription = activeSubcollection
    ? activeSubcollection.metaDescription
    : activeCategorySeo.metaDescription;
  const effectiveSeoKeywords = activeSubcollection
    ? activeSubcollection.metaKeywords
    : activeCategorySeo.metaKeywords;
  const effectiveH1 = activeSubcollection ? activeSubcollection.h1 : activeCategorySeo.h1;
  const effectiveSnippet = activeSubcollection
    ? activeSubcollection.description
    : activeCategorySeo.snippet;

  const categoryCanonicalUrl =
    selectedCategory === 'All'
      ? `${SITE_URL}/`
      : activeSubcollection
        ? getAutomotiveSubcollectionUrl(activeSubcollection.id)
        : `${SITE_URL}/category/${selectedCategory.toLowerCase()}`;

  const seoJsonLd = useMemo(
    () => {
      const listItemsSource = activeSubcollection
        ? catalog.filter(
            (p) => p.category === 'Automotive' && matchesAutomotiveSubcollection(activeSubcollection, p)
          )
        : catalog.filter((p) => p.category === selectedCategory);

      return {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            '@id': WEBSITE_ID,
            name: 'WallifyStore',
            url: `${SITE_URL}/`,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${SITE_URL}/?search={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
          ...(selectedCategory === 'All'
            ? [buildOrganizationSchema()]
            : [
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: activeSubcollection
                    ? [
                        {
                          '@type': 'ListItem',
                          position: 1,
                          name: 'Home',
                          item: `${SITE_URL}/`,
                        },
                        {
                          '@type': 'ListItem',
                          position: 2,
                          name: 'Automotive Posters',
                          item: `${SITE_URL}/category/automotive`,
                        },
                        {
                          '@type': 'ListItem',
                          position: 3,
                          name: activeSubcollection.label,
                          item: categoryCanonicalUrl,
                        },
                      ]
                    : [
                        {
                          '@type': 'ListItem',
                          position: 1,
                          name: 'Home',
                          item: `${SITE_URL}/`,
                        },
                        {
                          '@type': 'ListItem',
                          position: 2,
                          name: `${selectedCategory} Posters`,
                          item: categoryCanonicalUrl,
                        },
                      ],
                },
                {
                  '@type': 'ItemList',
                  name: activeSubcollection
                    ? activeSubcollection.label
                    : `${selectedCategory} Wall Posters`,
                  itemListElement: listItemsSource.slice(0, 12).map((item, idx) => {
                    const cleanName = isAutomotiveView
                      ? buildAutomotiveProductDisplayName(item)
                      : ensureSinglePosterSuffix(getCleanPosterName(item.title), `${item.category} Wall Poster`);
                    return {
                      '@type': 'ListItem',
                      position: idx + 1,
                      url: getCanonicalProductUrl(item),
                      name: isAutomotiveView ? cleanName : item.seoTitle || cleanName,
                    };
                  }),
                },
              ]),
        ],
      };
    },
    [catalog, selectedCategory, isAutomotiveView, activeSubcollection, categoryCanonicalUrl]
  );

  return (
    <div className="min-h-screen bg-background text-black flex flex-col">
      {view === 'store' && !selectedProduct && notFoundPath && !isPendingProductResolution && (
        <SEO
          title="404: Poster Not Found | WallifyStore"
          description="The requested poster or category could not be found."
          canonicalUrl={`${SITE_URL}${notFoundPath}`}
          noindex={true}
        />
      )}
      {view === 'store' && !selectedProduct && !notFoundPath && !isPendingProductResolution && (
        <SEO
          title={effectiveSeoTitle}
          description={effectiveSeoDescription}
          keywords={effectiveSeoKeywords}
          canonicalUrl={categoryCanonicalUrl}
          type="website"
          noindex={hasUrlSearchQuery}
          jsonLd={seoJsonLd}
        />
      )}
      <Header setView={handleSetView} />

      <div className={view === 'store' ? 'flex-1' : 'pt-24 flex-1'}>
        {/* CONTENT POLICY PAGE */}
        {view === 'content-policy' && (
          <Suspense fallback={<div className="py-24 text-center text-xs font-semibold text-black/50">Loading policies...</div>}>
            <ContentPolicyPage />
          </Suspense>
        )}

        {/* CHECKOUT */}
        {view === 'checkout' && (
          <div>
            <Suspense fallback={<div className="py-24 text-center text-xs font-semibold text-black/50">Loading checkout...</div>}>
              <Checkout onBack={() => handleSetView('store')} />
            </Suspense>
          </div>
        )}

        {/* STORE */}
        {view === 'store' && (
          <div>
            {!isAutomotiveView ? (
              <Suspense fallback={<div className="min-h-[260px] bg-white" />}>
                <Hero 
                  onShopNow={scrollToCollection} 
                  onExplore={scrollToCollection} 
                  isMainH1={selectedCategory === 'All' && !selectedProduct}
                />

                {/* Top categories first so customers browse immediately */}
                <FeaturedCategories products={catalog} onSelectCategory={handleSelectCategory} />

                {/* Customer Reviews below categories */}
                <ReviewCarousel />
              </Suspense>
            ) : (
              <div className="pt-20 px-4 max-w-screen-xl mx-auto">
                <nav aria-label="Breadcrumb" className="text-xs font-semibold text-black/55 flex items-center gap-1.5 flex-wrap">
                  <a
                    href="/"
                    onClick={(e) => {
                      e.preventDefault();
                      handleSetView('store');
                      handleSelectCategory('All');
                    }}
                    className="hover:text-black underline-offset-2 hover:underline"
                  >
                    Home
                  </a>
                  <span>/</span>
                  {activeSubcollection ? (
                    <>
                      <a
                        href="/category/automotive"
                        onClick={(e) => {
                          e.preventDefault();
                          setAutomotiveSubcollection('all');
                        }}
                        className="hover:text-black underline-offset-2 hover:underline"
                      >
                        Automotive Posters
                      </a>
                      <span>/</span>
                      <span className="text-black">{activeSubcollection.label}</span>
                    </>
                  ) : (
                    <span className="text-black">Automotive Posters</span>
                  )}
                </nav>
              </div>
            )}

            {/* Inline Reward Banner */}
            {showFreeGiftBanner && (
              <div className="px-4 mb-6 transition-all duration-300">
                <div className="bg-primary/10 border border-primary/20 rounded-2xl p-4 flex items-center gap-4">
                  <div className="shrink-0 w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center">
                    <Gift className="w-6 h-6 text-black" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-black text-black uppercase tracking-tight">
                      Reward Unlocked!
                    </p>
                    <p className="text-xs text-black/70 font-medium mt-0.5">
                      You have {totals.eligibleFreeGifts} free mystery poster{totals.eligibleFreeGifts > 1 ? 's' : ''} unlocked!{' '}
                      <button
                        onClick={() => handleSetView('checkout')}
                        className="text-black font-black underline decoration-primary decoration-2 ml-1 hover:opacity-80"
                      >
                        View in bag →
                      </button>
                    </p>
                  </div>
                </div>
              </div>
            )}

              <main className="pb-24">

                <div id="collection-header" className="px-4 mb-3 mt-8">
                  <div className="flex items-center justify-between gap-3">
                    {selectedCategory === 'All' ? (
                      <h2 className="text-2xl sm:text-3xl font-display text-black tracking-tight">
                        {effectiveH1}
                      </h2>
                    ) : (
                      <h1 className="text-2xl sm:text-3xl font-display text-black tracking-tight">
                        {effectiveH1}
                      </h1>
                    )}
                    <span className="text-xs text-muted font-body font-medium bg-black/5 px-3 py-1 rounded-full border border-black/10 shrink-0">
                      {catalogReady ? `${filteredProducts.length} poster${filteredProducts.length !== 1 ? 's' : ''}` : 'Loading...'}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 font-body mt-2 leading-relaxed max-w-2xl">
                    {effectiveSnippet}
                  </p>
                </div>


                <div className="px-4 mt-3" ref={searchContainerRef}>
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-black/50 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      id="poster-search"
                      type="search"
                      placeholder="Search posters by name, style, or theme..."
                      value={searchQuery}
                      autoComplete="off"
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setShowSuggestions(true);
                        setActiveSuggestion(-1);
                        if (e.target.value.trim().length >= 2) {
                          ensureFullCatalog();
                        }
                      }}
                      onFocus={() => {
                        ensureFullCatalog();
                        if (searchQuery.trim().length >= 2) setShowSuggestions(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setShowSuggestions(false);
                          setActiveSuggestion(-1);
                          return;
                        }
                        if (e.key === 'Enter') {
                          if (showSuggestions && activeSuggestion >= 0 && suggestions[activeSuggestion]) {
                            e.preventDefault();
                            handleSelectSuggestion(suggestions[activeSuggestion]);
                          } else {
                            emitSearchTrack(searchQuery);
                            setShowSuggestions(false);
                            setActiveSuggestion(-1);
                            searchInputRef.current?.blur();
                          }
                          return;
                        }
                        if (!showSuggestions || suggestions.length === 0) return;
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setActiveSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1));
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setActiveSuggestion((prev) => Math.max(prev - 1, -1));
                        }
                      }}
                      className="w-full pl-10 pr-10 py-3 text-sm rounded-2xl bg-black/[0.04] border border-black/10 text-black placeholder:text-black/40 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setShowSuggestions(false);
                          setActiveSuggestion(-1);
                          searchInputRef.current?.focus();
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4 text-black/50" />
                      </button>
                    )}

                    {/* Autocomplete Suggestions Dropdown */}
                    {showSuggestions && suggestions.length > 0 && (
                      <div
                        role="listbox"
                        aria-label="Search suggestions"
                        className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-black/10 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-y-auto max-h-[60vh] overscroll-contain"
                      >
                        <p className="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-black/40">
                          Matching Posters
                        </p>
                        {suggestions.map((s, i) => (
                          <button
                            key={s.product.id}
                            type="button"
                            role="option"
                            aria-selected={i === activeSuggestion}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectSuggestion(s)}
                            className={`w-full flex items-center gap-3 px-3.5 py-2 text-left transition-colors ${
                              i === activeSuggestion
                                ? 'bg-primary/10 text-black'
                                : 'hover:bg-black/[0.04] text-black/80'
                            }`}
                          >
                            <SuggestionThumbnail
                              key={s.product.id}
                              src={s.product.image}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold truncate leading-tight">{s.displayTitle}</p>
                              <p className="text-[11px] text-black/45 font-medium truncate">
                                {s.product.category} · {s.idCode}
                              </p>
                            </div>
                            <Search className="w-3.5 h-3.5 text-black/20 shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <CategoryFilter selectedCategory={selectedCategory} onSelectCategory={handleSelectCategory} />

                {/* Automotive crawlable sub-collection navigation */}
                {isAutomotiveView && (
                  <nav className="px-4 pb-2" aria-label="Filter Automotive posters by make or series">
                    <div className="flex items-center gap-1.5 overflow-x-auto py-1 hide-scrollbar">
                      <a
                        href="/category/automotive"
                        onClick={(e) => {
                          e.preventDefault();
                          setAutomotiveSubcollection('all');
                        }}
                        aria-current={automotiveSubcollection === 'all' ? 'page' : undefined}
                        className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors shrink-0 no-underline ${
                          automotiveSubcollection === 'all'
                            ? 'bg-black text-primary border-black'
                            : 'bg-black/[0.04] text-black/75 border-black/10 hover:bg-black/10'
                        }`}
                      >
                        All Automotive
                      </a>
                      {AUTOMOTIVE_SUBCOLLECTIONS.map((sub) => (
                        <a
                          key={sub.id}
                          href={getAutomotiveSubcollectionPath(sub.id)}
                          onClick={(e) => {
                            e.preventDefault();
                            setAutomotiveSubcollection(sub.id);
                          }}
                          aria-current={automotiveSubcollection === sub.id ? 'page' : undefined}
                          className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors shrink-0 no-underline ${
                            automotiveSubcollection === sub.id
                              ? 'bg-black text-primary border-black'
                              : 'bg-black/[0.04] text-black/75 border-black/10 hover:bg-black/10'
                          }`}
                        >
                          {sub.shortLabel}
                        </a>
                      ))}
                    </div>
                  </nav>
                )}

                {/* Bulk offer details under categories */}
                <BulkOffers />

                {/* ✅ GRID UPDATED */}
                {!catalogReady ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 px-4 sm:px-5 lg:px-7">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="aspect-[3/4] rounded-xl bg-black/[0.05] animate-pulse" />
                    ))}
                  </div>
                ) : filteredProducts.length > 0 ? (
                  <ProductGrid
                    products={filteredProducts}
                    onProductClick={handleProductClick}
                    prioritizeAboveFold={isAutomotiveView}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center py-24 px-4 text-center">
                    <span className="text-5xl mb-4">🎨</span>
                    <p className="text-black font-bold text-base">No posters found</p>
                    <button
                      onClick={handleClearFiltersWithRoute}
                      className="mt-5 px-6 py-2.5 rounded-full bg-primary text-black font-bold text-sm shadow-md shadow-primary/20"
                    >
                      Clear filters
                    </button>
                  </div>
                )}

              </main>

              {/* SEO FAQ Section */}
              <Suspense fallback={null}>
                <FAQ category={selectedCategory} />
              </Suspense>
          </div>
        )}
      </div>

      {/* Toast Notification when adding to cart */}
      {cartToast && (
        <div 
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 z-[90] flex items-center gap-3 px-4 py-3 bg-white border-2 border-primary rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.18)] backdrop-blur-xl animate-toastIn max-w-[92vw]"
        >
          <div className="w-8 h-10 rounded-lg overflow-hidden bg-surface border border-black/10 shrink-0">
            <img
              src={getImageUrl(cartToast.image, {
                width: CLOUDINARY_WIDTHS.thumb,
                limit: cartToast.category === 'Automotive',
              })}
              alt={cartToast.title}
              width={32}
              height={40}
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="text-left min-w-0 pr-1">
            <p className="text-xs font-black text-black flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-primary inline-block animate-ping" />
              Added to bag
            </p>
            <p className="text-[11px] text-black/70 font-medium truncate max-w-[170px] sm:max-w-[240px]">
              {cartToast.title} <span className="text-black font-black">({cartToast.size})</span>
            </p>
          </div>
          <button
            onClick={() => {
              setCartToast(null);
              handleSetView('checkout');
            }}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-primary text-black font-black text-xs hover:brightness-110 active:scale-95 transition-all ml-1 shadow-sm"
          >
            View Bag →
          </button>
        </div>
      )}

      {/* Floating Cart Button */}
      {view === 'store' && totals.totalPaidItems > 0 && (
        <button
          onClick={() => handleSetView('checkout')}
          className={`fixed right-5 md:right-10 z-40 flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-primary text-black rounded-full shadow-[0_4px_25px_rgba(255,255,255,0.25)] hover:shadow-[0_4px_30px_rgba(255,255,255,0.4)] transition-all duration-300 ${
            cartBouncing ? 'scale-125 shadow-[0_0_35px_rgba(250,203,21,0.8)] ring-4 ring-primary/40' : 'scale-100'
          }`}
          style={{ bottom: 'max(24px, calc(env(safe-area-inset-bottom) + 16px))' }}
          aria-label="View Cart"
        >
          <div className="relative">
            <ShoppingBag className="w-6 h-6 sm:w-7 sm:h-7" />
            <span 
              key={totals.totalPaidItems}
              className="absolute -top-2 -right-2 bg-black text-primary text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border border-primary/20 animate-[pulse_0.4s_ease-out]"
            >
              {totals.totalPaidItems}
            </span>
          </div>
        </button>
      )}

      <BottomSheet isOpen={!!selectedProduct} onClose={handleCloseProduct}>
        {selectedProduct && (
          <ProductPreview 
            key={`${selectedProduct.id}-${selectedProductSizeId || 'default'}`}
            product={selectedProduct} 
            catalog={catalog}
            initialSizeId={selectedProductSizeId}
            onClose={handleCloseProduct} 
            onAddedToCart={handleAddedToCart}
            onSelectProduct={handleProductClick}
            onExploreCategory={(cat, subId) => {
              setSelectedProduct(null);
              handleSelectCategory(cat, subId);
            }}
          />
        )}
      </BottomSheet>
      <Footer />
    </div>
  );
};

const App: React.FC = () => (
  <CartProvider>
    <AppContent />
  </CartProvider>
);

export default App;
