import React, { memo, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { TrendingUp, Flame } from 'lucide-react';
import { ITEMS_PER_PAGE, SIZES } from '../data/config';
import { OptimizedImage } from './OptimizedImage';
import { preloadImageVariant } from '../utils/imageUrl';
import { getGridColumnCount } from '../utils/gridLayout';
import {
  getCleanPosterName,
  getProductSlug,
  buildAutomotiveConciseAltText,
} from '../utils/seoHelpers';

const FROM_PRICE = SIZES[0].price;

export interface Product {
  id: string;
  title: string;
  category: string;
  image: string;
  seoTitle?: string;
  metaDescription?: string;
  seoAltText?: string;
}

type ObserverCallback = (visible: boolean) => void;

function useIntersectionObserver(
  ref: React.RefObject<Element>,
  callback: ObserverCallback,
  options?: IntersectionObserverInit
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => callbackRef.current(entry.isIntersecting),
      options
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, options]);
}

const ProductCard: React.FC<{
  product: Product;
  onSelect: (product: Product) => void;
  index: number;
  prioritizeAboveFold: boolean;
}> = memo(
  ({ product, onSelect, index, prioritizeAboveFold }) => {
    const [error, setError] = useState(false);

    const isBestSeller = useMemo(() => {
      const numId = parseInt(product.id.replace(/\D/g, ''), 10);
      return !isNaN(numId) && numId > 0 && numId % 12 === 0;
    }, [product.id]);

    const isHotDeal = useMemo(() => {
      const numId = parseInt(product.id.replace(/\D/g, ''), 10);
      return !isNaN(numId) && numId > 0 && (numId + 3) % 15 === 0;
    }, [product.id]);

    const animDelay = useMemo(() => `${Math.min(index, 12) * 30}ms`, [index]);
    const isAutomotive = product.category === 'Automotive';
    const cleanName = useMemo(() => getCleanPosterName(product.title), [product.title]);
    const cardAlt = useMemo(
      () =>
        isAutomotive
          ? buildAutomotiveConciseAltText(product)
          : `${product.title} ${product.category} HD wall poster print`,
      [product, isAutomotive]
    );
    const slug = useMemo(() => getProductSlug(product), [product]);
    const productHref = `/posters/${product.category.toLowerCase()}/${slug}`;
    const hoverPreloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const preloadPreview = useCallback(() => {
      preloadImageVariant(product.image, 'preview', { limit: isAutomotive });
    }, [product.image, isAutomotive]);

    const handleMouseEnter = useCallback(() => {
      if (hoverPreloadTimerRef.current) clearTimeout(hoverPreloadTimerRef.current);
      hoverPreloadTimerRef.current = setTimeout(preloadPreview, 50);
    }, [preloadPreview]);

    const handleMouseLeave = useCallback(() => {
      if (hoverPreloadTimerRef.current) {
        clearTimeout(hoverPreloadTimerRef.current);
        hoverPreloadTimerRef.current = null;
      }
    }, []);

    useEffect(() => {
      return () => {
        if (hoverPreloadTimerRef.current) clearTimeout(hoverPreloadTimerRef.current);
      };
    }, []);

    return (
      <a
        href={productHref}
        onPointerDown={preloadPreview}
        onTouchStart={preloadPreview}
        onFocus={preloadPreview}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={(e) => {
          e.preventDefault();
          onSelect(product);
        }}
        aria-label={`View ${cleanName} ${product.category} Poster`}
        className="group cursor-pointer flex flex-col gap-1.5 active:scale-[0.97] transition-transform duration-150 will-change-transform no-underline"
        style={{ animationDelay: animDelay, contain: 'layout style paint' }}
      >
        <div className="aspect-[3/4] rounded-xl overflow-hidden bg-gray-100 border border-black/8 relative">
          {error && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-gray-100">
              <span className="text-xs text-muted">Image unavailable</span>
            </div>
          )}
          <OptimizedImage
            src={product.image}
            alt={cardAlt}
            variant="listing"
            width={300}
            height={400}
            priority={prioritizeAboveFold && index < 4}
            limit={isAutomotive}
            onError={() => setError(true)}
            containerClassName="absolute inset-0 w-full h-full"
            className="transition-transform duration-500 will-change-transform group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-150" />

          {isBestSeller && (
            <div className="absolute top-2 left-2 z-10 bg-primary text-black text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-md uppercase tracking-tight shadow-md flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              <span className="hidden sm:inline">Best Seller</span>
              <span className="sm:hidden">Hot</span>
            </div>
          )}

          {isHotDeal && !isBestSeller && (
            <div className="absolute top-2 left-2 z-10 bg-rose-500 text-white text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-md uppercase tracking-tight shadow-md flex items-center gap-1 animate-pulse">
              <Flame className="w-3 h-3 fill-current" />
              <span>Hot Deal</span>
            </div>
          )}
        </div>

        <div className="px-0.5 flex flex-col gap-0.5">
          <span className="text-[10px] sm:text-[11px] text-muted font-bold uppercase tracking-wider truncate block">
            {product.category}
          </span>
          <h3 className="text-xs sm:text-sm font-semibold text-gray-900 truncate leading-tight">
            {cleanName}
          </h3>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-[11px] sm:text-xs font-black text-primary leading-none">
              from ₹{FROM_PRICE}
            </span>
            <span className="text-[10px] text-gray-400 font-medium leading-none line-through">
              ₹{SIZES[0].strikePrice}
            </span>
          </div>
        </div>
      </a>
    );
  }
);

