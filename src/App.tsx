import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { products } from './data/products';
import { useProductFilters } from './hooks/useProductFilters';
import { Header } from './components/Header';
import { CategoryFilter } from './components/CategoryFilter';
import { ProductGrid } from './components/ProductGrid';
import { BottomSheet } from './components/BottomSheet';
import { ProductPreview } from './components/ProductPreview';
import { SEO } from './components/SEO';
import { FAQ } from './components/FAQ';
import { CATEGORY_SEO } from './data/categorySeo';

import { CartProvider, useCart } from './hooks/useCart';
import { Hero } from './components/Hero';
import { HeroBestSellers } from './components/HeroBestSellers';
import { FeaturedCategories } from './components/FeaturedCategories';
import { ReviewCarousel } from './components/ReviewCarousel';
import { BulkOffers } from './components/BulkOffers';
import { Checkout } from './components/Checkout';
import { Footer } from './components/Footer';
import { ContentPolicyPage } from './components/ContentPolicyPage';
import { Search, X, Gift, ShoppingBag } from 'lucide-react';
import { trackProductClick } from './utils/bestSellerTracker';
import {
  getCleanPosterName,
  getCanonicalProductPath,
  getCanonicalProductUrl,
  resolveProductFromPath,
} from './utils/seoHelpers';
import { getImageUrl } from './utils/imageUrl';
import { FALLBACK_IMAGE, SITE_URL } from './data/config';
import { getSearchSuggestions, SearchSuggestion } from './utils/productSearch';
import { buildOrganizationSchema, WEBSITE_ID } from './data/ecommercePolicy';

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

interface ProductData {
  id: string;
  title: string;
  category: string;
  image: string;
  seoTitle?: string;
  metaDescription?: string;
  seoAltText?: string;
}

// Deep linking: category-scoped, priority-ordered resolution for /posters/:category/:slug
function getInitialProduct(): ProductData | null {
  if (typeof window === 'undefined') return null;
  return resolveProductFromPath(products, window.location.pathname);
}

function isUnmatchedStorePath(pathname: string, selectedCategory: string, selectedProduct: ProductData | null): boolean {
  const path = pathname.toLowerCase();
  if (path === '/' || path === '') return false;
  if (isPolicyPath(path) || path === '/checkout' || path === '/checkout/') return false;
  if (selectedProduct) return false;
  if (selectedCategory !== 'All') return false;
  return true;
}

