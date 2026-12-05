import { SITE_URL } from './config';

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const MERCHANT_RETURN_POLICY_ID = `${SITE_URL}/#merchant-return-policy`;

/**
 * Single source of truth for confirmed WallifyStore fulfilment, shipping,
 * return/replacement, cancellation, and payment policies.
 */
export const ecommercePolicy = {
  country: 'IN',
  currency: 'INR',
  codAvailable: false,
  prepaidOnly: true,
  freeShipping: true,
  shippingFee: 0,

  handlingTime: {
    minValue: 1,
    maxValue: 2,
    unitCode: 'DAY',
  },

  transitTime: {
    minValue: 3,
    maxValue: 6,
    unitCode: 'DAY',
  },

  orderProcessing: {
    processingDaysLabel: '1–2 business days',
    dispatchDaysLabel: '1–2 business days',
    processedAfterPaymentConfirmation: true,
  },

  shipping: {
    freeAcrossIndia: true,
    estimatedDeliveryLabel: '3–6 business days after dispatch',
    estimatesGuaranteed: false,
    remoteLocationsNote: 'Remote locations may require additional delivery time.',
  },

  returnPolicy: {
    generalReturnsAccepted: false,
    changeOfMindAccepted: false,
    wrongSizeOrDesignExchangesAccepted: false,
    minorColorVariationGroundsForReplacement: false,
    replacementAvailable: true,
    eligibleIssues: [
      'Damaged products',
      'Defective products',
      'Incorrect products delivered',
      'Missing products',
    ],
    complaintWindowHours: 48,
    unboxingVideoRequired: true,
    photoAndOrderDetailsMayBeRequested: true,
    subjectToVerification: true,
    refundWhenReplacementImpossible: true,
  },

  cancellationPolicy: {
    standardOrderCancellationAllowed: false,
    customOrderCancellationAfterProductionAllowed: false,
    subjectToApplicableLaw: true,
  },
} as const;

export interface OfferSchemaInput {
  price: number;
  url: string;
  priceValidUntil?: string;
  /** Only supply when this exact offer price has a genuine scheduled start timestamp. */
  scheduledValidFrom?: string;
  /** Optional genuine scheduled end timestamp paired with scheduledValidFrom. */
  scheduledValidThrough?: string;
}

/**
 * Organization-level MerchantReturnPolicy node.
 * General returns are not accepted; valid replacement remedies for damaged,
 * defective, incorrect, or missing items remain documented on visible policy pages.
 */
export function buildMerchantReturnPolicySchema() {
  return {
    '@type': 'MerchantReturnPolicy',
    '@id': MERCHANT_RETURN_POLICY_ID,
    applicableCountry: ecommercePolicy.country,
    returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
    merchantReturnLink: `${SITE_URL}/content-policy#return-policy`,
  };
}

/**
 * Prepaid-only India free-shipping OfferShippingDetails node with explicit
 * separated handlingTime (1-2 DAY) and transitTime (3-6 DAY).
 */
export function buildOfferShippingDetailsSchema() {
  return {
    '@type': 'OfferShippingDetails',
    shippingDestination: {
      '@type': 'DefinedRegion',
      addressCountry: ecommercePolicy.country,
    },
    shippingRate: {
      '@type': 'MonetaryAmount',
      value: ecommercePolicy.shippingFee,
      currency: ecommercePolicy.currency,
    },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {
        '@type': 'QuantitativeValue',
        minValue: ecommercePolicy.handlingTime.minValue,
        maxValue: ecommercePolicy.handlingTime.maxValue,
        unitCode: ecommercePolicy.handlingTime.unitCode,
      },
      transitTime: {
        '@type': 'QuantitativeValue',
        minValue: ecommercePolicy.transitTime.minValue,
        maxValue: ecommercePolicy.transitTime.maxValue,
        unitCode: ecommercePolicy.transitTime.unitCode,
      },
    },
  };
}

function isValidIsoSchedule(validFrom?: string, validThrough?: string): validFrom is string {
  if (!validFrom) return false;
  const startMs = Date.parse(validFrom);
  if (Number.isNaN(startMs)) return false;
  if (validThrough) {
    const endMs = Date.parse(validThrough);
    if (Number.isNaN(endMs) || startMs > endMs) return false;
  }
  return true;
}

/**
 * Build an Offer JSON-LD object with shippingDetails, Organization-linked
 * hasMerchantReturnPolicy reference, and conditional genuine validFrom.
 */
export function buildProductOfferSchema({
  price,
  url,
  priceValidUntil,
  scheduledValidFrom,
  scheduledValidThrough,
}: OfferSchemaInput) {
  const effectiveEnd = scheduledValidThrough || priceValidUntil;
  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    url,
    priceCurrency: ecommercePolicy.currency,
    price,
    availability: 'https://schema.org/InStock',
    itemCondition: 'https://schema.org/NewCondition',
    hasMerchantReturnPolicy: {
      '@id': MERCHANT_RETURN_POLICY_ID,
    },
    shippingDetails: buildOfferShippingDetailsSchema(),
  };

  if (effectiveEnd) {
    offer.priceValidUntil = effectiveEnd;
  }

  if (isValidIsoSchedule(scheduledValidFrom, effectiveEnd)) {
    offer.validFrom = scheduledValidFrom;
  }

  return offer;
}

/**
 * Shared Organization JSON-LD node referencing the storewide MerchantReturnPolicy.
 */
export function buildOrganizationSchema() {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: 'WallifyStore',
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/wallify-logo.jpg`,
    description:
      'Premium HD wall posters in India — Malayalam movie posters, Mollywood posters of Mohanlal & Mammootty, movie posters for wall and room makeover, Anime, Automotive, Hollywood, Football, Quotes and more.',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      areaServed: ecommercePolicy.country,
      availableLanguage: ['en', 'ml'],
    },
    hasMerchantReturnPolicy: buildMerchantReturnPolicySchema(),
  };
}
