import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadTsModule } from './lib/loadTsModule.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');

const { SITE_URL } = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { products } = loadTsModule(path.join(ROOT, 'src/data/products.ts'));
const {
  getCleanPosterName,
  ensureSinglePosterSuffix,
  getCanonicalProductUrl,
  AUTOMOTIVE_SUBCOLLECTIONS,
  getAutomotiveSubcollectionUrl,
  buildAutomotiveProductDisplayName,
  buildAutomotiveConciseAltText,
} = loadTsModule(path.join(ROOT, 'src/utils/seoHelpers.ts'));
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

function stripLastmod(xml) {
  return xml.replace(/<lastmod>[^<]*<\/lastmod>/g, '<lastmod>DATE</lastmod>');
}

function extractFirstLastmod(xml) {
  const m = xml.match(/<lastmod>([^<]+)<\/lastmod>/);
  return m ? m[1] : null;
}

function writeIfChanged(filename, content) {
  const primaryPath = path.join(OUTPUT_DIRS[0], filename);
  if (fs.existsSync(primaryPath)) {
    const existing = fs.readFileSync(primaryPath, 'utf-8');
    if (stripLastmod(existing) === stripLastmod(content)) {
      return extractFirstLastmod(existing) || TODAY;
    }
  }
  for (const dir of OUTPUT_DIRS) {
    fs.writeFileSync(path.join(dir, filename), content, 'utf-8');
  }
  return TODAY;
}

function writeRobotsIfChanged(filename, content) {
  const stripHeaderDate = (txt) => txt.replace(/^# WallifyStore robots\.txt - Generated: .*$/m, '');
  const primaryPath = path.join(OUTPUT_DIRS[0], filename);
  if (fs.existsSync(primaryPath)) {
    const existing = fs.readFileSync(primaryPath, 'utf-8');
    if (stripHeaderDate(existing) === stripHeaderDate(content)) {
      return false;
    }
  }
  for (const dir of OUTPUT_DIRS) {
    fs.writeFileSync(path.join(dir, filename), content, 'utf-8');
  }
  return true;
}

function buildSitemapIndex(entries) {
  const lines = [];
  for (const entry of entries) {
    lines.push('  <sitemap>');
    lines.push(`    <loc>${SITE_URL}/${entry.filename}</loc>`);
    lines.push(`    <lastmod>${entry.lastmod}</lastmod>`);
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
  const isAutomotive = categoryName === 'Automotive';
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
  lines.push('        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">');
  if (isAutomotive) {
    for (const sub of AUTOMOTIVE_SUBCOLLECTIONS) {
      lines.push('  <url>');
      lines.push(`    <loc>${escapeXml(getAutomotiveSubcollectionUrl(sub.id))}</loc>`);
      lines.push(`    <lastmod>${TODAY}</lastmod>`);
      lines.push('    <changefreq>weekly</changefreq>');
      lines.push('    <priority>0.85</priority>');
      lines.push('  </url>');
    }
  }
  for (const p of categoryProducts) {
    const productUrl = getCanonicalProductUrl(p);
    const cleanTitle = getCleanPosterName(p.title);
    const escapedTitle = escapeXml(cleanTitle);
    const imageTitle = isAutomotive
      ? escapeXml(buildAutomotiveProductDisplayName(p))
      : escapeXml(ensureSinglePosterSuffix(cleanTitle, `${categoryName} Wall Poster`));
    const imageCaption = isAutomotive
      ? escapeXml(buildAutomotiveConciseAltText(p))
      : `${escapedTitle} ${escapeXml(categoryName)} wall art print`;
    const imgUrl = p.image
      ? escapeXml(getImageUrl(p.image, { width: 1200, limit: isAutomotive }))
      : '';
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(productUrl)}</loc>`);
    lines.push(`    <lastmod>${TODAY}</lastmod>`);
    lines.push('    <changefreq>weekly</changefreq>');
    lines.push('    <priority>0.7</priority>');
    if (imgUrl) {
      lines.push('    <image:image>');
      lines.push(`      <image:loc>${imgUrl}</image:loc>`);
      lines.push(`      <image:title>${imageTitle}</image:title>`);
      lines.push(`      <image:caption>${imageCaption}</image:caption>`);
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

  const indexEntries = [];
  const coreLastmod = writeIfChanged('sitemap-core.xml', buildCoreSitemap(categoryNames));
  indexEntries.push({ filename: 'sitemap-core.xml', lastmod: coreLastmod });
  console.log(`sitemap-core.xml (homepage + ${categoryNames.length} categories + policy) - lastmod ${coreLastmod}`);

  for (const cat of categoryNames) {
    const filename = `sitemap-${cat.toLowerCase()}.xml`;
    const lastmod = writeIfChanged(filename, buildCategorySitemap(cat, byCategory[cat]));
    indexEntries.push({ filename, lastmod });
    console.log(`${filename} (${byCategory[cat].length} products) - lastmod ${lastmod}`);
  }

  const indexContent = buildSitemapIndex(indexEntries);
  const primaryIndexPath = path.join(OUTPUT_DIRS[0], 'sitemap.xml');
  if (!fs.existsSync(primaryIndexPath) || fs.readFileSync(primaryIndexPath, 'utf-8') !== indexContent) {
    for (const dir of OUTPUT_DIRS) {
      fs.writeFileSync(path.join(dir, 'sitemap.xml'), indexContent, 'utf-8');
    }
  }
  console.log('sitemap.xml (index) - updated');

  writeRobotsIfChanged('robots.txt', buildRobotsTxt());
  console.log('robots.txt - checked');

  const total = products.length + categoryNames.length + 2;
  console.log(`Done! ${total} total canonical URLs across ${categoryNames.length} categories.`);
}

generateAll();
