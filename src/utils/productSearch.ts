import type { ProductItem } from '../data/products';
import { splitPosterTitle } from './seoHelpers';

const CATEGORY_ALIASES: Record<string, readonly string[]> = {
  Automotive: ['car', 'cars', 'auto', 'automobile', 'automobiles', 'supercar', 'supercars', 'vehicle', 'motorsport', 'jdm'],
  Mollywood: ['malayalam', 'kerala', 'movie', 'movies', 'film', 'films', 'cinema'],
  Tamil: ['kollywood', 'tamil', 'movie', 'movies', 'film', 'films', 'cinema'],
  Hollywood: ['movie', 'movies', 'film', 'films', 'cinema'],
  Football: ['soccer', 'football'],
  Quotes: ['quote', 'quotes', 'motivation', 'motivational', 'mindset'],
  Spiritual: ['spiritual', 'devotional', 'god', 'calm', 'meditation'],
  Music: ['music', 'album', 'band', 'singer', 'song', 'songs'],
  Anime: ['anime', 'manga', 'otaku'],
  Abstract: ['abstract', 'aesthetic', 'modern', 'minimal', 'minimalist'],
};

const TOKEN_SYNONYMS: Record<string, readonly (readonly string[])[]> = {
  cr7: [['cristiano', 'ronaldo']],
  lm10: [['lionel', 'messi']],
  njr: [['neymar']],
  barca: [['barcelona']],
  fcb: [['barcelona']],
  manu: [['manchester', 'united']],
  mufc: [['manchester', 'united']],
  utd: [['united']],
  lfc: [['liverpool']],
  jjk: [['jujutsu', 'kaisen']],
  aot: [['attack', 'on', 'titan']],
  snk: [['attack', 'on', 'titan']],
  mha: [['my', 'hero', 'academia']],
  bnha: [['my', 'hero', 'academia']],
  dbz: [['dragon', 'ball']],
  dragonball: [['dragon', 'ball']],
  op: [['one', 'piece']],
  onepiece: [['one', 'piece']],
  opm: [['one', 'punch', 'man']],
  csm: [['chainsaw', 'man']],
  kny: [['demon', 'slayer']],
  ds: [['demon', 'slayer']],
  f1: [['formula', '1'], ['formula', 'one']],
  formula1: [['f1']],
  formulaone: [['f1']],
  gt3rs: [['gt3', 'rs']],
  gtr: [['gt', 'r']],
  rx7: [['rx', '7']],
  merc: [['mercedes']],
  chevy: [['chevrolet']],
  bike: [['motorcycle']],
  bikes: [['motorcycle']],
  himym: [['how', 'i', 'met', 'your', 'mother']],
  bb: [['breaking', 'bad']],
  spidey: [['spider', 'man'], ['spiderman']],
  spiderman: [['spider', 'man']],
  ironman: [['iron', 'man']],
  batman: [['dark', 'knight']],
  srk: [['shah', 'rukh']],
  dq: [['dulquer']],
  lalettan: [['mohanlal']],
  a10: [['mohanlal']],
  mammukka: [['mammootty']],
  ikka: [['mammootty']],
  ikkaka: [['mammootty']],
  fafa: [['fahadh']],
  thalapathy: [['vijay']],
  thala: [['ajith']],
  rajini: [['rajinikanth']],
  malayalm: [['malayalam']],
  molywood: [['mollywood']],
  mohanlaal: [['mohanlal']],
  mammoty: [['mammootty']],
  mamootty: [['mammootty']],
  wallposter: [['wall', 'poster']],
  wallposters: [['wall', 'poster']],
};

const STOP_WORDS = new Set(['for', 'the', 'a', 'an', 'of', 'in', 'on', 'to', 'and', 'with']);
const STORE_CONTEXT_TERMS = new Set([
  'wall',
  'walls',
  'wallposter',
  'wallposters',
  'room',
  'makeover',
  'decor',
  'poster',
  'posters',
]);

interface IndexedField {
  padded: string;
  words: string[];
  exactWords: Set<string>;
}

export interface SearchablePoster {
  product: ProductItem;
  idCode: string;
  displayTitle: string;
  codeField: IndexedField;
  primaryField: IndexedField;
  seoField: IndexedField;
  categoryField: IndexedField;
  detailField: IndexedField;
}

