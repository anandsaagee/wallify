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
  META_PIXEL_ID,
  getMetaProductContentId,
  trackMetaPageView,
  trackMetaViewContent,
  trackMetaAddToCart,
  trackMetaInitiateCheckout,
  trackMetaPurchase,
  trackMetaSearch,
  trackMetaContact,
} = loadTsModule(path.join(ROOT, 'src/utils/metaPixel.ts'));

function withMockWindow(fbqImpl, fn) {
  const prevWindow = globalThis.window;
  globalThis.window = fbqImpl === undefined ? {} : { fbq: fbqImpl };
  try {
    fn();
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }
  }
}

test('HTML entrypoints and 404 pages embed Meta Pixel 1187066444044837 and noscript fallback', () => {
  const htmlFiles = ['index.html', 'public/404.html', 'public-deploy/404.html'];
  for (const relPath of htmlFiles) {
    const html = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    assert.ok(html.includes('https://connect.facebook.net/en_US/fbevents.js'), `${relPath} missing fbevents.js`);
    assert.ok(html.includes(`fbq('init', '${META_PIXEL_ID}')`), `${relPath} missing fbq init`);
    assert.ok(html.includes("fbq('track', 'PageView')"), `${relPath} missing initial PageView`);
    assert.ok(
      html.includes(`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`),
      `${relPath} missing noscript fallback pixel`
    );
  }
});

test('getMetaProductContentId matches catalog code and size SKU format', () => {
  assert.equal(
    getMetaProductContentId(
      { id: 'p211', title: 'Choso Blood Manipulation Jujutsu Kaisen Anime Poster – Anime 001' },
      'A5'
    ),
    'anime-001-a5'
  );
  assert.equal(
    getMetaProductContentId({ id: 'P999', title: 'Custom Artwork Without Code' }, 'A4'),
    'p999-a4'
  );
});

test('Meta Pixel event helpers emit expected standard events and payloads', () => {
  const calls = [];
  const fbqSpy = (...args) => calls.push(args);

  withMockWindow(fbqSpy, () => {
    const sampleProduct = {
      id: 'p211',
      title: 'Choso Blood Manipulation Jujutsu Kaisen Anime Poster – Anime 001',
      category: 'Anime',
    };

    trackMetaPageView();
    trackMetaViewContent(sampleProduct, 'A5', 49);
    trackMetaAddToCart(sampleProduct, 'A4', 478, 1);
    trackMetaInitiateCheckout(
      [{ productId: 'p211', title: sampleProduct.title, sizeId: 'A4', quantity: 2, unitPrice: 79 }],
      142,
      2
    );
    trackMetaPurchase(
      [{ productId: 'p211', title: sampleProduct.title, sizeId: 'A4', quantity: 2, unitPrice: 79 }],
      142,
      2,
      'ORD123'
    );
    trackMetaSearch('  jujutsu kaisen  ');
    trackMetaSearch('   ');
    trackMetaContact('hero_custom_poster_whatsapp');
  });

  assert.equal(calls.length, 7);
  assert.deepEqual(calls[0], ['track', 'PageView']);
  assert.deepEqual(calls[1], [
    'track',
    'ViewContent',
    {
      content_ids: ['anime-001-a5'],
      content_name: 'Choso Blood Manipulation Jujutsu Kaisen Anime Poster – Anime 001',
      content_category: 'Anime',
      content_type: 'product',
      value: 49,
      currency: 'INR',
    },
  ]);
  assert.deepEqual(calls[2], [
    'track',
    'AddToCart',
    {
      content_ids: ['anime-001-a4'],
      content_name: 'Choso Blood Manipulation Jujutsu Kaisen Anime Poster – Anime 001',
      content_category: 'Anime',
      content_type: 'product',
      contents: [{ id: 'anime-001-a4', quantity: 1, item_price: 478 }],
      num_items: 1,
      value: 478,
      currency: 'INR',
    },
  ]);
  assert.deepEqual(calls[3], [
    'track',
    'InitiateCheckout',
    {
      content_ids: ['anime-001-a4'],
      contents: [{ id: 'anime-001-a4', quantity: 2, item_price: 79 }],
      content_type: 'product',
      num_items: 2,
      value: 142,
      currency: 'INR',
    },
  ]);
  assert.deepEqual(calls[4], [
    'track',
    'Purchase',
    {
      content_ids: ['anime-001-a4'],
      contents: [{ id: 'anime-001-a4', quantity: 2, item_price: 79 }],
      content_type: 'product',
      num_items: 2,
      value: 142,
      currency: 'INR',
      order_id: 'ORD123',
    },
    { eventID: 'ORD123' },
  ]);
  assert.deepEqual(calls[5], ['track', 'Search', { search_string: 'jujutsu kaisen' }]);
  assert.deepEqual(calls[6], ['track', 'Contact', { content_name: 'hero_custom_poster_whatsapp' }]);
});

test('Meta Pixel helpers fail safely when fbq is blocked or throws', () => {
  withMockWindow(undefined, () => {
    assert.doesNotThrow(() => trackMetaPageView());
    assert.doesNotThrow(() => trackMetaSearch('porsche'));
  });
  withMockWindow(
    () => {
      throw new Error('Blocked by extension');
    },
    () => {
      assert.doesNotThrow(() => trackMetaPageView());
      assert.doesNotThrow(() =>
        trackMetaPurchase(
          [{ productId: 'p1', title: 'Test – Abstract 001', sizeId: 'A5', quantity: 1, unitPrice: 49 }],
          49,
          1,
          'ORDERR'
        )
      );
    }
  );
});

test('Built dist HTML pages include Meta Pixel base code and noscript tag', () => {
  const distPages = [
    'dist/index.html',
    'dist/404.html',
    'dist/checkout.html',
    'dist/content-policy.html',
    'dist/category/anime.html',
    'dist/category/automotive.html',
    'dist/posters/anime/anime-001.html',
  ];
  for (const relPath of distPages) {
    const fullPath = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(fullPath), `Missing built page: ${relPath}`);
    const html = fs.readFileSync(fullPath, 'utf8');
    assert.ok(html.includes(`fbq('init', '${META_PIXEL_ID}')`), `${relPath} missing fbq init`);
    assert.ok(
      html.includes(`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`),
      `${relPath} missing noscript fallback`
    );
  }
});
