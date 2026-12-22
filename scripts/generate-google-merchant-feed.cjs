#!/usr/bin/env node
/**
 * Google Merchant Center Product Feed & Audit Workbook Generator for WallifyStore
 *
 * Reads the live TypeScript catalog, pricing config, URL slug/canonical helpers,
 * and Cloudinary image URL builder directly from src/ via scripts/lib/loadTsModule.cjs.
 *
 * Outputs into ./merchant-feed/:
 *   - wallify-google-merchant-feed.xlsx  (4 worksheets: MERCHANT FEED, PRODUCT MASTER, IMAGE AUDIT, FEED AUDIT)
 *   - wallify-google-merchant-feed.csv   (UTF-8 RFC-4180 CSV, 1 row per size variation)
 *   - google-merchant.xml                (RSS 2.0 with g: namespace, 1 item per size variation)
 *   - merchant-feed-report.json          (machine-readable validation & summary report)
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const ExcelJS = require('exceljs');
const { loadTsModule } = require('./lib/loadTsModule.cjs');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'merchant-feed');
const DIST_DIR = path.join(ROOT, 'dist');

const SKIP_NETWORK = process.argv.includes('--skip-network');
const IMAGE_CONCURRENCY = 24;
const URL_CONCURRENCY = 24;
const HTTP_TIMEOUT_MS = 15000;
const MAX_IMAGE_PROBE_BYTES = 131072; // 128 KB is plenty to parse JPEG/WebP/PNG headers

// Load authoritative runtime modules from src/
const { SITE_URL, SIZES } = loadTsModule(path.join(ROOT, 'src/data/config.ts'));
const { products } = loadTsModule(path.join(ROOT, 'src/data/products.ts'));
const { ecommercePolicy } = loadTsModule(path.join(ROOT, 'src/data/ecommercePolicy.ts'));
const {
  getCanonicalProductUrl,
  getCanonicalProductPath,
  getIdCodeSlug,
  resolveProductFromPath,
} = loadTsModule(path.join(ROOT, 'src/utils/seoHelpers.ts'));
const { getImageUrl } = loadTsModule(path.join(ROOT, 'src/utils/imageUrl.ts'));
const { SALE, isSaleActive, getSaleDiscount } = loadTsModule(path.join(ROOT, 'src/utils/sale.ts'));

const GOOGLE_PRODUCT_CATEGORY =
  'Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork';

const FEED_HEADERS = [
  'id',
  'item_group_id',
  'title',
  'description',
  'link',
  'image_link',
  'additional_image_link',
  'availability',
  'price',
  'condition',
  'brand',
  'google_product_category',
  'product_type',
  'size',
  'color',
  'material',
  'identifier_exists',
  'mpn',
  'shipping',
];

function runPool(items, concurrency, worker) {
  let index = 0;
  const results = new Array(items.length);
  const workerCount = Math.min(concurrency, Math.max(1, items.length));

  async function next() {
    while (true) {
      const current = index++;
      if (current >= items.length) return;
      results[current] = await worker(items[current], current);
    }
  }

  return Promise.all(Array.from({ length: workerCount }, () => next())).then(() => results);
}

/**
 * Parse pixel width, height, and format from PNG, WebP (VP8/VP8L/VP8X), or JPEG SOF headers.
 */
function parseImageDimensions(buf) {
  if (!buf || buf.length < 16) return null;

  // PNG: 8-byte signature + IHDR chunk (width @ 16, height @ 20)
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return {
      format: 'PNG',
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }

  // WebP: RIFF....WEBP
  if (
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X' && buf.length >= 30) {
      const width = 1 + buf.readUIntLE(24, 3);
      const height = 1 + buf.readUIntLE(27, 3);
      return { format: 'WEBP', width, height };
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      if (buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        const width = buf.readUInt16LE(26) & 0x3fff;
        const height = buf.readUInt16LE(28) & 0x3fff;
        return { format: 'WEBP', width, height };
      }
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      if (buf[20] === 0x2f) {
        const b1 = buf[21];
        const b2 = buf[22];
        const b3 = buf[23];
        const b4 = buf[24];
        const width = 1 + (((b2 & 0x3f) << 8) | b1);
        const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        return { format: 'WEBP', width, height };
      }
    }
  }

  // JPEG: SOI (FF D8) followed by markers until SOF0..SOF15 (excluding DHT C4, JPG C8, DAC CC)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      while (offset < buf.length && buf[offset] === 0xff) offset++;
      if (offset >= buf.length) break;

      const marker = buf[offset];
      offset++;

      // Standalone markers without length
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        continue;
      }
      if (marker === 0xda) break; // SOS: image scan data reached

      if (offset + 2 > buf.length) break;
      const segLen = buf.readUInt16BE(offset);
      if (segLen < 2) break;

      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;

      if (isSof) {
        if (offset + 7 <= buf.length) {
          const height = buf.readUInt16BE(offset + 3);
          const width = buf.readUInt16BE(offset + 5);
          return { format: 'JPEG', width, height };
        }
        return null;
      }

      offset += segLen;
    }
  }

  return null;
}

