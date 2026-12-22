import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type { ProductItem } from '../data/products';
import { CATEGORIES } from '../data/config';
import { searchProducts } from '../utils/productSearch';
import {
  getAutomotiveSubcollectionById,
  matchesAutomotiveSubcollection,
} from '../utils/seoHelpers';

function getInitialSearchQuery(): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('search') || '';
}

// Detect category from URL on initial load or popstate
function getInitialCategory(): string {
  if (typeof window === 'undefined') return 'All';
  const path = window.location.pathname.toLowerCase();

  if (path.match(/^\/category\/automotive\/([a-z0-9_-]+)\/?$/)) {
    return 'Automotive';
  }

  const matchCategory = path.match(/^\/category\/([a-z0-9_-]+)\/?$/);
  if (matchCategory) {
    const slug = matchCategory[1];
    const found = CATEGORIES.find((c) => c !== 'All' && c.toLowerCase() === slug);
    if (found) return found;
  }

  const matchWallPosters = path.match(/^\/([a-z0-9_-]+)-wall-posters\/?$/);
  if (matchWallPosters) {
    const slug = matchWallPosters[1];
    const found = CATEGORIES.find((c) => c !== 'All' && c.toLowerCase() === slug);
    if (found) return found;
  }

  return 'All';
}

function getInitialAutomotiveSubcollection(): string {
  if (typeof window === 'undefined') return 'all';
  const path = window.location.pathname.toLowerCase();
  const match = path.match(/^\/category\/automotive\/([a-z0-9_-]+)\/?$/);
  if (!match) return 'all';
  const found = getAutomotiveSubcollectionById(match[1]);
  return found ? found.id : 'all';
}

// Fisher-Yates Shuffle Algorithm for optimal randomness
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function useProductFilters(catalog: readonly ProductItem[]) {
  const [selectedCategory, setSelectedCategory] = useState<string>(getInitialCategory);
  const [selectedSize, setSelectedSize] = useState('All');
  const [automotiveSubcollection, setAutomotiveSubcollectionState] = useState<string>(
    getInitialAutomotiveSubcollection
  );
  const [searchQuery, setSearchQueryState] = useState<string>(getInitialSearchQuery);
  const [pinnedProductId, setPinnedProductId] = useState<string | null>(null);
  const sessionOrderCacheRef = useRef<Map<string, ProductItem[]>>(new Map());

  const setSearchQuery = useCallback((nextQuery: string) => {
    setSearchQueryState(nextQuery);
    setPinnedProductId(null);
  }, []);

  // Sync category & sub-collection on browser back / forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setSelectedCategory(getInitialCategory());
      setAutomotiveSubcollectionState(getInitialAutomotiveSubcollection());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length > 0) {
      return searchProducts(q, {
        categoryFilter: selectedCategory,
        activeCategory: selectedCategory,
        pinnedProductId,
        catalog,
      });
    }

    const filtered =
      selectedCategory === 'All'
        ? [...catalog]
        : catalog.filter((p) => p.category === selectedCategory);

    // Keep Automotive in deterministic catalog order (and filterable by subcollection)
    // so Googlebot sees consistent rendered links aligned with prerendered HTML.
    if (selectedCategory === 'Automotive') {
      if (automotiveSubcollection !== 'all') {
        const sub = getAutomotiveSubcollectionById(automotiveSubcollection);
        if (sub) {
          return filtered.filter((p) => matchesAutomotiveSubcollection(sub, p));
        }
      }
      return filtered;
    }

    // Cache randomized browsing order per category & catalog size in this session so
    // switching categories or clearing search reuses already-cached grid thumbnails.
    const cacheKey = `${selectedCategory}:${filtered.length}`;
    const cachedOrder = sessionOrderCacheRef.current.get(cacheKey);
    if (cachedOrder) {
      return cachedOrder;
    }
    const shuffled = shuffleArray(filtered);
    if (shuffled.length > 0) {
      sessionOrderCacheRef.current.set(cacheKey, shuffled);
    }
    return shuffled;
  }, [catalog, selectedCategory, searchQuery, pinnedProductId, automotiveSubcollection]);

  const handleClearFilters = useCallback(() => {
    setSearchQueryState('');
    setPinnedProductId(null);
    setSelectedCategory('All');
    setSelectedSize('All');
    setAutomotiveSubcollectionState('all');
    if (window.location.pathname !== '/') {
      window.history.pushState({ category: 'All' }, '', '/');
    }
  }, []);

  const handleSetSelectedCategory = useCallback((category: string, subcollectionId = 'all') => {
    setSelectedCategory(category);
    const validSub =
      category === 'Automotive' ? getAutomotiveSubcollectionById(subcollectionId) : null;
    const nextSubId = validSub ? validSub.id : 'all';
    setAutomotiveSubcollectionState(nextSubId);

    if (category === 'All') {
      window.history.pushState({ category: 'All' }, '', '/');
    } else if (category === 'Automotive' && nextSubId !== 'all') {
      window.history.pushState(
        { category, subcollection: nextSubId },
        '',
        `/category/automotive/${nextSubId}`
      );
    } else {
      window.history.pushState({ category }, '', `/category/${category.toLowerCase()}`);
    }
  }, []);

  const handleSetAutomotiveSubcollection = useCallback((subId: string) => {
    const validSub = getAutomotiveSubcollectionById(subId);
    const nextSubId = validSub ? validSub.id : 'all';
    setSelectedCategory('Automotive');
    setAutomotiveSubcollectionState(nextSubId);
    const targetPath =
      nextSubId === 'all' ? '/category/automotive' : `/category/automotive/${nextSubId}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ category: 'Automotive', subcollection: nextSubId }, '', targetPath);
    }
  }, []);

  const applySearchSuggestion = useCallback(
    (product: ProductItem, nextQuery: string) => {
      setSearchQueryState(nextQuery);
      setPinnedProductId(product.id);
      if (selectedCategory !== 'All' && product.category !== selectedCategory) {
        handleSetSelectedCategory('All');
      }
    },
    [selectedCategory, handleSetSelectedCategory]
  );

  return {
    selectedCategory,
    setSelectedCategory: handleSetSelectedCategory,
    selectedSize,
    setSelectedSize,
    automotiveSubcollection,
    setAutomotiveSubcollection: handleSetAutomotiveSubcollection,
    searchQuery,
    setSearchQuery,
    applySearchSuggestion,
    filteredProducts,
    handleClearFilters
  };
}