export interface SearchSuggestion {
  idCode: string;
  displayTitle: string;
  label: string;
  product: ProductItem;
}

interface ParsedToken {
  spaced: string;
  compact: string;
  singular: string | null;
  synonymGroups: readonly (readonly string[])[] | null;
}

/** Extract display title and catalog ID code from standardized poster titles. */
export function parsePosterTitle(rawTitle: string): { idCode: string; displayTitle: string } {
  if (!rawTitle) return { idCode: '', displayTitle: '' };
  const { displayName, idCode } = splitPosterTitle(rawTitle);
  return {
    idCode: idCode || displayName,
    displayTitle: displayName,
  };
}

function normalizeBase(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '');
}

function buildIndexedField(rawText: string, includeBigrams = false): IndexedField {
  const base = normalizeBase(rawText);
  const spaced = base.replace(/[^a-z0-9]+/g, ' ').trim();
  const words = spaced ? spaced.split(' ') : [];
  const exactWords = new Set<string>(words);

  // Preserve hyphen/slash/dot joined tokens such as "gt-r" -> "gtr", "spider-man" -> "spiderman", "a1-005" -> "a1005"
  const compoundMatches = base.match(/[a-z0-9]+(?:[-_./][a-z0-9]+)+/g);
  if (compoundMatches) {
    for (const token of compoundMatches) {
      const joined = token.replace(/[^a-z0-9]+/g, '');
      if (joined.length >= 2) {
        exactWords.add(joined);
      }
    }
  }

  // Optionally join adjacent title word pairs so "one piece" -> "onepiece", "gt3 rs" -> "gt3rs", "iron man" -> "ironman"
  if (includeBigrams && words.length > 1) {
    for (let i = 0; i < words.length - 1; i++) {
      const pair = words[i] + words[i + 1];
      if (pair.length >= 4) {
        exactWords.add(pair);
      }
    }
  }

  return {
    padded: spaced ? ` ${spaced} ` : ' ',
    words,
    exactWords,
  };
}

const SEARCH_INDEX_CACHE = new WeakMap<readonly ProductItem[], SearchablePoster[]>();

function getSearchIndex(catalog: readonly ProductItem[]): SearchablePoster[] {
  const cached = SEARCH_INDEX_CACHE.get(catalog);
  if (cached) return cached;

  const built: SearchablePoster[] = catalog.map((product) => {
    const { idCode, displayTitle } = parsePosterTitle(product.title);
    const cleanSeoTitle = (product.seoTitle || '')
      .replace(/\s*\|\s*Wallify.*$/i, '')
      .trim();
    const labelStem = (product.label || '').replace(/\.[^.]+$/, '');
    const catAliases = CATEGORY_ALIASES[product.category] || [];

    return {
      product,
      idCode,
      displayTitle,
      codeField: buildIndexedField(`${idCode} ${product.id} ${labelStem}`),
      primaryField: buildIndexedField(displayTitle, true),
      seoField: buildIndexedField(cleanSeoTitle || product.seoTitle || '', true),
      categoryField: buildIndexedField(`${product.category} ${catAliases.join(' ')}`),
      detailField: buildIndexedField(
        `${product.metaDescription || ''} ${product.description || ''} ${product.seoAltText || ''}`,
        true
      ),
    };
  });

  SEARCH_INDEX_CACHE.set(catalog, built);
  return built;
}

function parseQuery(rawQuery: string): {
  tokens: ParsedToken[];
  phraseSpaced: string;
  phraseCompact: string;
} | null {
  const base = normalizeBase(rawQuery).trim();
  if (!base) return null;

  const rawParts = base.split(/\s+/);
  const tokens: ParsedToken[] = [];

  for (const part of rawParts) {
    const compact = part.replace(/[^a-z0-9]+/g, '');
    if (!compact) continue;
    const spaced = part.replace(/[^a-z0-9]+/g, ' ').trim();
    const singular =
      compact.length >= 4 && compact.endsWith('s') && !compact.endsWith('ss')
        ? compact.slice(0, -1)
        : null;
    tokens.push({
      spaced,
      compact,
      singular,
      synonymGroups: TOKEN_SYNONYMS[compact] || null,
    });
  }

  if (tokens.length === 0) return null;

  const contentTokens = tokens.filter((t) => !STOP_WORDS.has(t.compact));
  const activeTokens = contentTokens.length > 0 ? contentTokens : tokens;

  return {
    tokens: activeTokens,
    phraseSpaced: activeTokens.map((t) => t.spaced).join(' '),
    phraseCompact: activeTokens.map((t) => t.compact).join(''),
  };
}

