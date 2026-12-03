import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const { SITE_URL } = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { products } = loadTsModule(path.join(ROOT, 'src/data/products.ts'));
const { getCleanPosterName, getCanonicalProductUrl } = loadTsModule(
  path.join(ROOT, 'src/utils/seoHelpers.ts')
);
const { getImageUrl } = loadTsModule(path.join(ROOT, 'src/utils/imageUrl.ts'));

const OUTPUT_DIRS = [
  path.join(ROOT, 'public'),
  path.join(ROOT, 'public-deploy'),
];

const TODAY = new Date().toISOString().split('T')[0];

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function writeToAll(filename, content) {
  for (const dir of OUTPUT_DIRS) {
    fs.writeFileSync(path.join(dir, filename), content, 'utf-8');
  }
}

function buildSitemapIndex(categoryNames) {
  const lines = [];
  lines.push('  <sitemap>');
  lines.push(`    <loc>${SITE_URL}/sitemap-core.xml</loc>`);
  lines.push(`    <lastmod>${TODAY}</lastmod>`);
  lines.push('  </sitemap>');
  for (const cat of categoryNames) {
    lines.push('  <sitemap>');
    lines.push(`    <loc>${SITE_URL}/sitemap-${cat.toLowerCase()}.xml</loc>`);
    lines.push(`    <lastmod>${TODAY}</lastmod>`);
    lines.push('  </sitemap>');
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...lines,
    '</sitemapindex>',
    '',
  ].join('\n');
}

function buildCoreSitemap(categoryNames) {
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  lines.push('  <!-- Homepage -->');
  lines.push('  <url>');
  lines.push(`    <loc>${SITE_URL}/</loc>`);
  lines.push(`    <lastmod>${TODAY}</lastmod>`);
  lines.push('    <changefreq>daily</changefreq>');
  lines.push('    <priority>1.0</priority>');
  lines.push('  </url>');
  lines.push('  <!-- Category landing pages -->');
  for (const cat of categoryNames) {
    lines.push('  <url>');
    lines.push(`    <loc>${SITE_URL}/category/${cat.toLowerCase()}</loc>`);
    lines.push(`    <lastmod>${TODAY}</lastmod>`);
    lines.push('    <changefreq>daily</changefreq>');
    lines.push('    <priority>0.9</priority>');
    lines.push('  </url>');
  }
  lines.push('  <!-- Policy page -->');
  lines.push('  <url>');
  lines.push(`    <loc>${SITE_URL}/content-policy</loc>`);
  lines.push(`    <lastmod>${TODAY}</lastmod>`);
  lines.push('    <changefreq>monthly</changefreq>');
  lines.push('    <priority>0.4</priority>');
  lines.push('  </url>');
  lines.push('</urlset>');
  lines.push('');
  return lines.join('\n');
}

function buildCategorySitemap(categoryName, categoryProducts) {
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
  lines.push('        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">');
  for (const p of categoryProducts) {
    const productUrl = getCanonicalProductUrl(p);
    const cleanTitle = getCleanPosterName(p.title);
    const escapedTitle = escapeXml(cleanTitle);
    const imageTitle = /poster$/i.test(cleanTitle) ? escapedTitle : `${escapedTitle} Poster`;
    const imgUrl = p.image ? escapeXml(getImageUrl(p.image, { width: 1200 })) : '';
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(productUrl)}</loc>`);
    lines.push(`    <lastmod>${TODAY}</lastmod>`);
    lines.push('    <changefreq>weekly</changefreq>');
    lines.push('    <priority>0.7</priority>');
    if (imgUrl) {
      lines.push('    <image:image>');
      lines.push(`      <image:loc>${imgUrl}</image:loc>`);
      lines.push(`      <image:title>${imageTitle}</image:title>`);
      lines.push(`      <image:caption>${escapedTitle} ${escapeXml(categoryName)} wall art print</image:caption>`);
      lines.push('    </image:image>');
    }
    lines.push('  </url>');
  }
  lines.push('</urlset>');
  lines.push('');
  return lines.join('\n');
}

function buildRobotsTxt() {
  const lines = [];
  lines.push(`# WallifyStore robots.txt - Generated: ${TODAY}`);
  lines.push('');
  lines.push('User-agent: *');
  lines.push('Allow: /');
  lines.push('Disallow: /api/');
  lines.push('Disallow: /checkout');
  lines.push('');
  lines.push('User-agent: Googlebot');
  lines.push('Allow: /');
  lines.push('Allow: /category/');
  lines.push('Allow: /posters/');
  lines.push('Disallow: /api/');
  lines.push('Disallow: /checkout');
  lines.push('');
  lines.push('User-agent: Googlebot-Image');
  lines.push('Allow: /wallify-logo.jpg');
  lines.push('');
  lines.push(`Sitemap: ${SITE_URL}/sitemap.xml`);
  lines.push('');
  return lines.join('\n');
}

function generateAll() {
  console.log('Generating canonical sitemaps...');
  if (!Array.isArray(products) || products.length === 0) {
    console.error('No products found in src/data/products.ts');
    process.exit(1);
  }

  const byCategory = {};
  for (const p of products) {
    if (!byCategory[p.category]) byCategory[p.category] = [];
    byCategory[p.category].push(p);
  }
  const categoryNames = Object.keys(byCategory).sort();

  writeToAll('sitemap.xml', buildSitemapIndex(categoryNames));
  console.log('sitemap.xml (index) - written');

  writeToAll('sitemap-core.xml', buildCoreSitemap(categoryNames));
  console.log(`sitemap-core.xml (homepage + ${categoryNames.length} categories + policy) - written`);

  for (const cat of categoryNames) {
    const filename = `sitemap-${cat.toLowerCase()}.xml`;
    writeToAll(filename, buildCategorySitemap(cat, byCategory[cat]));
    console.log(`${filename} (${byCategory[cat].length} products) - written`);
  }

  writeToAll('robots.txt', buildRobotsTxt());
  console.log('robots.txt - written');

  const total = products.length + categoryNames.length + 2;
  console.log(`Done! ${total} total canonical URLs across ${categoryNames.length} categories.`);
}

generateAll();
