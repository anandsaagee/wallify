import { useState, useMemo, useCallback, useEffect } from 'react';
import { products, ProductItem } from '../data/products';
import { CATEGORIES } from '../data/config';
import { searchProducts } from '../utils/productSearch';

function getInitialSearchQuery(): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('search') || '';
}

// Detect category from URL on initial load or popstate
function getInitialCategory(): string {
  if (typeof window === 'undefined') return 'All';
  const path = window.location.pathname.toLowerCase();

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

// Fisher-Yates Shuffle Algorithm for optimal randomness
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function useProductFilters() {
  const [selectedCategory, setSelectedCategory] = useState<string>(getInitialCategory);
  const [selectedSize, setSelectedSize] = useState('All');
  const [searchQuery, setSearchQueryState] = useState<string>(getInitialSearchQuery);
  const [pinnedProductId, setPinnedProductId] = useState<string | null>(null);

  const setSearchQuery = useCallback((nextQuery: string) => {
    setSearchQueryState(nextQuery);
    setPinnedProductId(null);
  }, []);

  // Sync category on browser back / forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setSelectedCategory(getInitialCategory());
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
      });
    }

    const filtered =
      selectedCategory === 'All'
        ? products
        : products.filter((p) => p.category === selectedCategory);

    // Randomize browsing order when no search query is active
    return shuffleArray(filtered);
  }, [selectedCategory, searchQuery, pinnedProductId]);

  const handleClearFilters = useCallback(() => {
    setSearchQueryState('');
    setPinnedProductId(null);
    setSelectedCategory('All');
    setSelectedSize('All');
    if (window.location.pathname !== '/') {
      window.history.pushState({ category: 'All' }, '', '/');
    }
  }, []);

  const handleSetSelectedCategory = useCallback((category: string) => {
    setSelectedCategory(category);
    if (category === 'All') {
      window.history.pushState({ category: 'All' }, '', '/');
    } else {
      window.history.pushState({ category }, '', `/category/${category.toLowerCase()}`);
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
    searchQuery,
    setSearchQuery,
    applySearchSuggestion,
    filteredProducts,
    handleClearFilters
  };
}