function scoreSingleTerm(
  spaced: string,
  compact: string,
  field: IndexedField,
  wExact: number,
  wPrefix: number,
  wSubstring: number,
  allowPrefix: boolean,
  allowSubstring: boolean
): number {
  if (
    field.exactWords.has(compact) ||
    (spaced && spaced !== compact && field.padded.includes(` ${spaced} `))
  ) {
    return wExact;
  }
  if (allowPrefix && compact.length >= 2) {
    for (const word of field.words) {
      if (word.startsWith(compact)) {
        return wPrefix;
      }
    }
  }
  if (allowSubstring && compact.length >= 4) {
    for (const word of field.words) {
      if (word.includes(compact)) {
        return wSubstring;
      }
    }
  }
  return 0;
}

function scoreFieldForToken(
  token: ParsedToken,
  field: IndexedField,
  wExact: number,
  wPrefix: number,
  wSubstring: number,
  allowPrefix: boolean,
  allowSubstring: boolean
): number {
  const direct = scoreSingleTerm(
    token.spaced,
    token.compact,
    field,
    wExact,
    wPrefix,
    wSubstring,
    allowPrefix,
    allowSubstring
  );
  if (direct > 0) return direct;

  if (token.singular) {
    const singularScore = scoreSingleTerm(
      token.singular,
      token.singular,
      field,
      Math.round(wExact * 0.9),
      Math.round(wPrefix * 0.85),
      Math.round(wSubstring * 0.85),
      allowPrefix,
      allowSubstring
    );
    if (singularScore > 0) return singularScore;
  }

  if (token.synonymGroups) {
    for (const group of token.synonymGroups) {
      if (group.every((sw) => field.exactWords.has(sw))) {
        return Math.round(wExact * 0.85);
      }
    }
  }

  return 0;
}

function scorePhraseFallback(
  entry: SearchablePoster,
  phraseCompact: string
): number {
  const candidates = [phraseCompact, ...(TOKEN_SYNONYMS[phraseCompact]?.map((g) => g.join('')) || [])];
  for (const term of candidates) {
    if (!term) continue;
    if (entry.primaryField.exactWords.has(term)) return 420;
    if (entry.seoField.exactWords.has(term)) return 320;
    if (entry.detailField.exactWords.has(term)) return 90;
  }
  return 0;
}

function scoreEntry(
  entry: SearchablePoster,
  query: NonNullable<ReturnType<typeof parseQuery>>,
  activeCategory: string
): number {
  let total = 0;
  let allPrimary = true;
  let allPrimaryOrCategory = true;

  for (const token of query.tokens) {
    const scCode = scoreFieldForToken(token, entry.codeField, 460, 210, 0, true, false);
    const scPrimary = scoreFieldForToken(token, entry.primaryField, 180, 75, 16, true, true);
    const scSeo = scoreFieldForToken(token, entry.seoField, 140, 58, 12, true, true);
    const scCat = scoreFieldForToken(
      token,
      entry.categoryField,
      125,
      45,
      0,
      token.compact.length >= 3,
      false
    );
    const scDetail = scoreFieldForToken(
      token,
      entry.detailField,
      28,
      12,
      4,
      token.compact.length >= 3,
      true
    );

    const best = Math.max(scCode, scPrimary, scSeo, scCat, scDetail);
    if (best === 0) {
      if (STORE_CONTEXT_TERMS.has(token.compact)) {
        allPrimary = false;
        allPrimaryOrCategory = false;
        total += 8;
        continue;
      }
      if (query.tokens.length > 1) {
        const phraseScore = scorePhraseFallback(entry, query.phraseCompact);
        if (phraseScore > 0) {
          return phraseScore + (activeCategory !== 'All' && entry.product.category === activeCategory ? 45 : 0);
        }
      }
      return 0;
    }

    if (scCode === 0 && scPrimary === 0 && scSeo === 0) {
      allPrimary = false;
    }
    if (scCode === 0 && scPrimary === 0 && scSeo === 0 && scCat === 0) {
      allPrimaryOrCategory = false;
    }

    total += scCode + scPrimary + scSeo + scCat + scDetail;
  }

  // Exact ID/code match boost
  if (
    entry.codeField.exactWords.has(query.phraseCompact) ||
    entry.codeField.padded.trim() === query.phraseSpaced
  ) {
    total += 2000;
  }

  // Full subject / phrase boosts
  const phrasePad = ` ${query.phraseSpaced} `;
  if (entry.primaryField.padded.trim() === query.phraseSpaced) {
    total += 1500;
  } else if (entry.primaryField.padded.startsWith(phrasePad)) {
    total += 520;
  } else if (
    entry.primaryField.padded.includes(phrasePad) ||
    (query.tokens.length === 1 && entry.primaryField.exactWords.has(query.phraseCompact))
  ) {
    total += 340;
  } else if (entry.seoField.padded.startsWith(phrasePad)) {
    total += 380;
  } else if (
    entry.seoField.padded.includes(phrasePad) ||
    (query.tokens.length === 1 && entry.seoField.exactWords.has(query.phraseCompact))
  ) {
    total += 240;
  }

  if (allPrimary) {
    total += 260;
  } else if (allPrimaryOrCategory) {
    total += 130;
  }

  if (activeCategory !== 'All' && entry.product.category === activeCategory) {
    total += 45;
  }

  return total;
}