function formatFromContentType(contentType) {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('jpeg') || ct.includes('jpg')) return 'JPEG';
  if (ct.includes('webp')) return 'WEBP';
  if (ct.includes('png')) return 'PNG';
  if (ct.includes('avif')) return 'AVIF';
  if (ct.includes('gif')) return 'GIF';
  return ct || 'UNKNOWN';
}

function requestWithAgent(targetUrl, method, agent, onResponse) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request(
      parsed,
      {
        method,
        agent,
        timeout: HTTP_TIMEOUT_MS,
        headers: {
          'User-Agent': 'WallifyMerchantFeedValidator/1.0',
          Accept: 'image/jpeg,image/png,image/webp,*/*;q=0.8',
        },
      },
      (res) => onResponse(res, req, resolve, reject)
    );
    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

async function probeImageOnce(imageUrl, agent, redirectsLeft = 3) {
  return requestWithAgent(imageUrl, 'GET', agent, (res, req, resolve) => {
    const status = res.statusCode || 0;
    if ([301, 302, 307, 308].includes(status) && res.headers.location && redirectsLeft > 0) {
      res.resume();
      const nextUrl = new URL(res.headers.location, imageUrl).toString();
      resolve(probeImageOnce(nextUrl, agent, redirectsLeft - 1));
      return;
    }

    const contentType = String(res.headers['content-type'] || '');
    if (status !== 200 || !contentType.toLowerCase().startsWith('image/')) {
      res.resume();
      resolve({
        httpStatus: status,
        contentType,
        format: formatFromContentType(contentType),
        width: null,
        height: null,
        accessible: false,
        error: status !== 200 ? `HTTP ${status}` : `Invalid content-type: ${contentType}`,
      });
      return;
    }

    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (dims) => {
      if (settled) return;
      settled = true;
      req.destroy();
      const format = dims?.format || formatFromContentType(contentType);
      resolve({
        httpStatus: status,
        contentType,
        format,
        width: dims?.width ?? null,
        height: dims?.height ?? null,
        accessible: true,
        error: null,
      });
    };

    res.on('data', (chunk) => {
      if (settled) return;
      chunks.push(chunk);
      totalBytes += chunk.length;
      const combined = Buffer.concat(chunks);
      const dims = parseImageDimensions(combined);
      if (dims && dims.width > 0 && dims.height > 0) {
        finish(dims);
        return;
      }
      if (totalBytes >= MAX_IMAGE_PROBE_BYTES) {
        finish(null);
      }
    });

    res.on('end', () => {
      if (settled) return;
      const dims = parseImageDimensions(Buffer.concat(chunks));
      finish(dims);
    });

    res.on('error', (err) => {
      if (settled) return;
      settled = true;
      resolve({
        httpStatus: status,
        contentType,
        format: formatFromContentType(contentType),
        width: null,
        height: null,
        accessible: false,
        error: err.message,
      });
    });
  });
}

async function probeImageWithRetry(imageUrl, agent) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await probeImageOnce(imageUrl, agent);
      if (res.accessible || res.httpStatus === 404) return res;
      lastErr = res.error;
    } catch (err) {
      lastErr = err.message;
    }
  }
  return {
    httpStatus: 0,
    contentType: '',
    format: 'UNKNOWN',
    width: null,
    height: null,
    accessible: false,
    error: lastErr || 'Network error',
  };
}

