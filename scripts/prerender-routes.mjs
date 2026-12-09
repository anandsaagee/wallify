import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');

const {
  SITE_URL,
  SIZES,
  FRAME_SIZES,
} = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { products } = loadTsModule(path.join(ROOT, 'src/data/products.ts'));
const { CATEGORY_SEO } = loadTsModule(path.join(ROOT, 'src/data/categorySeo.ts'));
const {
  buildOrganizationSchema,
  buildMerchantReturnPolicySchema,
  buildProductOfferSchema,
  ORGANIZATION_ID,
  WEBSITE_ID,
} = loadTsModule(path.join(ROOT, 'src/data/ecommercePolicy.ts'));
const {
  slugifyText,
  getCleanPosterName,
  ensureSinglePosterSuffix,
  getProductSlug,
  getBareTitleSlug,
  getIdCodeSlug,
  getDisplayTitleSlug,
  getDisplayTitlePlusSeoSlug,
  getCanonicalProductPath,
  getCanonicalProductUrl,
  buildPosterMetaTitle,
  buildPosterMetaDescription,
  generatePosterAltText,
  generatePosterProductDescription,
  AUTOMOTIVE_SUBCOLLECTIONS,
  buildAutomotiveProductDisplayName,
  buildAutomotiveMetaTitle,
  buildAutomotiveMetaKeywords,
  buildAutomotiveConciseAltText,
  buildAutomotiveCaption,
  buildAutomotiveProductLongDescription,
  getAutomotiveSubcollection,
  getAutomotiveSubcollectionPath,
  getAutomotiveSubcollectionUrl,
  matchesAutomotiveSubcollection,
  getRelatedAutomotiveProducts,
} = loadTsModule(path.join(ROOT, 'src/utils/seoHelpers.ts'));
const { getImageUrl } = loadTsModule(path.join(ROOT, 'src/utils/imageUrl.ts'));
const { LEGACY_PRODUCT_ALIASES } = loadTsModule(path.join(ROOT, 'src/data/legacyProductAliases.ts'));

function loadRedirectSources() {
  const vercelPath = path.join(ROOT, 'vercel.json');
  if (!fs.existsSync(vercelPath)) return new Set();
  const cfg = JSON.parse(fs.readFileSync(vercelPath, 'utf-8'));
  return new Set((cfg.redirects || []).map((r) => r.source));
}

function loadExtraCodeAliases() {
  const filePath = path.join(ROOT, 'scripts/legacy-code-aliases.json');
  if (!fs.existsSync(filePath)) return {};
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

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
  if (meta.stripOgImageDimensions) {
    html = html.replace(/\s*<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/gi, '');
    html = html.replace(/\s*<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/gi, '');
  }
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
  const isAutomotive = catName === 'Automotive';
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
          name: isAutomotive
            ? buildAutomotiveProductDisplayName(item)
            : item.seoTitle || ensureSinglePosterSuffix(getCleanPosterName(item.title), `${catName} Wall Poster`),
        })),
      },
    ],
  };
}

