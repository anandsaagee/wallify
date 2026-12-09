import { SIZES, SITE_URL } from '../data/config';
import {
  MERCHANT_RETURN_POLICY_ID,
  ORGANIZATION_ID,
  buildMerchantReturnPolicySchema,
  buildOrganizationSchema,
  buildProductOfferSchema,
} from '../data/ecommercePolicy';
import type {
  ProductAggregateRatingMetadata,
  ProductItem,
  ProductReviewMetadata,
  ProductVariantMetadata,
} from '../data/products';
import { getImageUrl } from './imageUrl';
import {
  buildPosterMetaDescription,
  getCanonicalProductUrl,
  getIdCodeSlug,
  getProductDisplayName,
} from './seoHelpers';

const DEFAULT_POSTER_MATERIAL = '300 GSM Archival Matte Art Paper';
const DEFAULT_BRAND_NAME = 'WallifyStore';

export type SchemaProductInput = Pick<
  ProductItem,
  'id' | 'title' | 'category' | 'image' | 'seoTitle' | 'metaDescription' | 'seoAltText'
> &
  Partial<
    Pick<
      ProductItem,
      | 'basePrice'
      | 'description'
      | 'label'
      | 'brand'
      | 'material'
      | 'sku'
      | 'mpn'
      | 'gtin8'
      | 'gtin12'
      | 'gtin13'
      | 'gtin14'
      | 'inStock'
      | 'availability'
      | 'price'
      | 'strikePrice'
      | 'priceValidUntil'
      | 'variants'
      | 'reviews'
      | 'rating'
    >
  >;

const IDENTIFIER_KEYS = ['mpn', 'gtin8', 'gtin12', 'gtin13', 'gtin14'] as const;

function assignOptionalIdentifiers(
  target: Record<string, unknown>,
  source: Partial<Record<(typeof IDENTIFIER_KEYS)[number], string>>
): void {
  for (const key of IDENTIFIER_KEYS) {
    const raw = source[key];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      target[key] = raw.trim();
    }
  }
}

function resolveProductDescription(product: SchemaProductInput): string {
  const meta = (product.metaDescription || '').trim();
  if (meta) return meta;
  const desc = (product.description || '').trim();
  if (desc) return desc;
  return buildPosterMetaDescription(product.title, product.category);
}

function buildVariantDescription(
  baseDescription: string,
  sizeLabel?: string,
  sizeDim?: string
): string {
  if (!sizeLabel) return baseDescription;
  const normalized = /[.!?]$/.test(baseDescription) ? baseDescription : `${baseDescription}.`;
  const dimText = sizeDim ? ` (${sizeDim})` : '';
  return `${normalized} Size: ${sizeLabel}${dimText}. Printed on 300 GSM archival matte paper in India.`;
}

function buildReviewNodes(reviews?: readonly ProductReviewMetadata[]): Record<string, unknown>[] {
  if (!Array.isArray(reviews) || reviews.length === 0) return [];
  const validNodes: Record<string, unknown>[] = [];

  for (const r of reviews) {
    if (!r || !r.author || typeof r.ratingValue !== 'number' || Number.isNaN(r.ratingValue)) {
      continue;
    }
    const best = typeof r.bestRating === 'number' ? r.bestRating : 5;
    const worst = typeof r.worstRating === 'number' ? r.worstRating : 1;
    if (r.ratingValue < worst || r.ratingValue > best) continue;

    const node: Record<string, unknown> = {
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: r.author.trim(),
      },
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.ratingValue,
        bestRating: best,
        worstRating: worst,
      },
    };
    if (r.reviewBody && r.reviewBody.trim().length > 0) {
      node.reviewBody = r.reviewBody.trim();
    }
    if (r.datePublished && !Number.isNaN(Date.parse(r.datePublished))) {
      node.datePublished = r.datePublished;
    }
    validNodes.push(node);
  }

  return validNodes;
}