async function probeUrlStatusOnce(url, agent, method = 'HEAD', redirectsLeft = 3) {
  return requestWithAgent(url, method, agent, (res, _req, resolve) => {
    const status = res.statusCode || 0;
    res.resume();
    if ([301, 302, 307, 308].includes(status) && res.headers.location && redirectsLeft > 0) {
      const nextUrl = new URL(res.headers.location, url).toString();
      resolve(probeUrlStatusOnce(nextUrl, agent, method, redirectsLeft - 1));
      return;
    }
    resolve({ httpStatus: status, finalUrl: url });
  });
}

async function probeUrlStatusWithRetry(url, agent) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const headRes = await probeUrlStatusOnce(url, agent, 'HEAD');
      if (headRes.httpStatus === 405) {
        return await probeUrlStatusOnce(url, agent, 'GET');
      }
      if (headRes.httpStatus >= 200 && headRes.httpStatus < 400) return headRes;
      if (headRes.httpStatus === 404) return headRes;
      lastErr = `HTTP ${headRes.httpStatus}`;
    } catch (err) {
      lastErr = err.message;
    }
  }
  return { httpStatus: 0, error: lastErr || 'Network error' };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatGmcPrice(num) {
  return `${Number(num).toFixed(2)} INR`;
}

function buildVariationDescription(product, size) {
  const baseDesc = String(product.description || '').trim();
  const suffix = `Size: ${size.label} (${size.dim}). Printed on 300 GSM archival matte paper in India.`;
  if (!baseDesc) {
    return `${product.title} (${product.category} wall poster). ${suffix}`;
  }
  const normalized = /[.!?]$/.test(baseDesc) ? baseDesc : `${baseDesc}.`;
  return `${normalized} ${suffix}`;
}

function checkLocalDistCanonical(canonicalUrl) {
  if (!fs.existsSync(DIST_DIR)) return { checked: false, ok: true, reason: 'dist/ not built yet' };
  const pathname = new URL(canonicalUrl).pathname;
  const htmlPath = path.join(DIST_DIR, pathname.slice(1) + '.html');
  if (!fs.existsSync(htmlPath)) {
    return { checked: true, ok: false, reason: `Missing prerendered HTML: ${pathname}.html` };
  }
  const html = fs.readFileSync(htmlPath, 'utf-8');
  const canon = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i)?.[1];
  if (canon !== canonicalUrl) {
    return { checked: true, ok: false, reason: `Canonical mismatch in dist/: ${canon} != ${canonicalUrl}` };
  }
  return { checked: true, ok: true, reason: 'OK' };
}

function validateCsvFile(csvPath, expectedRowCount) {
  const raw = fs.readFileSync(csvPath, 'utf-8');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  const header = rows[0] || [];
  const dataRows = rows.slice(1);
  const badWidths = dataRows.filter((r) => r.length !== FEED_HEADERS.length).length;
  const ids = new Set(dataRows.map((r) => r[0]));

  return {
    headerMatch: JSON.stringify(header) === JSON.stringify(FEED_HEADERS),
    rowCount: dataRows.length,
    expectedRowCount,
    badColumnWidths: badWidths,
    uniqueIdCount: ids.size,
    valid:
      !inQuotes &&
      JSON.stringify(header) === JSON.stringify(FEED_HEADERS) &&
      dataRows.length === expectedRowCount &&
      badWidths === 0 &&
      ids.size === expectedRowCount,
  };
}

function validateXmlFile(xmlPath, expectedIds) {
  const xml = fs.readFileSync(xmlPath, 'utf-8');
  const itemMatches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  const ids = [];
  let unescapedAmp = false;

  // Detect raw '&' not followed by valid XML entity
  if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(xml)) {
    unescapedAmp = true;
  }

  for (const m of itemMatches) {
    const idMatch = m[1].match(/<g:id>([^<]+)<\/g:id>/);
    if (idMatch) ids.push(idMatch[1]);
  }

  const uniqueIds = new Set(ids);
  return {
    hasRssRoot: xml.includes('<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">') && xml.trim().endsWith('</rss>'),
    itemCount: itemMatches.length,
    expectedCount: expectedIds.length,
    uniqueIdCount: uniqueIds.size,
    unescapedAmpersands: unescapedAmp,
    valid:
      !unescapedAmp &&
      itemMatches.length === expectedIds.length &&
      uniqueIds.size === expectedIds.length,
  };
}

