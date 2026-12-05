import type { ProductItem } from './products';

type ChunkModule = { categoryProducts: ProductItem[] };

const CATEGORY_LOADERS: Record<string, () => Promise<ChunkModule>> = {
  abstract: () => import('./chunks/abstract'),
  anime: () => import('./chunks/anime'),
  automotive: () => import('./chunks/automotive'),
  football: () => import('./chunks/football'),
  hollywood: () => import('./chunks/hollywood'),
  mollywood: () => import('./chunks/mollywood'),
  music: () => import('./chunks/music'),
  quotes: () => import('./chunks/quotes'),
  spiritual: () => import('./chunks/spiritual'),
  tamil: () => import('./chunks/tamil'),
};

const resolvedChunks = new Map<string, ProductItem[]>();
const pendingChunks = new Map<string, Promise<ProductItem[]>>();
let allProductsCache: ProductItem[] | null = null;
let allProductsPending: Promise<ProductItem[]> | null = null;

export function loadCategoryProducts(category: string): Promise<ProductItem[]> {
  const slug = (category || '').toLowerCase().trim();
  const loader = CATEGORY_LOADERS[slug];
  if (!loader) {
    return loadAllProducts();
  }

  const cached = resolvedChunks.get(slug);
  if (cached) return Promise.resolve(cached);

  const pending = pendingChunks.get(slug);
  if (pending) return pending;

  const promise = loader().then((mod) => {
    resolvedChunks.set(slug, mod.categoryProducts);
    pendingChunks.delete(slug);
    return mod.categoryProducts;
  });
  pendingChunks.set(slug, promise);
  return promise;
}

export function loadAllProducts(): Promise<ProductItem[]> {
  if (allProductsCache) return Promise.resolve(allProductsCache);
  if (allProductsPending) return allProductsPending;

  const keys = Object.keys(CATEGORY_LOADERS);
  allProductsPending = Promise.all(keys.map((k) => loadCategoryProducts(k))).then((lists) => {
    const combined = lists.flat();
    allProductsCache = combined;
    allProductsPending = null;
    return combined;
  });

  return allProductsPending;
}

export function hasAllProductsLoaded(): boolean {
  return allProductsCache !== null;
}

export function getCachedCategoryProducts(category: string): ProductItem[] | null {
  if (category === 'All') return allProductsCache;
  return resolvedChunks.get((category || '').toLowerCase().trim()) || null;
}