ProductCard.displayName = 'ProductCard';

interface ProductGridProps {
  products: Product[];
  onProductClick: (product: Product) => void;
  prioritizeAboveFold?: boolean;
  /** When set, caps the grid strictly to this many rows (no infinite scroll) */
  maxRows?: number;
}

export const ProductGrid: React.FC<ProductGridProps> = memo(({
  products,
  onProductClick,
  prioritizeAboveFold = false,
  maxRows,
}) => {
  const [displayedCount, setDisplayedCount] = useState(ITEMS_PER_PAGE);
  const [columns, setColumns] = useState(() =>
    typeof window !== 'undefined' ? getGridColumnCount(window.innerWidth) : 2
  );
  const isRowLimited = typeof maxRows === 'number' && maxRows > 0;

  useEffect(() => {
    setDisplayedCount(ITEMS_PER_PAGE);
  }, [products]);

  useEffect(() => {
    if (!isRowLimited || typeof window === 'undefined') return;
    const handleResize = () => {
      const nextCols = getGridColumnCount(window.innerWidth);
      setColumns((prev) => (prev === nextCols ? prev : nextCols));
    };
    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, [isRowLimited]);

  const pageProducts = useMemo(() => {
    const limit = isRowLimited ? maxRows * columns : displayedCount;
    return products.slice(0, limit);
  }, [products, isRowLimited, maxRows, columns, displayedCount]);

  const sentinelRef = useRef<HTMLDivElement>(null);

  const observerCallback = useCallback(
    (visible: boolean) => {
      if (isRowLimited) return;
      if (visible && displayedCount < products.length) {
        setDisplayedCount((prev) => Math.min(prev + ITEMS_PER_PAGE, products.length));
      }
    },
    [isRowLimited, displayedCount, products.length]
  );

  const observerOptions = useMemo(() => ({ rootMargin: '300px' }), []);
  
  useIntersectionObserver(
    sentinelRef as React.RefObject<Element>,
    observerCallback,
    observerOptions
  );

  return (
    <div
      id="collection"
      style={{ overscrollBehavior: 'contain' }}
      className="overscroll-contain"
    >
      <div
        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 px-4 sm:px-5 lg:px-7"
      >
        {pageProducts.map((product, index) => (
          <ProductCard
            key={product.id}
            product={product}
            onSelect={onProductClick}
            index={index}
            prioritizeAboveFold={prioritizeAboveFold}
          />
        ))}
      </div>

      {!isRowLimited && (
        <div ref={sentinelRef} className="h-10 w-full mt-4" aria-hidden="true" />
      )}

      {isRowLimited && products.length > 0 && (
        <p className="text-center text-xs text-muted font-medium mt-6 mb-2 px-4">
          Showing {maxRows} randomized rows ({pageProducts.length} posters) · Select a category or search above to browse all {products.length} posters
        </p>
      )}

      {!isRowLimited && displayedCount >= products.length && products.length > 0 && (
        <p className="text-center text-xs text-muted font-medium mt-3 mb-8">
          Showing all {products.length} posters
        </p>
      )}
    </div>
  );
});

ProductGrid.displayName = 'ProductGrid';