function styleWorksheet(ws, colWidths) {
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: ws.columnCount },
  };

  const headerRow = ws.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF111111' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFACB15' }, // Wallify brand yellow
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
    };
  });

  colWidths.forEach((width, idx) => {
    ws.getColumn(idx + 1).width = width;
  });
}

async function writeWorkbook(xlsxPath, { feedRows, masterRows, imageAuditRows, feedAuditRows }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WallifyStore Merchant Feed Generator';
  wb.created = new Date();

  // Sheet 1: MERCHANT FEED
  const wsFeed = wb.addWorksheet('MERCHANT FEED');
  wsFeed.addRow(FEED_HEADERS);
  for (const r of feedRows) {
    wsFeed.addRow(FEED_HEADERS.map((h) => r[h]));
  }
  styleWorksheet(wsFeed, [
    22, 18, 62, 65, 58, 58, 22, 14, 14, 12, 12, 54, 28, 10, 10, 22, 16, 12, 16,
  ]);

  // Sheet 2: PRODUCT MASTER
  const wsMaster = wb.addWorksheet('PRODUCT MASTER');
  const masterHeaders = [
    'Original Product ID',
    'Original Title',
    'Category',
    'Original Product URL',
    'Main Image URL',
    'Available Sizes',
    'Number of Variations',
    'Price Verification Status',
  ];
  wsMaster.addRow(masterHeaders);
  for (const r of masterRows) {
    wsMaster.addRow([
      r.originalId,
      r.originalTitle,
      r.category,
      r.originalUrl,
      r.mainImageUrl,
      r.availableSizes,
      r.variationCount,
      r.priceVerificationStatus,
    ]);
  }
  styleWorksheet(wsMaster, [18, 58, 16, 60, 60, 22, 20, 48]);

  // Sheet 3: IMAGE AUDIT
  const wsImage = wb.addWorksheet('IMAGE AUDIT');
  const imageHeaders = [
    'Product ID',
    'Image URL',
    'HTTP Status',
    'Image Format',
    'Image Width',
    'Image Height',
    'Image Accessibility',
    'Validation Result',
  ];
  wsImage.addRow(imageHeaders);
  for (const r of imageAuditRows) {
    const row = wsImage.addRow([
      r.productId,
      r.imageUrl,
      r.httpStatus,
      r.imageFormat,
      r.width ?? '',
      r.height ?? '',
      r.accessibility,
      r.validationResult,
    ]);
    const statusCell = row.getCell(8);
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb:
          r.validationResult === 'PASS'
            ? 'FFD1FAE5'
            : r.validationResult === 'WARNING'
            ? 'FFFEF3C7'
            : 'FFFEE2E2',
      },
    };
  }
  styleWorksheet(wsImage, [16, 65, 14, 14, 14, 14, 20, 22]);

  // Sheet 4: FEED AUDIT
  const wsAudit = wb.addWorksheet('FEED AUDIT');
  const auditHeaders = [
    'Merchant Product ID',
    'Parent Product ID',
    'Size',
    'Price',
    'Product URL',
    'Image URL',
    'Missing Attributes',
    'Validation Errors',
    'Feed Status',
  ];
  wsAudit.addRow(auditHeaders);
  for (const r of feedAuditRows) {
    const row = wsAudit.addRow([
      r.merchantProductId,
      r.parentProductId,
      r.size,
      r.price,
      r.productUrl,
      r.imageUrl,
      r.missingAttributes,
      r.validationErrors,
      r.feedStatus,
    ]);
    const statusCell = row.getCell(9);
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb:
          r.feedStatus === 'READY'
            ? 'FFD1FAE5'
            : r.feedStatus === 'WARNING'
            ? 'FFFEF3C7'
            : 'FFFEE2E2',
      },
    };
  }
  styleWorksheet(wsAudit, [22, 18, 10, 14, 60, 60, 28, 36, 14]);

  await wb.xlsx.writeFile(xlsxPath);
}

function writeCsv(csvPath, feedRows) {
  const lines = [FEED_HEADERS.map(escapeCsvCell).join(',')];
  for (const row of feedRows) {
    lines.push(FEED_HEADERS.map((h) => escapeCsvCell(row[h])).join(','));
  }
  fs.writeFileSync(csvPath, lines.join('\n') + '\n', 'utf-8');
}

