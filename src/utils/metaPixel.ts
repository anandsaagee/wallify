import { getIdCodeSlug, getProductDisplayName } from './seoHelpers';

export const META_PIXEL_ID = '1187066444044837';

type FbqCommand = 'init' | 'track' | 'trackCustom';

interface FbqFunction {
  (command: 'init', pixelId: string): void;
  (
    command: Exclude<FbqCommand, 'init'>,
    eventName: string,
    params?: Record<string, unknown>,
    options?: { eventID?: string }
  ): void;
}

declare global {
  interface Window {
    fbq?: FbqFunction;
  }
}

export interface MetaProductInput {
  id: string;
  title: string;
  category: string;
  sku?: string;
  seoTitle?: string;
}

export interface MetaCartLineItem {
  productId: string;
  title: string;
  sizeId: string;
  quantity: number;
  unitPrice: number;
}

function callFbq(
  eventName: string,
  params?: Record<string, unknown>,
  options?: { eventID?: string }
): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  try {
    if (options) {
      window.fbq('track', eventName, params ?? {}, options);
    } else if (params) {
      window.fbq('track', eventName, params);
    } else {
      window.fbq('track', eventName);
    }
  } catch {
    // Analytics must never disrupt storefront interactions
  }
}

/**
 * Derive SKU-aligned Meta content ID matching ProductGroup JSON-LD and Merchant Center feed.
 */
export function getMetaProductContentId(
  product: { id: string; title: string; sku?: string },
  sizeId?: string
): string {
  const groupId = product.sku?.trim() || getIdCodeSlug(product) || product.id.toLowerCase();
  return sizeId ? `${groupId}-${sizeId.toLowerCase()}` : groupId;
}

function buildCartPayload(
  items: readonly MetaCartLineItem[],
  totalValue: number,
  totalItems: number
): Record<string, unknown> {
  const contents = items.map((item) => ({
    id: getMetaProductContentId({ id: item.productId, title: item.title }, item.sizeId),
    quantity: item.quantity,
    item_price: item.unitPrice,
  }));

  return {
    content_ids: contents.map((c) => c.id),
    contents,
    content_type: 'product',
    num_items: totalItems,
    value: totalValue,
    currency: 'INR',
  };
}

/** Track a client-side SPA route change (initial load is tracked in index.html). */
export function trackMetaPageView(): void {
  callFbq('PageView');
}

/** Track product detail sheet impression. */
export function trackMetaViewContent(
  product: MetaProductInput,
  sizeId: string,
  price: number
): void {
  const contentId = getMetaProductContentId(product, sizeId);
  callFbq('ViewContent', {
    content_ids: [contentId],
    content_name: getProductDisplayName(product),
    content_category: product.category,
    content_type: 'product',
    value: price,
    currency: 'INR',
  });
}

/** Track adding a poster/frame variant to the bag. */
export function trackMetaAddToCart(
  product: MetaProductInput,
  sizeId: string,
  unitPrice: number,
  quantity = 1
): void {
  const contentId = getMetaProductContentId(product, sizeId);
  callFbq('AddToCart', {
    content_ids: [contentId],
    content_name: getProductDisplayName(product),
    content_category: product.category,
    content_type: 'product',
    contents: [{ id: contentId, quantity, item_price: unitPrice }],
    num_items: quantity,
    value: unitPrice * quantity,
    currency: 'INR',
  });
}

/** Track opening checkout with paid items in bag. */
export function trackMetaInitiateCheckout(
  items: readonly MetaCartLineItem[],
  totalValue: number,
  totalItems: number
): void {
  if (items.length === 0 || totalItems <= 0) return;
  callFbq('InitiateCheckout', buildCartPayload(items, totalValue, totalItems));
}

/** Track order placement before WhatsApp checkout handoff. */
export function trackMetaPurchase(
  items: readonly MetaCartLineItem[],
  totalValue: number,
  totalItems: number,
  orderId: string
): void {
  if (items.length === 0 || totalItems <= 0) return;
  callFbq(
    'Purchase',
    {
      ...buildCartPayload(items, totalValue, totalItems),
      order_id: orderId,
    },
    { eventID: orderId }
  );
}

/** Track non-empty poster search queries. */
export function trackMetaSearch(searchString: string): void {
  const trimmed = searchString.trim();
  if (!trimmed) return;
  callFbq('Search', { search_string: trimmed });
}

/** Track WhatsApp contact CTA clicks (e.g., custom poster requests). */
export function trackMetaContact(source?: string): void {
  callFbq('Contact', source ? { content_name: source } : undefined);
}
