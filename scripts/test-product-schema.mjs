import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const { SIZES, SITE_URL } = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { products } = loadTsModule(path.join(ROOT, 'src/data/products.ts'));
const {
  MERCHANT_RETURN_POLICY_ID,
  ORGANIZATION_ID,
} = loadTsModule(path.join(ROOT, 'src/data/ecommercePolicy.ts'));
const { getCanonicalProductPath, getCanonicalProductUrl } = loadTsModule(
  path.join(ROOT, 'src/utils/seoHelpers.ts')
);
const { buildProductPageJsonLd } = loadTsModule(path.join(ROOT, 'src/utils/productSchema.ts'));

function findNode(graph, type) {
  return graph.find((n) => n['@type'] === type);
}

test('single-price product emits Product (not ProductGroup) without invented fields', () => {
  const doc = buildProductPageJsonLd({
    id: 'p-single',
    title: 'Minimal Custom Print – Abstract 999',
    category: 'Abstract',
    image: '/assets/abstract/abstract-001.webp',
    description: 'Single edition print on archival paper.',
    price: 299,
    strikePrice: 399,
  });

  assert.equal(doc['@context'], 'https://schema.org');
  const graph = doc['@graph'];
  assert.ok(Array.isArray(graph));
  assert.equal(findNode(graph, 'ProductGroup'), undefined);

  const prod = findNode(graph, 'Product');
  assert.ok(prod);
  assert.equal(prod.offers['@type'], 'Offer');
  assert.equal(prod.offers.price, 299);
  assert.equal(prod.offers.priceCurrency, 'INR');
  assert.equal(prod.offers.availability, 'https://schema.org/InStock');
  assert.equal(prod.offers.priceSpecification.price, 399);
  assert.equal(prod.offers.priceValidUntil, undefined);
  assert.equal(prod.mpn, undefined);
  assert.equal(prod.gtin13, undefined);
  assert.equal(prod.aggregateRating, undefined);
  assert.equal(prod.review, undefined);
});

test('multi-variant poster emits ProductGroup with all SIZES variants and unique SKUs/URLs', () => {
  const sample = products.find((p) => p.id === 'p1007');
  assert.ok(sample, 'Expected p1007 in catalog');

  const doc = buildProductPageJsonLd(sample);
  const graph = doc['@graph'];
  const group = findNode(graph, 'ProductGroup');
  assert.ok(group);
  assert.equal(group.productGroupID, 'mollywood-272');
  assert.deepEqual(group.variesBy, ['https://schema.org/size']);
  assert.equal(group.hasVariant.length, SIZES.length);

  const canonical = getCanonicalProductUrl(sample);
  const skus = new Set();
  const urls = new Set();

  for (let i = 0; i < SIZES.length; i++) {
    const size = SIZES[i];
    const variant = group.hasVariant[i];
    assert.equal(variant['@type'], 'Product');
    assert.equal(variant.size, size.label);
    assert.equal(variant.sku, `mollywood-272-${size.id.toLowerCase()}`);
    assert.equal(variant.url, `${canonical}?size=${size.id}`);
    assert.equal(variant.offers.price, size.price);
    assert.equal(variant.offers.priceCurrency, 'INR');
    assert.equal(variant.offers.availability, 'https://schema.org/InStock');
    assert.equal(variant.offers.priceSpecification.price, size.strikePrice);
    assert.equal(variant.offers.hasMerchantReturnPolicy['@id'], MERCHANT_RETURN_POLICY_ID);
    assert.equal(variant.offers.seller['@id'], ORGANIZATION_ID);
    assert.equal(variant.offers.shippingDetails.shippingRate.value, 0);
    skus.add(variant.sku);
    urls.add(variant.url);
  }

  assert.equal(skus.size, SIZES.length);
  assert.equal(urls.size, SIZES.length);
});

test('genuine reviews and ratings render AggregateRating + Review; absent reviews omit them', () => {
  const base = products[0];
  const withoutReviews = buildProductPageJsonLd(base);
  const groupNoRev = findNode(withoutReviews['@graph'], 'ProductGroup');
  assert.equal(groupNoRev.aggregateRating, undefined);
  assert.equal(groupNoRev.review, undefined);

  const withReviews = buildProductPageJsonLd({
    ...base,
    reviews: [
      {
        author: 'Arjun',
        ratingValue: 5,
        reviewBody: 'Sharp archival print.',
        datePublished: '2026-12-01',
      },
      {
        author: 'Meera',
        ratingValue: 4,
        reviewBody: 'Great matte texture.',
        datePublished: '2026-12-02',
      },
    ],
  });
  const groupRev = findNode(withReviews['@graph'], 'ProductGroup');
  assert.equal(groupRev.aggregateRating['@type'], 'AggregateRating');
  assert.equal(groupRev.aggregateRating.ratingValue, 4.5);
  assert.equal(groupRev.aggregateRating.reviewCount, 2);
  assert.equal(groupRev.review.length, 2);
  assert.equal(groupRev.review[0].author.name, 'Arjun');
});