function writeXml(xmlPath, feedRows) {
  const parts = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">',
    '  <channel>',
    '    <title>WallifyStore Google Merchant Center Feed</title>',
    `    <link>${escapeXml(SITE_URL + '/')}</link>`,
    '    <description>WallifyStore 300 GSM archival matte wall posters across A6, A5, A4, and A3 sizes.</description>',
  ];

  for (const r of feedRows) {
    parts.push('    <item>');
    parts.push(`      <g:id>${escapeXml(r.id)}</g:id>`);
    parts.push(`      <g:item_group_id>${escapeXml(r.item_group_id)}</g:item_group_id>`);
    parts.push(`      <g:title>${escapeXml(r.title)}</g:title>`);
    parts.push(`      <g:description>${escapeXml(r.description)}</g:description>`);
    parts.push(`      <g:link>${escapeXml(r.link)}</g:link>`);
    parts.push(`      <g:image_link>${escapeXml(r.image_link)}</g:image_link>`);
    if (r.additional_image_link) {
      parts.push(`      <g:additional_image_link>${escapeXml(r.additional_image_link)}</g:additional_image_link>`);
    }
    parts.push(`      <g:availability>${escapeXml(r.availability)}</g:availability>`);
    parts.push(`      <g:price>${escapeXml(r.price)}</g:price>`);
    parts.push(`      <g:condition>${escapeXml(r.condition)}</g:condition>`);
    parts.push(`      <g:brand>${escapeXml(r.brand)}</g:brand>`);
    parts.push(`      <g:google_product_category>${escapeXml(r.google_product_category)}</g:google_product_category>`);
    parts.push(`      <g:product_type>${escapeXml(r.product_type)}</g:product_type>`);
    parts.push(`      <g:size>${escapeXml(r.size)}</g:size>`);
    if (r.color) {
      parts.push(`      <g:color>${escapeXml(r.color)}</g:color>`);
    }
    parts.push(`      <g:material>${escapeXml(r.material)}</g:material>`);
    parts.push(`      <g:identifier_exists>${escapeXml(r.identifier_exists)}</g:identifier_exists>`);
    if (r.mpn) {
      parts.push(`      <g:mpn>${escapeXml(r.mpn)}</g:mpn>`);
    }
    parts.push('      <g:shipping>');
    parts.push('        <g:country>IN</g:country>');
    parts.push('        <g:price>0.00 INR</g:price>');
    parts.push('      </g:shipping>');
    parts.push('    </item>');
  }

  parts.push('  </channel>');
  parts.push('</rss>');
  fs.writeFileSync(xmlPath, parts.join('\n') + '\n', 'utf-8');
}