function buildAggregateRatingNode(
  rating: ProductAggregateRatingMetadata | undefined,
  reviewNodes: Record<string, unknown>[]
): Record<string, unknown> | null {
  if (rating && typeof rating.ratingValue === 'number' && typeof rating.reviewCount === 'number') {
    if (rating.reviewCount > 0 && !Number.isNaN(rating.ratingValue)) {
      return {
        '@type': 'AggregateRating',
        ratingValue: Number(rating.ratingValue.toFixed(2)),
        reviewCount: rating.reviewCount,
        bestRating: typeof rating.bestRating === 'number' ? rating.bestRating : 5,
        worstRating: typeof rating.worstRating === 'number' ? rating.worstRating : 1,
      };
    }
    return null;
  }

  if (reviewNodes.length > 0) {
    const sum = reviewNodes.reduce((acc, node) => {
      const rr = node.reviewRating as { ratingValue: number };
      return acc + rr.ratingValue;
    }, 0);
    return {
      '@type': 'AggregateRating',
      ratingValue: Number((sum / reviewNodes.length).toFixed(2)),
      reviewCount: reviewNodes.length,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return null;
}

function resolveVariesBy(variants: readonly ProductVariantMetadata[]): string[] {
  const attributes = new Set<string>();
  const labels = new Set(variants.map((v) => v.label).filter(Boolean));
  const colors = new Set(variants.map((v) => v.color).filter(Boolean));
  const materials = new Set(variants.map((v) => v.material).filter(Boolean));

  if (labels.size > 1) attributes.add('https://schema.org/size');
  if (colors.size > 1) attributes.add('https://schema.org/color');
  if (materials.size > 1) attributes.add('https://schema.org/material');

  if (attributes.size === 0) {
    attributes.add('https://schema.org/size');
  }
  return [...attributes];
}

function resolveProductVariants(product: SchemaProductInput): readonly ProductVariantMetadata[] {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    return product.variants;
  }

  if (typeof product.price === 'number' && product.price > 0) {
    return [
      {
        id: '',
        label: '',
        price: product.price,
        strikePrice: product.strikePrice,
        availability: product.availability,
        inStock: product.inStock,
        priceValidUntil: product.priceValidUntil,
      },
    ];
  }

  return SIZES.map((s) => ({
    id: s.id,
    label: s.label,
    dim: s.dim,
    price: s.price,
    strikePrice: s.strikePrice,
    availability: product.availability,
    inStock: product.inStock,
    priceValidUntil: product.priceValidUntil,
  }));
}

/**
 * Centralized, single-source-of-truth builder for Google Product Structured Data (JSON-LD).
 * Used identically by React client rendering (ProductPreview.tsx) and build-time SSR HTML (prerender-routes.mjs).
 */
export function buildProductPageJsonLd(product: SchemaProductInput): Record<string, unknown> {
  const isAutomotive = product.category === 'Automotive';
  const displayName = getProductDisplayName(product);
  const canonicalUrl = getCanonicalProductUrl(product);
  const baseImage = getImageUrl(product.image, { width: 1200, limit: isAutomotive });
  const baseDesc = resolveProductDescription(product);
  const groupId = product.sku?.trim() || getIdCodeSlug(product) || product.id.toLowerCase();
  const brandName = (product.brand || '').trim() || DEFAULT_BRAND_NAME;
  const materialName = (product.material || '').trim() || DEFAULT_POSTER_MATERIAL;

  const brandNode = {
    '@type': 'Brand',
    name: brandName,
  };

  const reviewNodes = buildReviewNodes(product.reviews);
  const aggregateRatingNode = buildAggregateRatingNode(product.rating, reviewNodes);
  const variants = resolveProductVariants(product);

  let mainEntity: Record<string, unknown>;

  if (variants.length === 1) {
    const v = variants[0];
    const variantImage = v.image ? getImageUrl(v.image, { width: 1200, limit: isAutomotive }) : baseImage;
    const singleSku = v.sku?.trim() || (v.id ? `${groupId}-${v.id.toLowerCase()}` : groupId);
    const singleUrl = v.id ? `${canonicalUrl}?size=${encodeURIComponent(v.id)}` : canonicalUrl;

    mainEntity = {
      '@type': 'Product',
      '@id': `${canonicalUrl}#product`,
      name: v.label ? `${displayName} (${v.label}${v.dim ? `, ${v.dim}` : ''})` : displayName,
      image: [variantImage],
      description: buildVariantDescription(baseDesc, v.label, v.dim),
      sku: singleSku,
      material: v.material?.trim() || materialName,
      brand: brandNode,
      url: singleUrl,
      ...(v.label ? { size: v.label } : {}),
      ...(v.color ? { color: v.color } : {}),
      offers: buildProductOfferSchema({
        price: v.price,
        url: singleUrl,
        availability: v.availability ?? product.availability,
        inStock: v.inStock ?? product.inStock,
        strikePrice: v.strikePrice,
        includeSeller: true,
        priceValidUntil: v.priceValidUntil ?? product.priceValidUntil,
      }),
    };
    assignOptionalIdentifiers(mainEntity, { ...product, ...v });
    if (aggregateRatingNode) mainEntity.aggregateRating = aggregateRatingNode;
    if (reviewNodes.length > 0) mainEntity.review = reviewNodes;
  } else {
    const variantNodes = variants.map((v) => {
      const variantId = (v.id || v.label || 'default').trim();
      const variantSku = v.sku?.trim() || `${groupId}-${variantId.toLowerCase()}`;
      const variantUrl = `${canonicalUrl}?size=${encodeURIComponent(variantId)}`;
      const variantImage = v.image
        ? getImageUrl(v.image, { width: 1200, limit: isAutomotive })
        : baseImage;
      const dimSuffix = v.dim ? `, ${v.dim}` : '';

      const variantNode: Record<string, unknown> = {
        '@type': 'Product',
        name: `${displayName} (${v.label}${dimSuffix})`,
        image: [variantImage],
        description: buildVariantDescription(baseDesc, v.label, v.dim),
        sku: variantSku,
        url: variantUrl,
        size: v.label,
        material: v.material?.trim() || materialName,
        brand: brandNode,
        ...(v.color ? { color: v.color } : {}),
        offers: buildProductOfferSchema({
          price: v.price,
          url: variantUrl,
          availability: v.availability ?? product.availability,
          inStock: v.inStock ?? product.inStock,
          strikePrice: v.strikePrice,
          includeSeller: true,
          priceValidUntil: v.priceValidUntil ?? product.priceValidUntil,
        }),
      };

      assignOptionalIdentifiers(variantNode, { ...product, ...v });
      return variantNode;
    });

    mainEntity = {
      '@type': 'ProductGroup',
      '@id': `${canonicalUrl}#product-group`,
      name: displayName,
      description: baseDesc,
      url: canonicalUrl,
      image: [baseImage],
      productGroupID: groupId,
      brand: brandNode,
      material: materialName,
      variesBy: resolveVariesBy(variants),
      hasVariant: variantNodes,
    };

    if (aggregateRatingNode) mainEntity.aggregateRating = aggregateRatingNode;
    if (reviewNodes.length > 0) mainEntity.review = reviewNodes;
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      mainEntity,
      buildMerchantReturnPolicySchema(),
      buildOrganizationSchema({ referenceReturnPolicy: true }),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${SITE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: `${product.category} Posters`,
            item: `${SITE_URL}/category/${product.category.toLowerCase()}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: displayName,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };
}

export { MERCHANT_RETURN_POLICY_ID, ORGANIZATION_ID };