function buildAutomotiveCategoryBodyHtml(catSeo, catProducts) {
  const grouped = new Map();
  for (const sub of AUTOMOTIVE_SUBCOLLECTIONS) {
    grouped.set(sub.id, []);
  }
  grouped.set('other', []);

  for (const item of catProducts) {
    const sub = getAutomotiveSubcollection(item);
    grouped.get(sub ? sub.id : 'other').push(item);
  }

  const subcollectionNav = AUTOMOTIVE_SUBCOLLECTIONS.map(
    (sub) =>
      `<li><a href="${escapeHtml(getAutomotiveSubcollectionPath(sub.id))}">${escapeHtml(sub.label)}</a></li>`
  ).join('');

  const sectionsHtml = [
    ...AUTOMOTIVE_SUBCOLLECTIONS.map((sub) => ({
      id: sub.id,
      path: getAutomotiveSubcollectionPath(sub.id),
      title: sub.label,
      desc: sub.description,
      items: grouped.get(sub.id) || [],
    })),
    {
      id: 'other',
      path: null,
      title: 'More Automotive & Classic Car Posters',
      desc: 'Additional European, classic, luxury, and motorsport poster prints.',
      items: grouped.get('other') || [],
    },
  ]
    .filter((sec) => sec.items.length > 0)
    .map((sec) => {
      const heading = sec.path
        ? `<a href="${escapeHtml(sec.path)}">${escapeHtml(sec.title)}</a>`
        : escapeHtml(sec.title);
      const links = sec.items
        .map(
          (item) =>
            `<li><a href="${escapeHtml(getCanonicalProductPath(item))}">${escapeHtml(buildAutomotiveProductDisplayName(item))}</a></li>`
        )
        .join('');
      return `
        <section id="${escapeHtml(sec.id)}" style="margin-top:24px">
          <h2>${heading} (${sec.items.length})</h2>
          <p>${escapeHtml(sec.desc)}</p>
          <ul>${links}</ul>
        </section>`;
    })
    .join('');

  return `
      <main style="max-width:960px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / Automotive Posters</nav>
        <h1>${escapeHtml(catSeo.h1)}</h1>
        <p>${escapeHtml(catSeo.snippet)}</p>
        <p>Available sizes: A6 (₹29), A5 (₹49), A4 (₹79), A3 (₹149). Optional matte black acrylic framing for A5 (+₹${FRAME_SIZES.A5.price}) and A4 (+₹${FRAME_SIZES.A4.price}). Free prepaid shipping across India.</p>
        <nav aria-label="Automotive Subcollections"><h2>Browse by Car Brand &amp; Series</h2><ul>${subcollectionNav}</ul></nav>
        ${sectionsHtml}
      </main>`;
}

function buildAutomotiveSubcollectionJsonLd(sub, subProducts, canonicalUrl) {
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
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Automotive Posters',
            item: `${SITE_URL}/category/automotive`,
          },
          { '@type': 'ListItem', position: 3, name: sub.label, item: canonicalUrl },
        ],
      },
      {
        '@type': 'ItemList',
        name: sub.label,
        itemListElement: subProducts.slice(0, 12).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: getCanonicalProductUrl(item),
          name: buildAutomotiveProductDisplayName(item),
        })),
      },
    ],
  };
}

function buildAutomotiveSubcollectionBodyHtml(sub, subProducts) {
  const siblingLinks = AUTOMOTIVE_SUBCOLLECTIONS.filter((s) => s.id !== sub.id)
    .map(
      (s) =>
        `<li><a href="${escapeHtml(getAutomotiveSubcollectionPath(s.id))}">${escapeHtml(s.label)}</a></li>`
    )
    .join('');

  const productLinks = subProducts
    .map(
      (item) =>
        `<li><a href="${escapeHtml(getCanonicalProductPath(item))}">${escapeHtml(buildAutomotiveProductDisplayName(item))}</a></li>`
    )
    .join('');

  return `
      <main style="max-width:960px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/category/automotive">Automotive Posters</a> / ${escapeHtml(sub.label)}</nav>
        <h1>${escapeHtml(sub.h1)}</h1>
        <p>${escapeHtml(sub.description)}</p>
        <p>Available in A6 (₹29), A5 (₹49), A4 (₹79), and A3 (₹149) on 300 GSM archival matte paper, with optional matte black acrylic framing on A5 and A4 and free prepaid shipping across India.</p>
        <section style="margin-top:20px">
          <h2>${escapeHtml(sub.label)} Posters (${subProducts.length})</h2>
          <ul>${productLinks}</ul>
        </section>
        <nav aria-label="More Automotive collections" style="margin-top:24px">
          <h2>Explore More Automotive Collections</h2>
          <ul><li><a href="/category/automotive">All Automotive Posters</a></li>${siblingLinks}</ul>
        </nav>
      </main>`;
}

