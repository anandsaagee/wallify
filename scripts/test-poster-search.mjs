import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const { products } = loadTsModule(path.join(ROOT, 'src/data/products.ts'));
const { searchProducts, getSearchSuggestions, parsePosterTitle } = loadTsModule(
  path.join(ROOT, 'src/utils/productSearch.ts')
);

test('every poster in the 1850-item catalog is searchable by its ID code and primary display title', () => {
  assert.equal(products.length, 1850);
  for (const product of products) {
    const { idCode, displayTitle } = parsePosterTitle(product.title);
    const byCode = searchProducts(idCode, { catalog: products });
    assert.ok(
      byCode.some((p) => p.id === product.id),
      `Product ${product.id} (${idCode}) not found when searching by code`
    );

    const byTitle = searchProducts(displayTitle, { catalog: products });
    assert.ok(
      byTitle.some((p) => p.id === product.id),
      `Product ${product.id} (${displayTitle}) not found when searching by title`
    );
  }
});

test('expanded synonyms and compound queries match across all categories', () => {
  const dbzResults = searchProducts('dbz', { catalog: products });
  assert.equal(dbzResults.length, 3, 'dbz should match all 3 Dragon Ball / DBZ posters');
  assert.ok(searchProducts('barca', { catalog: products }).length >= 20, 'barca should match Barcelona');
  assert.ok(searchProducts('fcb', { catalog: products }).length >= 20, 'fcb should match Barcelona');
  assert.ok(searchProducts('kny', { catalog: products }).length >= 15, 'kny should match Demon Slayer');
  assert.ok(searchProducts('himym', { catalog: products }).length >= 1, 'himym should match HIMYM');
  assert.ok(searchProducts('bb', { catalog: products }).length >= 5, 'bb should match Breaking Bad');
  assert.ok(searchProducts('f1', { catalog: products }).length >= 55, 'f1 should match Formula 1');
  const ironmanResults = searchProducts('ironman', { catalog: products });
  const ironManTitlePosters = products.filter((p) => /iron[- ]?man/i.test(p.title));
  assert.ok(ironmanResults.length >= 7, 'ironman should match all Iron Man posters');
  for (const imp of ironManTitlePosters) {
    assert.ok(
      ironmanResults.some((p) => p.id === imp.id),
      `ironman search missing ${imp.id} (${imp.title})`
    );
  }
  assert.ok(
    searchProducts('spiderman', { catalog: products }).length >= 13,
    'spiderman should match Spider-Man posters'
  );
  assert.ok(
    searchProducts('gt3rs', { catalog: products }).length >= 76,
    'gt3rs should match GT3 RS posters'
  );
  assert.ok(
    searchProducts('group b', { catalog: products }).length >= 1,
    'full seoTitle suffix terms should be indexed'
  );
  assert.ok(
    getSearchSuggestions('gojo', 'All', 8, products).length > 0,
    'getSearchSuggestions should return ranked suggestions'
  );
});

test('Hero embeds PosterSearchBar and App wires global search fallback', () => {
  const heroSrc = fs.readFileSync(path.join(ROOT, 'src/components/Hero.tsx'), 'utf8');
  assert.ok(heroSrc.includes('<PosterSearchBar'), 'Hero must render PosterSearchBar');

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('searchBarProps={searchBarProps}'), 'App must pass searchBarProps to Hero');
  assert.ok(appSrc.includes('if (inCurrentCat.length === 0)'), 'App must fall back to All when category search has 0 hits');
});