async function main() {
  const startedAt = new Date().toISOString();
  console.log(`Inspecting ${products.length} products from src/data/products.ts...`);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Validate SIZES pricing config
  const sizeEntries = SIZES.filter((s) => s && s.id && typeof s.price === 'number' && s.price > 0);
  if (sizeEntries.length !== SIZES.length) {
    throw new Error('Invalid SIZES configuration detected in src/data/config.ts');
  }

  const saleCurrentlyActive = isSaleActive();
  const salePriceMap = Object.fromEntries(
    sizeEntries.map((s) => [s.id, s.price - getSaleDiscount(s.price)])
  );

  // Check cloudinary-urls.json manifest completeness (advisory only; live probe is authoritative)
  let cloudinaryManifest = {};
  const manifestPath = path.join(ROOT, 'cloudinary-urls.json');
  if (fs.existsSync(manifestPath)) {
    cloudinaryManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  }

  // Deduplicate product checks before probing network
  const productChecks = products.map((product) => {
    const idCodeSlug = getIdCodeSlug(product);
    const itemGroupId = idCodeSlug || String(product.id || '').toLowerCase();
    const canonicalUrl = getCanonicalProductUrl(product);
    const canonicalPath = getCanonicalProductPath(product);
    const isAutomotive = product.category === 'Automotive';
    const imageUrl = getImageUrl(product.image, { width: 1200, limit: isAutomotive });
    const manifestKey = String(product.image || '').replace(/^\/+/, '');
    const inCloudinaryManifest = Boolean(cloudinaryManifest[manifestKey]);
    const localDistCheck = checkLocalDistCanonical(canonicalUrl);
    const resolvedBack = resolveProductFromPath(products, canonicalPath);

    return {
      product,
      itemGroupId,
      usedIdFallback: !idCodeSlug,
      canonicalUrl,
      canonicalPath,
      imageUrl,
      inCloudinaryManifest,
      localDistCheck,
      resolverMatchesSelf: Boolean(resolvedBack && resolvedBack.id === product.id),
    };
  });

  // Probe Cloudinary images and live product URLs
  const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 32 });
  let imageProbeResults;
  let urlProbeResults;

  if (SKIP_NETWORK) {
    console.log('Skipping live HTTP network probes (--skip-network).');
    imageProbeResults = productChecks.map(() => ({
      httpStatus: 'SKIPPED',
      format: 'UNKNOWN',
      width: null,
      height: null,
      accessible: false,
      error: 'Network check skipped',
    }));
    urlProbeResults = productChecks.map(() => ({ httpStatus: 'SKIPPED', error: 'Network check skipped' }));
  } else {
    console.log(`Probing ${productChecks.length} Cloudinary image URLs (concurrency=${IMAGE_CONCURRENCY})...`);
    imageProbeResults = await runPool(productChecks, IMAGE_CONCURRENCY, (item) =>
      probeImageWithRetry(item.imageUrl, httpsAgent)
    );

    console.log(`Probing ${productChecks.length} product landing URLs (concurrency=${URL_CONCURRENCY})...`);
    urlProbeResults = await runPool(productChecks, URL_CONCURRENCY, (item) =>
      probeUrlStatusWithRetry(item.canonicalUrl, httpsAgent)
    );
  }
  httpsAgent.destroy();

  // Build rows & run validation
  const seenOriginalIds = new Set();
  const seenVariationIds = new Set();
  const feedRows = [];
  const masterRows = [];
  const imageAuditRows = [];
  const feedAuditRows = [];
  const excludedProducts = [];
  const warningsList = [];
  const errorsList = [];

  let missingPrices = 0;
  let invalidImages = 0;
  let brokenProductUrls = 0;
  let duplicateVariationIds = 0;
  let readyVariations = 0;
  let warningVariations = 0;
  let errorVariations = 0;
  let eligibleProducts = 0;

  for (let i = 0; i < productChecks.length; i++) {
    const item = productChecks[i];
    const { product, itemGroupId, canonicalUrl, imageUrl } = item;
    const imgProbe = imageProbeResults[i];
    const urlProbe = urlProbeResults[i];

    const productErrors = [];
    const productWarnings = [];

    if (!product.id || String(product.id).trim() === '') {
      productErrors.push('Missing product.id');
    } else if (seenOriginalIds.has(product.id)) {
      productErrors.push(`Duplicate product.id: ${product.id}`);
    } else {
      seenOriginalIds.add(product.id);
    }

    if (!product.title || String(product.title).trim() === '') productErrors.push('Missing title');
    if (!product.description || String(product.description).trim() === '') productErrors.push('Missing description');
    if (!product.category || String(product.category).trim() === '') productErrors.push('Missing category');
    if (!imageUrl || !imageUrl.startsWith('https://')) productErrors.push('Invalid non-HTTPS image URL');
    if (!item.resolverMatchesSelf) productErrors.push('URL resolver does not resolve back to product');
    if (item.localDistCheck.checked && !item.localDistCheck.ok) {
      productErrors.push(item.localDistCheck.reason);
    }

    if (item.usedIdFallback) {
      productWarnings.push(`Missing catalog prefix in title; fell back to ${itemGroupId}`);
    }
    if (!item.inCloudinaryManifest) {
      productWarnings.push('Not listed in cloudinary-urls.json manifest');
    }

    // Image audit classification
    let imgValidation = 'PASS';
    if (SKIP_NETWORK) {
      imgValidation = 'WARNING';
      productWarnings.push('Image HTTP check skipped');
    } else if (!imgProbe.accessible || imgProbe.httpStatus !== 200) {
      imgValidation = 'ERROR';
      invalidImages++;
      productErrors.push(`Image inaccessible (${imgProbe.error || `HTTP ${imgProbe.httpStatus}`})`);
    } else if (
      typeof imgProbe.width === 'number' &&
      typeof imgProbe.height === 'number' &&
      (imgProbe.width < 100 || imgProbe.height < 100)
    ) {
      imgValidation = 'ERROR';
      invalidImages++;
      productErrors.push(`Image below GMC 100x100 min (${imgProbe.width}x${imgProbe.height})`);
    } else if (imgProbe.width == null || imgProbe.height == null) {
      imgValidation = 'WARNING';
      productWarnings.push('Could not parse image dimensions from header bytes');
    }

    // Live URL audit classification
    if (!SKIP_NETWORK && urlProbe.httpStatus !== 200) {
      brokenProductUrls++;
      productErrors.push(`Landing URL returned HTTP ${urlProbe.httpStatus} (${urlProbe.error || 'unreachable'})`);
    }

    imageAuditRows.push({
      productId: product.id,
      imageUrl,
      httpStatus: imgProbe.httpStatus,
      imageFormat: imgProbe.format,
      width: imgProbe.width,
      height: imgProbe.height,
      accessibility: SKIP_NETWORK ? 'SKIPPED' : imgProbe.accessible ? 'PUBLIC_HTTPS_OK' : 'INACCESSIBLE',
      validationResult: imgValidation,
    });

    const priceStatus = saleCurrentlyActive
      ? `VERIFIED (SIZES: ${sizeEntries.map((s) => `${s.label} ₹${s.price}`).join(', ')}; active ${SALE.discountPct}% checkout sale: ${sizeEntries.map((s) => `₹${salePriceMap[s.id]}`).join('/')})`
      : `VERIFIED (${sizeEntries.map((s) => `${s.label} ₹${s.price}`).join(', ')})`;

    masterRows.push({
      originalId: product.id,
      originalTitle: product.title,
      category: product.category,
      originalUrl: canonicalUrl,
      mainImageUrl: imageUrl,
      availableSizes: sizeEntries.map((s) => s.label).join(', '),
      variationCount: sizeEntries.length,
      priceVerificationStatus: priceStatus,
    });

    if (productErrors.length === 0) {
      eligibleProducts++;
    } else {
      excludedProducts.push({
        id: product.id,
        title: product.title,
        reasons: productErrors,
      });
    }

    // Generate one variation per purchasable size
    for (const size of sizeEntries) {
      const variationId = `${itemGroupId}-${size.id.toLowerCase()}`;
      const variationTitle = `${product.title} - ${size.label}`;
      const variationDesc = buildVariationDescription(product, size);
      const variationUrl = `${canonicalUrl}?size=${size.id}`;
      const formattedPrice = formatGmcPrice(size.price);

      const varErrors = [...productErrors];
      const varWarnings = [...productWarnings];
      const missingAttrs = [];

      if (seenVariationIds.has(variationId)) {
        duplicateVariationIds++;
        varErrors.push(`Duplicate variation id: ${variationId}`);
      } else {
        seenVariationIds.add(variationId);
      }

      if (variationId.length > 50) {
        varErrors.push(`GMC id exceeds 50 chars (${variationId.length})`);
      }
      if (variationTitle.length > 150) {
        varWarnings.push(`GMC title exceeds 150 chars (${variationTitle.length})`);
      }
      if (variationDesc.length > 5000) {
        varWarnings.push(`GMC description exceeds 5000 chars (${variationDesc.length})`);
      }
      if (typeof size.price !== 'number' || size.price <= 0) {
        missingPrices++;
        missingAttrs.push('price');
        varErrors.push(`Invalid price for size ${size.id}`);
      }

      const feedRow = {
        id: variationId,
        item_group_id: itemGroupId,
        title: variationTitle,
        description: variationDesc,
        link: variationUrl,
        image_link: imageUrl,
        additional_image_link: '',
        availability: 'in_stock',
        price: formattedPrice,
        condition: 'new',
        brand: 'Wallify',
        google_product_category: GOOGLE_PRODUCT_CATEGORY,
        product_type: `Wall Posters > ${product.category} Posters`,
        size: size.label,
        color: '',
        material: '300 GSM Matte Paper',
        identifier_exists: 'no',
        mpn: '',
        shipping: 'IN:::0.00 INR',
      };

      for (const reqField of [
        'id',
        'title',
        'description',
        'link',
        'image_link',
        'availability',
        'price',
        'condition',
        'brand',
        'item_group_id',
        'size',
      ]) {
        if (!feedRow[reqField]) {
          missingAttrs.push(reqField);
          varErrors.push(`Missing required attribute: ${reqField}`);
        }
      }

      let feedStatus = 'READY';
      if (varErrors.length > 0) {
        feedStatus = 'ERROR';
        errorVariations++;
        errorsList.push({ id: variationId, errors: varErrors });
      } else if (varWarnings.length > 0) {
        feedStatus = 'WARNING';
        warningVariations++;
        warningsList.push({ id: variationId, warnings: varWarnings });
      } else {
        readyVariations++;
      }

      feedRows.push(feedRow);
      feedAuditRows.push({
        merchantProductId: variationId,
        parentProductId: itemGroupId,
        size: size.label,
        price: formattedPrice,
        productUrl: variationUrl,
        imageUrl,
        missingAttributes: missingAttrs.join('; '),
        validationErrors: [...varErrors, ...varWarnings].join('; '),
        feedStatus,
      });
    }
  }

  // Write outputs
  const xlsxPath = path.join(OUT_DIR, 'wallify-google-merchant-feed.xlsx');
  const csvPath = path.join(OUT_DIR, 'wallify-google-merchant-feed.csv');
  const xmlPath = path.join(OUT_DIR, 'google-merchant.xml');
  const reportPath = path.join(OUT_DIR, 'merchant-feed-report.json');

  console.log('Writing CSV, XML, and formatted 4-sheet Excel workbook...');
  writeCsv(csvPath, feedRows);
  writeXml(xmlPath, feedRows);
  await writeWorkbook(xlsxPath, { feedRows, masterRows, imageAuditRows, feedAuditRows });

  // Validate serialized CSV & XML files on disk
  const csvValidation = validateCsvFile(csvPath, feedRows.length);
  const xmlValidation = validateXmlFile(
    xmlPath,
    feedRows.map((r) => r.id)
  );

  const report = {
    generatedAt: new Date().toISOString(),
    startedAt,
    networkChecksExecuted: !SKIP_NETWORK,
    websiteUrl: `${SITE_URL}/`,
    pricingPolicy: {
      feedPricingSource: `src/data/config.ts SIZES displayed unit prices (${sizeEntries.map((s) => `${s.label}=${s.price}`).join(', ')} INR)`,
      activeCheckoutSaleDetected: saleCurrentlyActive,
      saleDetails: saleCurrentlyActive
        ? {
            name: SALE.name,
            discountPct: SALE.discountPct,
            window: `${SALE.start.toISOString()} to ${SALE.end.toISOString()}`,
            singleUnitCheckoutPricesINR: salePriceMap,
          }
        : null,
      freeShippingIndia: ecommercePolicy.freeShipping,
      shippingFormat: 'IN:::0.00 INR',
    },
    summary: {
      totalOriginalProducts: products.length,
      eligibleProducts,
      excludedProductsCount: excludedProducts.length,
      totalVariationsGenerated: feedRows.length,
      readyVariations,
      warningVariations,
      errorVariations,
      missingPrices,
      invalidImageUrls: invalidImages,
      brokenProductUrls,
      duplicateVariationIds,
    },
    fileValidation: {
      xlsxExists: fs.existsSync(xlsxPath),
      xlsxBytes: fs.statSync(xlsxPath).size,
      csv: csvValidation,
      xml: xmlValidation,
    },
    excludedProducts,
    warningsSample: warningsList.slice(0, 50),
    warningsCount: warningsList.length,
    errorsSample: errorsList.slice(0, 50),
    errorsCount: errorsList.length,
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf-8');

  console.log('\n=== Google Merchant Center Feed Generation Complete ===');
  console.log(JSON.stringify(report.summary, null, 2));
  console.log('CSV validation:', csvValidation);
  console.log('XML validation:', xmlValidation);
  console.log(`Outputs written to ${OUT_DIR}`);

  if (!csvValidation.valid || !xmlValidation.valid || errorVariations > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Feed generation failed:', err);
  process.exit(1);
});