test('inventory statuses and optional GTIN/MPN identifiers map accurately', () => {
  const base = products[1];
  const outOfStockDoc = buildProductPageJsonLd({
    ...base,
    inStock: false,
    mpn: 'WF-ABS-002',
    gtin13: '8901234567890',
    priceValidUntil: '2026-12-31',
  });
  const groupOos = findNode(outOfStockDoc['@graph'], 'ProductGroup');
  for (const variant of groupOos.hasVariant) {
    assert.equal(variant.offers.availability, 'https://schema.org/OutOfStock');
    assert.equal(variant.mpn, 'WF-ABS-002');
    assert.equal(variant.gtin13, '8901234567890');
    assert.equal(variant.offers.priceValidUntil, '2026-12-31');
  }

  const preOrderDoc = buildProductPageJsonLd({
    ...base,
    availability: 'PreOrder',
  });
  const groupPre = findNode(preOrderDoc['@graph'], 'ProductGroup');
  assert.equal(groupPre.hasVariant[0].offers.availability, 'https://schema.org/PreOrder');
});

test('all 1850 prerendered product HTML pages contain valid self-consistent ProductGroup JSON-LD', () => {
  const distDir = path.join(ROOT, 'dist');
  assert.ok(fs.existsSync(distDir), 'dist/ must exist before running validation tests');

  for (const product of products) {
    const htmlPath = path.join(distDir, getCanonicalProductPath(product).slice(1) + '.html');
    assert.ok(fs.existsSync(htmlPath), `Missing prerendered file: ${htmlPath}`);

    const html = fs.readFileSync(htmlPath, 'utf8');
    const jsonMatch = html.match(
      /<script id="seo-json-ld" type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/
    );
    assert.ok(jsonMatch, `Missing JSON-LD on ${product.id}`);

    const parsed = JSON.parse(jsonMatch[1]);
    const graph = parsed['@graph'];
    assert.ok(Array.isArray(graph), `Invalid @graph on ${product.id}`);

    const groups = graph.filter((n) => n['@type'] === 'ProductGroup');
    const topProducts = graph.filter((n) => n['@type'] === 'Product');
    const mrps = graph.filter((n) => n['@type'] === 'MerchantReturnPolicy');
    const orgs = graph.filter((n) => n['@type'] === 'Organization');
    const breadcrumbs = graph.filter((n) => n['@type'] === 'BreadcrumbList');

    assert.equal(groups.length, 1, `Expected 1 ProductGroup on ${product.id}`);
    assert.equal(topProducts.length, 0, `Unexpected duplicate top-level Product on ${product.id}`);
    assert.equal(mrps.length, 1, `Expected 1 MerchantReturnPolicy on ${product.id}`);
    assert.equal(orgs.length, 1, `Expected 1 Organization on ${product.id}`);
    assert.equal(breadcrumbs.length, 1, `Expected 1 BreadcrumbList on ${product.id}`);

    const group = groups[0];
    assert.equal(group.hasVariant.length, SIZES.length);
    assert.ok(group.name.length > 0);
    assert.ok(group.image[0].startsWith('https://'));
    assert.equal(group.aggregateRating, undefined);
    assert.equal(group.review, undefined);

    const h1Match = html.match(/<h1>([\s\S]*?)<\/h1>/);
    assert.ok(h1Match, `Missing H1 on ${product.id}`);
    const decodedH1 = h1Match[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"');
    assert.equal(decodedH1, group.name, `H1 mismatch with ProductGroup.name on ${product.id}`);

    assert.equal(mrps[0]['@id'], MERCHANT_RETURN_POLICY_ID);
    assert.equal(mrps[0].applicableCountry, 'IN');
    assert.equal(mrps[0].returnPolicyCategory, 'https://schema.org/MerchantReturnNotPermitted');
    assert.equal(orgs[0]['@id'], ORGANIZATION_ID);
    assert.equal(breadcrumbs[0].itemListElement[0].item, `${SITE_URL}/`);
  }
});