export interface SearchProductsOptions {
  /** Strictly restricts results when not 'All'. */
  categoryFilter?: string;
  /** Soft tie-breaker boost for currently viewed category. */
  activeCategory?: string;
  /** Optional product ID pinned to rank 1 (e.g. chosen from suggestions). */
  pinnedProductId?: string | null;
  limit?: number;
  catalog?: readonly ProductItem[];
}

/** Search and relevance-rank products across all fields cleanly. */
export function searchProducts(
  rawQuery: string,
  options: SearchProductsOptions = {}
): ProductItem[] {
  const {
    categoryFilter = 'All',
    activeCategory = 'All',
    pinnedProductId = null,
    limit,
    catalog = [],
  } = options;
  const parsed = parseQuery(rawQuery);
  if (!parsed) {
    return categoryFilter === 'All'
      ? [...catalog]
      : catalog.filter((p) => p.category === categoryFilter);
  }

  const index = getSearchIndex(catalog);
  const scored: Array<{ score: number; product: ProductItem }> = [];
  for (const entry of index) {
    if (categoryFilter !== 'All' && entry.product.category !== categoryFilter) continue;
    const score = scoreEntry(entry, parsed, activeCategory);
    if (score > 0) {
      const finalScore = entry.product.id === pinnedProductId ? score + 100000 : score;
      scored.push({ score: finalScore, product: entry.product });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const items = scored.map((item) => item.product);
  return typeof limit === 'number' ? items.slice(0, limit) : items;
}

/** Build accurate, deduplicated, relevance-ranked autocomplete suggestions with thumbnail metadata. */
export function getSearchSuggestions(
  rawQuery: string,
  activeCategory = 'All',
  limit = 8,
  catalog: readonly ProductItem[] = []
): SearchSuggestion[] {
  const parsed = parseQuery(rawQuery);
  if (!parsed) return [];

  // Require at least 2 alphanumeric chars total to avoid noisy 1-letter dropdowns
  if (parsed.phraseCompact.length < 2) return [];

  const index = getSearchIndex(catalog);
  const scored: Array<{ score: number; entry: SearchablePoster }> = [];
  for (const entry of index) {
    const score = scoreEntry(entry, parsed, activeCategory);
    if (score > 0) {
      scored.push({ score, entry });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const suggestions: SearchSuggestion[] = [];
  const seenIds = new Set<string>();
  for (const { entry } of scored) {
    if (suggestions.length >= limit) break;
    if (seenIds.has(entry.product.id)) continue;
    seenIds.add(entry.product.id);

    suggestions.push({
      idCode: entry.idCode,
      displayTitle: entry.displayTitle,
      label: entry.displayTitle,
      product: entry.product,
    });
  }

  return suggestions;
}
