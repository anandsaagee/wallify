import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');

const { SITE_URL, SIZES } = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { products } = loadTsModule(path.join(ROOT, 'src/data/products.ts'));
const { CATEGORY_SEO } = loadTsModule(path.join(ROOT, 'src/data/categorySeo.ts'));
const { buildOrganizationSchema, buildProductOfferSchema, ORGANIZATION_ID, WEBSITE_ID } =
  loadTsModule(path.join(ROOT, 'src/data/ecommercePolicy.ts'));
const {
  getCleanPosterName,
  getProductSlug,
  getBareTitleSlug,
  getIdCodeSlug,
  getDisplayTitleSlug,
  getCanonicalProductPath,
  getCanonicalProductUrl,
  buildPosterMetaTitle,
  buildPosterMetaDescription,
  generatePosterAltText,
  generatePosterProductDescription,
} = loadTsModule(path.join(ROOT, 'src/utils/seoHelpers.ts'));
const { getImageUrl } = loadTsModule(path.join(ROOT, 'src/utils/imageUrl.ts'));

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function writeHtmlFile(relPath, html) {
  const fullPath = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, html, 'utf-8');
}

function renderHtml(template, meta) {
  let html = template;

  const robotsContent = meta.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`
  );

  if (meta.keywords) {
    html = html.replace(
      /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="keywords" content="${escapeHtml(meta.keywords)}" />`
    );
  }

  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${robotsContent}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`
  );

  // Update or remove hreflang tags
  html = html.replace(/\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>/gi, '');
  if (!meta.noindex) {
    const hreflangBlock = [
      `    <link rel="alternate" hreflang="en-IN" href="${escapeHtml(meta.canonicalUrl)}" />`,
      `    <link rel="alternate" hreflang="en" href="${escapeHtml(meta.canonicalUrl)}" />`,
      `    <link rel="alternate" hreflang="x-default" href="${escapeHtml(meta.canonicalUrl)}" />`,
    ].join('\n');
    html = html.replace(
      /(<link\s+rel="canonical"[^>]*>)/i,
      `$1\n${hreflangBlock}`
    );
  }

  const ogType = meta.type || 'website';
  const image = meta.image || `${SITE_URL}/wallify-logo.jpg`;

  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(image)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`
  );

  if (meta.jsonLd) {
    html = html.replace(
      /<script\s+id="seo-json-ld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script id="seo-json-ld" type="application/ld+json">\n${escapeJsonLd(meta.jsonLd)}\n  </script>`
    );
  } else {
    html = html.replace(
      /<script\s+id="seo-json-ld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      ''
    );
  }

  if (meta.bodyHtml) {
    const rootPattern = /<div id="root">[\s\S]*<\/div>(?=\s*<\/body>)/i;
    if (!rootPattern.test(html)) {
      throw new Error('Could not locate #root container in template HTML');
    }
    html = html.replace(rootPattern, `<div id="root">${meta.bodyHtml}</div>`);
  }

  return html;
}

function buildHomepageJsonLd() {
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
      buildOrganizationSchema(),
    ],
  };
}

function buildCategoryJsonLd(catName, catProducts, canonicalUrl) {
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
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: `${catName} Posters`, item: canonicalUrl },
        ],
      },
      {
        '@type': 'ItemList',
        name: `${catName} Wall Posters`,
        itemListElement: catProducts.slice(0, 12).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: getCanonicalProductUrl(item),
          name: item.seoTitle || `${getCleanPosterName(item.title)} Poster`,
        })),
      },
    ],
  };
}

function buildProductMeta(product) {
  const defaultSize = SIZES[1]; // A5 default matching ProductPreview.tsx
  const cleanTitle = getCleanPosterName(product.title);
  const seoTitle =
    product.seoTitle || buildPosterMetaTitle(product.title, product.category, defaultSize.label);
  const seoDesc =
    product.metaDescription || buildPosterMetaDescription(product.title, product.category);
  const canonicalUrl = getCanonicalProductUrl(product);
  const seoImage = getImageUrl(product.image, { width: 1200 });
  const altText = product.seoAltText || generatePosterAltText(product.title, product.category);
  const longDesc = product.metaDescription
    ? `${product.metaDescription} Available in ${defaultSize.label} size.`
    : generatePosterProductDescription(product.title, product.category);
  const catSlug = product.category.toLowerCase();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: `${cleanTitle} Poster`,
        image: [seoImage],
        description: seoDesc,
        sku: product.id,
        brand: { '@type': 'Brand', name: 'WallifyStore' },
        offers: buildProductOfferSchema({
          price: defaultSize.price,
          url: canonicalUrl,
          priceValidUntil: '2027-12-31',
        }),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: `${product.category} Posters`,
            item: `${SITE_URL}/category/${catSlug}`,
          },
          { '@type': 'ListItem', position: 3, name: `${cleanTitle} Poster`, item: canonicalUrl },
        ],
      },
    ],
  };

  const bodyHtml = `
      <main style="max-width:720px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/category/${escapeHtml(catSlug)}">${escapeHtml(product.category)} Posters</a></nav>
        <h1>${escapeHtml(cleanTitle)}</h1>
        <img src="${escapeHtml(seoImage)}" alt="${escapeHtml(altText)}" style="max-width:320px;height:auto" />
        <p>From ₹${SIZES[0].price} · ${escapeHtml(defaultSize.label)} ₹${defaultSize.price}</p>
        <p>${escapeHtml(longDesc)}</p>
        <p><a href="/category/${escapeHtml(catSlug)}">Explore more ${escapeHtml(product.category)} Wall Art</a></p>
      </main>`;

  return {
    title: seoTitle,
    description: seoDesc,
    canonicalUrl,
    image: seoImage,
    type: 'product',
    jsonLd,
    bodyHtml,
  };
}