const SuggestionThumbnail: React.FC<{ src: string; alt?: string }> = ({ src, alt = '' }) => {
  const [imgSrc, setImgSrc] = useState(() => getImageUrl(src, { width: 120 }));
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="w-10 shrink-0 aspect-[3/4] rounded-lg overflow-hidden bg-black/5 border border-black/[0.06] relative">
      {!loaded && <div className="absolute inset-0 bg-black/[0.06] animate-pulse" aria-hidden="true" />}
      <img
        src={imgSrc}
        alt={alt}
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

  const {
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    applySearchSuggestion,
    filteredProducts,
    handleClearFilters
  } = useProductFilters();

  const [selectedProduct, setSelectedProduct] = useState<ProductData | null>(getInitialProduct);
  const [notFoundPath, setNotFoundPath] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const initProd = getInitialProduct();
    return isUnmatchedStorePath(window.location.pathname, selectedCategory, initProd)
      ? window.location.pathname
      : null;
  });
  const [cartToast, setCartToast] = useState<{ title: string; image: string; size: string } | null>(null);
  const [cartBouncing, setCartBouncing] = useState(false);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Search autocomplete state
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Build ranked suggestions from the full product catalog
  const suggestions = useMemo(
    () => getSearchSuggestions(searchQuery, selectedCategory, 8),
    [searchQuery, selectedCategory]
  );

  const handleSelectSuggestion = useCallback(
    (suggestion: SearchSuggestion) => {
      applySearchSuggestion(suggestion.product, suggestion.displayTitle);
      setShowSuggestions(false);
      setActiveSuggestion(-1);
      searchInputRef.current?.blur();
    },
    [applySearchSuggestion]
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
    setCartToast({ title: product.title, image: product.image, size: sizeLabel });
    setCartBouncing(true);
    setTimeout(() => setCartBouncing(false), 800);

    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setCartToast(null);
    }, 3200);
  }, []);

  // Canonicalize legacy / trailing-slash / alias URLs on initial load when resolved cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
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
    if (view === 'store' && selectedCategory !== 'All') {
      const canonicalCatPath = `/category/${selectedCategory.toLowerCase()}`;
      if (window.location.pathname !== canonicalCatPath) {
        window.history.replaceState(
          { category: selectedCategory },
          '',
          `${canonicalCatPath}${window.location.search}`
        );
      }
    }
  }, [selectedProduct, view, selectedCategory]);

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
        const prod = getInitialProduct();
        setSelectedProduct(prod);
        setNotFoundPath(prod ? null : window.location.pathname);
        return;
      }
      setView('store');
      setSelectedProduct(null);
      if (path === '/' || path === '' || path.match(/^\/category\/[a-z0-9_-]+\/?$/) || path.match(/^\/[a-z0-9_-]+-wall-posters\/?$/)) {
        // Check against valid categories
        const isCat = path === '/' || path === '' || (() => {
          const m1 = path.match(/^\/category\/([a-z0-9_-]+)\/?$/);
          const m2 = path.match(/^\/([a-z0-9_-]+)-wall-posters\/?$/);
          const slug = (m1?.[1] || m2?.[1] || '').toLowerCase();
          return Boolean(slug && Object.keys(CATEGORY_SEO).some((k) => k !== 'All' && k.toLowerCase() === slug));
        })();
        setNotFoundPath(isCat ? null : window.location.pathname);
      } else {
        setNotFoundPath(window.location.pathname);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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
    (category: string) => {
      setNotFoundPath(null);
      setSelectedCategory(category);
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

  // Dynamic SEO configuration based on active category
  const activeCategorySeo = CATEGORY_SEO[selectedCategory] || CATEGORY_SEO['All'];
  const categoryCanonicalUrl =
    selectedCategory === 'All'
      ? `${SITE_URL}/`
      : `${SITE_URL}/category/${selectedCategory.toLowerCase()}`;

  const seoJsonLd = useMemo(
    () => ({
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
                itemListElement: [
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
                name: `${selectedCategory} Wall Posters`,
                itemListElement: products
                  .filter((p) => p.category === selectedCategory)
                  .slice(0, 12)
                  .map((item, idx) => {
                    const cleanName = getCleanPosterName(item.title);
                    return {
                      '@type': 'ListItem',
                      position: idx + 1,
                      url: getCanonicalProductUrl(item),
                      name: item.seoTitle || `${cleanName} Poster`,
                    };
                  }),
              },
            ]),
      ],
    }),
    [selectedCategory, categoryCanonicalUrl]
  );

  return (
    <div className="min-h-screen bg-background text-black flex flex-col">
      {view === 'store' && !selectedProduct && notFoundPath && (
        <SEO
          title="404: Poster Not Found | WallifyStore"
          description="The requested poster or category could not be found."
          canonicalUrl={`${SITE_URL}${notFoundPath}`}
          noindex={true}
        />
      )}
      {view === 'store' && !selectedProduct && !notFoundPath && (
        <SEO
          title={activeCategorySeo.metaTitle}
          description={activeCategorySeo.metaDescription}
          keywords={activeCategorySeo.metaKeywords}
          canonicalUrl={categoryCanonicalUrl}
          type="website"
          jsonLd={seoJsonLd}
        />
      )}
      <Header setView={handleSetView} />

      <div className={view === 'store' ? 'flex-1' : 'pt-24 flex-1'}>
        {/* CONTENT POLICY PAGE */}
        {view === 'content-policy' && (
          <ContentPolicyPage />
        )}

        {/* CHECKOUT */}
        {view === 'checkout' && (
          <div>
            <Checkout onBack={() => handleSetView('store')} />
          </div>
        )}

        {/* STORE */}
        {view === 'store' && (
          <div>
            <Hero 
              onShopNow={scrollToCollection} 
              onExplore={scrollToCollection} 
              isMainH1={selectedCategory === 'All' && !selectedProduct}
            />

            {/* Customer Reviews — right below hero trust strip, above Shop by Category */}
            <ReviewCarousel />

            {/* Categories first so users orient quickly */}
            <FeaturedCategories onSelectCategory={handleSelectCategory} />

            {/* Best sellers strip */}
            <HeroBestSellers
              products={products}
              onClick={handleProductClick}
            />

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
                  <div className="flex items-center justify-between">
                    {selectedCategory === 'All' ? (
                      <h2 className="text-2xl sm:text-3xl font-display text-black tracking-tight">
                        {activeCategorySeo.h1}
                      </h2>
                    ) : (
                      <h1 className="text-2xl sm:text-3xl font-display text-black tracking-tight">
                        {activeCategorySeo.h1}
                      </h1>
                    )}
                    <span className="text-xs text-muted font-body font-medium bg-black/5 px-3 py-1 rounded-full border border-black/10">
                      {filteredProducts.length} poster{filteredProducts.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 font-body mt-2 leading-relaxed max-w-2xl">
                    {activeCategorySeo.snippet}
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
                      }}
                      onFocus={() => searchQuery.trim().length >= 2 && setShowSuggestions(true)}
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

                {/* Bulk offer details under categories */}
                <BulkOffers />

                {/* ✅ GRID UPDATED */}
                {filteredProducts.length > 0 ? (
                  <ProductGrid
                    products={filteredProducts}
                    onProductClick={handleProductClick} // ✅ UPDATED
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

              {/* SEO FAQ Section with FAQPage Schema */}
              <FAQ />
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
            <img src={getImageUrl(cartToast.image, { width: 120 })} alt={cartToast.title} className="w-full h-full object-cover" />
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
            product={selectedProduct} 
            onClose={handleCloseProduct} 
            onAddedToCart={handleAddedToCart}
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