function buildProductMeta(product) {
  const defaultSize = SIZES[1]; // A5 default matching ProductPreview.tsx
  const isAutomotive = product.category === 'Automotive';
  const catSlug = product.category.toLowerCase();
  const canonicalUrl = getCanonicalProductUrl(product);

  if (isAutomotive) {
    const displayName = buildAutomotiveProductDisplayName(product);
    const seoTitle = buildAutomotiveMetaTitle(product, defaultSize.label);
    const seoDesc = product.metaDescription || buildPosterMetaDescription(product.title, product.category);
    const seoKeywords = buildAutomotiveMetaKeywords(product);
    const seoImage = getImageUrl(product.image, { width: 1200, limit: true });
    const altText = buildAutomotiveConciseAltText(product);
    const captionText = buildAutomotiveCaption(product, defaultSize.label);
    const longDesc = buildAutomotiveProductLongDescription(product, defaultSize.label);
    const related = getRelatedAutomotiveProducts(products, product, 6);

    const offer = buildProductOfferSchema({
      price: defaultSize.price,
      url: canonicalUrl,
      priceValidUntil: '2027-12-31',
    });
    if (defaultSize.strikePrice) {
      offer.priceSpecification = {
        '@type': 'UnitPriceSpecification',
        priceType: 'https://schema.org/StrikethroughPrice',
        price: defaultSize.strikePrice,
        priceCurrency: 'INR',
      };
    }

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Product',
          name: displayName,
          image: [seoImage],
          description: seoDesc,
          sku: product.id,
          material: '300 GSM Archival Matte Art Paper',
          brand: { '@type': 'Brand', name: 'WallifyStore' },
          offers: offer,
        },
        buildMerchantReturnPolicySchema(),
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Automotive Posters',
              item: `${SITE_URL}/category/automotive`,
            },
            { '@type': 'ListItem', position: 3, name: displayName, item: canonicalUrl },
          ],
        },
      ],
    };

    const sizesListHtml = SIZES.map((s) => {
      const frameNote = FRAME_SIZES[s.id] ? ` (Framed: ₹${s.price + FRAME_SIZES[s.id].price})` : '';
      return `<li>${escapeHtml(s.label)} (${escapeHtml(s.dim)}): ₹${s.price}${escapeHtml(frameNote)}</li>`;
    }).join('');

    const relatedHtml = related.length
      ? `<section style="margin-top:24px"><h2>Related Automotive Posters</h2><ul>${related
          .map(
            (rel) =>
              `<li><a href="${escapeHtml(getCanonicalProductPath(rel))}">${escapeHtml(buildAutomotiveProductDisplayName(rel))}</a></li>`
          )
          .join('')}</ul></section>`
      : '';

    const primarySub = getAutomotiveSubcollection(product);
    const subLinkHtml = primarySub
      ? ` · <a href="${escapeHtml(getAutomotiveSubcollectionPath(primarySub.id))}">Browse ${escapeHtml(primarySub.label)}</a>`
      : '';

    const bodyHtml = `
      <main style="max-width:720px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/category/automotive">Automotive Posters</a>${primarySub ? ` / <a href="${escapeHtml(getAutomotiveSubcollectionPath(primarySub.id))}">${escapeHtml(primarySub.label)}</a>` : ''}</nav>
        <h1>${escapeHtml(displayName)}</h1>
        <figure>
          <img src="${escapeHtml(seoImage)}" alt="${escapeHtml(altText)}" style="max-width:320px;height:auto" />
          <figcaption>${escapeHtml(captionText)}</figcaption>
        </figure>
        <p>From ₹${SIZES[0].price} · ${escapeHtml(defaultSize.label)} ₹${defaultSize.price} (MRP ₹${defaultSize.strikePrice}) · Free prepaid India shipping</p>
        <p>${escapeHtml(longDesc)}</p>
        <h2>Available Poster Sizes &amp; Framing</h2>
        <ul>${sizesListHtml}</ul>
        <p><a href="/category/automotive">Explore more Automotive Wall Art</a>${subLinkHtml}</p>
        ${relatedHtml}
      </main>`;

    return {
      title: seoTitle,
      description: seoDesc,
      keywords: seoKeywords,
      canonicalUrl,
      image: seoImage,
      stripOgImageDimensions: true,
      type: 'product',
      jsonLd,
      bodyHtml,
    };
  }

  const cleanTitle = getCleanPosterName(product.title);
  const schemaName = ensureSinglePosterSuffix(cleanTitle, `${product.category} Wall Poster`);
  const seoTitle =
    product.seoTitle || buildPosterMetaTitle(product.title, product.category, defaultSize.label);
  const seoDesc =
    product.metaDescription || buildPosterMetaDescription(product.title, product.category);
  const seoImage = getImageUrl(product.image, { width: 1200 });
  const altText = product.seoAltText || generatePosterAltText(product.title, product.category);
  const longDesc = product.metaDescription
    ? `${product.metaDescription} Available in ${defaultSize.label} size.`
    : generatePosterProductDescription(product.title, product.category);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: schemaName,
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
          { '@type': 'ListItem', position: 3, name: schemaName, item: canonicalUrl },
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
      bodyHtml:
        catName === 'Automotive'
          ? buildAutomotiveCategoryBodyHtml(catSeo, catProducts)
          : `
      <main style="max-width:900px;margin:0 auto;padding:32px 16px;font-family:sans-serif">
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / ${escapeHtml(catName)} Posters</nav>
        <h1>${escapeHtml(catSeo.h1)}</h1>
        <p>${escapeHtml(catSeo.snippet)}</p>
        <ul>${linksHtml}</ul>
      </main>`,
    });
    writeHtmlFile(path.join('category', `${catSlug}.html`), catHtml);
  }

  // 2b. Static Automotive sub-collection pages (dist/category/automotive/<sub>.html)
  const autoProducts = products.filter((p) => p.category === 'Automotive');
  for (const sub of AUTOMOTIVE_SUBCOLLECTIONS) {
    const subProducts = autoProducts.filter((p) => matchesAutomotiveSubcollection(sub, p));
    const canonicalUrl = getAutomotiveSubcollectionUrl(sub.id);
    const subHtml = renderHtml(template, {
      title: sub.metaTitle,
      description: sub.metaDescription,
      keywords: sub.metaKeywords,
      canonicalUrl,
      type: 'website',
      jsonLd: buildAutomotiveSubcollectionJsonLd(sub, subProducts, canonicalUrl),
      bodyHtml: buildAutomotiveSubcollectionBodyHtml(sub, subProducts),
    });
    writeHtmlFile(path.join('category', 'automotive', `${sub.id}.html`), subHtml);
  }

  // 3. Canonical product pages (dist/posters/<cat>/<canonicalSlug>.html) + alias pages
  const writtenProductPaths = new Set();
  let canonicalCount = 0;
  let aliasCount = 0;

  const redirectSources = loadRedirectSources();
  const renderedHtmlById = new Map();

  for (const product of products) {
    const meta = buildProductMeta(product);
    const html = renderHtml(template, meta);
    const canonicalPath = getCanonicalProductPath(product);
    const relCanonical = canonicalPath.slice(1) + '.html';
    writeHtmlFile(relCanonical, html);
    writtenProductPaths.add(canonicalPath);
    renderedHtmlById.set(product.id, html);
    canonicalCount++;
  }

  for (const product of products) {
    const catSlug = product.category.toLowerCase();
    const codeSlug = getIdCodeSlug(product);
    const aliasSlugs = new Set([
      getBareTitleSlug(product),
      slugifyText(getCleanPosterName(product.title)),
      codeSlug,
      ...(catSlug === 'anime' || catSlug === 'automotive'
        ? [getDisplayTitleSlug(product), getDisplayTitlePlusSeoSlug(product)]
        : []),
      ...(codeSlug
        ? [
            `${codeSlug}-minimalist-${catSlug}-poster-premium-matte-finish`,
            `${codeSlug}-poster-premium-matte-finish`,
          ]
        : []),
    ]);

    const html = renderedHtmlById.get(product.id);
    for (const aliasSlug of aliasSlugs) {
      if (!aliasSlug) continue;
      const aliasPath = `/posters/${catSlug}/${aliasSlug}`;
      if (writtenProductPaths.has(aliasPath) || redirectSources.has(aliasPath)) continue;
      writeHtmlFile(aliasPath.slice(1) + '.html', html);
      writtenProductPaths.add(aliasPath);
      aliasCount++;
    }
  }

  const historicalMaps = [LEGACY_PRODUCT_ALIASES, loadExtraCodeAliases()];
  for (const aliasMap of historicalMaps) {
    for (const [key, productId] of Object.entries(aliasMap)) {
      const aliasPath = `/posters/${key}`;
      if (writtenProductPaths.has(aliasPath) || redirectSources.has(aliasPath)) continue;
      const html = renderedHtmlById.get(productId);
      if (!html) continue;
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
    `Prerendered: 1 homepage, ${categories.length} categories, ${AUTOMOTIVE_SUBCOLLECTIONS.length} Automotive sub-collections, ${canonicalCount} canonical products, ${aliasCount} legacy/alias product pages, 5 policy routes, and 1 noindex checkout route.`
  );
}

prerender();