function prerender() {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    console.error('dist/index.html not found. Run vite build first.');
    process.exit(1);
  }
  const template = fs.readFileSync(templatePath, 'utf-8');

  // 1. Homepage (dist/index.html)
  const homeSeo = CATEGORY_SEO['All'];
  const homeHtml = renderHtml(template, {
    title: homeSeo.metaTitle,
    description: homeSeo.metaDescription,
    keywords: homeSeo.metaKeywords,
    canonicalUrl: `${SITE_URL}/`,
    type: 'website',
    jsonLd: buildHomepageJsonLd(),
  });
  writeHtmlFile('index.html', homeHtml);

  // 2. Category pages (dist/category/<cat>.html)
  const categories = Object.keys(CATEGORY_SEO).filter((k) => k !== 'All');
  for (const catName of categories) {
    const catSeo = CATEGORY_SEO[catName];
    const catSlug = catName.toLowerCase();
    const catProducts = products.filter((p) => p.category === catName);
    const canonicalUrl = `${SITE_URL}/category/${catSlug}`;
    const linksHtml = catProducts
      .slice(0, 24)
      .map(
        (item) =>
          `<li><a href="${escapeHtml(getCanonicalProductPath(item))}">${escapeHtml(getCleanPosterName(item.title))}</a></li>`
      )
      .join('');

    const catHtml = renderHtml(template, {
      title: catSeo.metaTitle,
      description: catSeo.metaDescription,
      keywords: catSeo.metaKeywords,
      canonicalUrl,
      type: 'website',
      jsonLd: buildCategoryJsonLd(catName, catProducts, canonicalUrl),
      bodyHtml: `
      <main style="max-width:900px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / ${escapeHtml(catName)} Posters</nav>
        <h1>${escapeHtml(catSeo.h1)}</h1>
        <p>${escapeHtml(catSeo.snippet)}</p>
        <ul>${linksHtml}</ul>
      </main>`,
    });
    writeHtmlFile(path.join('category', `${catSlug}.html`), catHtml);
  }

  // 3. Canonical product pages (dist/posters/<cat>/<canonicalSlug>.html) + alias pages
  const writtenProductPaths = new Set();
  let canonicalCount = 0;
  let aliasCount = 0;

  for (const product of products) {
    const meta = buildProductMeta(product);
    const html = renderHtml(template, meta);
    const canonicalPath = getCanonicalProductPath(product);
    const relCanonical = canonicalPath.slice(1) + '.html';
    writeHtmlFile(relCanonical, html);
    writtenProductPaths.add(canonicalPath);
    canonicalCount++;
  }

  for (const product of products) {
    const catSlug = product.category.toLowerCase();
    const aliasSlugs = new Set([
      getBareTitleSlug(product),
      getIdCodeSlug(product),
      ...(catSlug === 'anime' ? [getDisplayTitleSlug(product)] : []),
    ]);

    let meta = null;
    let html = null;

    for (const aliasSlug of aliasSlugs) {
      if (!aliasSlug) continue;
      const aliasPath = `/posters/${catSlug}/${aliasSlug}`;
      if (writtenProductPaths.has(aliasPath)) continue;
      if (!html) {
        meta = buildProductMeta(product);
        html = renderHtml(template, meta);
      }
      writeHtmlFile(aliasPath.slice(1) + '.html', html);
      writtenProductPaths.add(aliasPath);
      aliasCount++;
    }
  }

  // 4. Policy page + policy section aliases (all canonicalising to /content-policy)
  const policyCanonical = `${SITE_URL}/content-policy`;
  const policyHtml = renderHtml(template, {
    title: 'Store, Shipping, Return & Content Policies | WallifyStore',
    description:
      'Official WallifyStore policies: free prepaid shipping across India (no COD), 1–2 business days processing, 3–6 business days delivery, no general returns, 48-hour replacement with unboxing video, cancellations, and content rights.',
    canonicalUrl: policyCanonical,
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Store, Shipping, Return & Content Policies | WallifyStore',
      url: policyCanonical,
      description:
        'WallifyStore official policies covering free India prepaid shipping (no COD), 1-2 day order processing, 48-hour replacement with unboxing video, cancellations, and copyright/content guidelines.',
      publisher: { '@id': ORGANIZATION_ID },
    },
    bodyHtml: `
      <main style="max-width:720px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <h1>Store, Shipping, Return &amp; Content Policies</h1>
        <p>Free prepaid shipping across India (no COD). Processing takes 1–2 business days; estimated delivery 3–6 business days. 48-hour replacement with mandatory unboxing video for damaged, defective, incorrect, or missing items.</p>
      </main>`,
  });
  for (const policyFile of [
    'content-policy.html',
    'shipping-policy.html',
    'return-policy.html',
    'cancellation-policy.html',
    'policies.html',
  ]) {
    writeHtmlFile(policyFile, policyHtml);
  }

  // 5. Checkout page (noindex, nofollow)
  const checkoutHtml = renderHtml(template, {
    title: 'Checkout | WallifyStore',
    description: 'Complete your WallifyStore wall poster order with free prepaid India shipping.',
    canonicalUrl: `${SITE_URL}/checkout`,
    noindex: true,
    bodyHtml: `
      <main style="max-width:720px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <h1>Your Bag</h1>
        <p><a href="/">Back to Store</a></p>
      </main>`,
  });
  writeHtmlFile('checkout.html', checkoutHtml);

  console.log(
    `Prerendered: 1 homepage, ${categories.length} categories, ${canonicalCount} canonical products, ${aliasCount} legacy/alias product pages, 5 policy routes, and 1 noindex checkout route.`
  );
}

prerender();
