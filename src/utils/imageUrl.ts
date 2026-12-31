/**
 * Cloudinary Image URL Utility
 *
 * Transforms local image paths (e.g. "/assets/anime/anime-001.webp")
 * and raw Cloudinary URLs into canonical Cloudinary CDN URLs with
 * automatic format (f_auto) and quality (q_auto) optimization.
 */

const CLOUDINARY_CLOUD_NAME = 'f3zwhcks';

const CLOUDINARY_BASE = `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload`;

/**
 * Canonical image variants shared across the entire app so Cloudinary
 * transformation URLs are reused across cards, previews, checkout, SEO, and feeds.
 */
export type ImageVariant = 'micro' | 'thumb' | 'listing' | 'preview';

export const CLOUDINARY_WIDTHS = {
  micro: 120,
  thumb: 300,
  listing: 600,
  preview: 1200,
} as const;

export const VARIANT_CONFIG: Record<
  ImageVariant,
  {
    srcWidth: number;
    srcSetWidths?: readonly number[];
    defaultSizes?: string;
  }
> = {
  micro: {
    srcWidth: CLOUDINARY_WIDTHS.micro,
  },
  thumb: {
    srcWidth: CLOUDINARY_WIDTHS.thumb,
  },
  listing: {
    srcWidth: CLOUDINARY_WIDTHS.thumb,
    srcSetWidths: [CLOUDINARY_WIDTHS.thumb, CLOUDINARY_WIDTHS.listing],
    defaultSizes:
      '(max-width: 640px) 46vw, (max-width: 768px) 31vw, (max-width: 1024px) 23vw, (max-width: 1280px) 19vw, 16vw',
  },
  preview: {
    srcWidth: CLOUDINARY_WIDTHS.preview,
    srcSetWidths: [CLOUDINARY_WIDTHS.listing, CLOUDINARY_WIDTHS.preview],
    defaultSizes: '(max-width: 640px) 280px, 320px',
  },
};

export interface ImageOptions {
  /** Desired display width in pixels — Cloudinary will resize server-side */
  width?: number;
  /** Quality: 'auto' (recommended), 'auto:low'|'auto:eco'|'auto:good'|'auto:best', or a number 1-100 */
  quality?: number | 'auto' | 'auto:low' | 'auto:eco' | 'auto:good' | 'auto:best';
  /** Format: 'auto' serves AVIF/WebP based on browser support */
  format?: 'auto' | 'webp' | 'avif' | 'jpg' | 'png';
  /** Prevent upscaling smaller originals past requested width via c_limit */
  limit?: boolean;
}

const CLOUDINARY_UPLOAD_SEGMENT = '/image/upload/';

function hasCloudinaryTransformSegment(afterUpload: string): boolean {
  const firstSegment = afterUpload.split('/')[0] || '';
  if (!firstSegment) return false;
  if (/^v\d+$/.test(firstSegment)) return false;
  if (firstSegment === 'assets') return false;
  return /(^|,)(f_|q_|w_|h_|c_|dpr_|ar_|g_|fl_)/.test(firstSegment);
}

/**
 * Normalize a local catalog image path (e.g. "/assets/anime/anime-001.webp" or
 * "/assets/automotive/a1-001.jpg") to its exact Cloudinary asset path in the
 * current account (root category folders, with a1/a2/a3 stored as .webp).
 */
function toCloudinaryAssetPath(localPath: string): string {
  let cleanPath = localPath.replace(/^\/+/, '');
  if (cleanPath.startsWith('assets/')) {
    cleanPath = cleanPath.slice('assets/'.length);
  }
  const autoBatchMatch = cleanPath.match(/^automotive\/(a[123])-([^/]+)\.[^.]+$/i);
  if (autoBatchMatch) {
    const [, rawFolder, suffix] = autoBatchMatch;
    const folder = rawFolder.toLowerCase();
    return `${folder}/${folder}-${suffix}.webp`;
  }
  return cleanPath;
}

function buildTransformString(options?: ImageOptions): string {
  const format = options?.format ?? 'auto';
  const quality = options?.quality ?? 'auto';
  const transforms: string[] = [`f_${format}`, `q_${quality}`];

  if (options?.width) {
    if (options.limit) {
      transforms.push('c_limit');
    }
    transforms.push(`w_${options.width}`);
  }

  return transforms.join(',');
}

/**
 * Convert a local asset path (or raw Cloudinary delivery URL) to an optimized
 * Cloudinary delivery URL with f_auto and q_auto.
 *
 * @example
 *   getImageUrl('/assets/anime/anime-001.webp')
 *   // -> "https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto/anime/anime-001.webp"
 *
 *   getImageUrl('/assets/anime/anime-001.webp', { width: 300 })
 *   // -> "https://res.cloudinary.com/f3zwhcks/image/upload/f_auto,q_auto,w_300/anime/anime-001.webp"
 */
export function getImageUrl(localPath: string, options?: ImageOptions): string {
  if (!localPath) return '';

  // Data URIs (e.g. inline SVG fallbacks) pass through untouched
  if (localPath.startsWith('data:')) {
    return localPath;
  }

  const transformString = buildTransformString(options);

  // If already an http(s) URL, optimize raw Cloudinary URLs when no transforms exist yet
  if (localPath.startsWith('http://') || localPath.startsWith('https://')) {
    const uploadIdx = localPath.indexOf(CLOUDINARY_UPLOAD_SEGMENT);
    if (
      uploadIdx !== -1 &&
      localPath.includes(`res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/`)
    ) {
      const prefix = localPath.slice(0, uploadIdx + CLOUDINARY_UPLOAD_SEGMENT.length);
      const rest = localPath.slice(uploadIdx + CLOUDINARY_UPLOAD_SEGMENT.length);
      if (hasCloudinaryTransformSegment(rest)) {
        return localPath;
      }
      return `${prefix}${transformString}/${rest}`;
    }
    return localPath;
  }

  const assetPath = toCloudinaryAssetPath(localPath);

  return `${CLOUDINARY_BASE}/${transformString}/${assetPath}`;
}

/**
 * Inject the tiny Hero background mosaic transform (w_90,h_126,c_fill,q_auto:low,f_auto)
 * into raw Cloudinary URLs, avoiding double-transforming URLs that already have parameters.
 */
export function getMosaicThumbnailUrl(cloudinaryUrl: string): string {
  if (!cloudinaryUrl) return '';
  const uploadIdx = cloudinaryUrl.indexOf(CLOUDINARY_UPLOAD_SEGMENT);
  if (uploadIdx === -1) {
    return getImageUrl(cloudinaryUrl, { width: 120, quality: 'auto:low' });
  }
  const rest = cloudinaryUrl.slice(uploadIdx + CLOUDINARY_UPLOAD_SEGMENT.length);
  if (hasCloudinaryTransformSegment(rest)) {
    return cloudinaryUrl;
  }
  const prefix = cloudinaryUrl.slice(0, uploadIdx + CLOUDINARY_UPLOAD_SEGMENT.length);
  return `${prefix}w_90,h_126,c_fill,q_auto:low,f_auto/${rest}`;
}

/**
 * Build canonical src, srcSet, and default sizes for an OptimizedImage variant.
 * Reuses existing Cloudinary transformation widths across cards, previews, and feeds.
 */
export function getResponsiveImageAttributes(
  src: string,
  variant: ImageVariant = 'listing',
  options?: { limit?: boolean; width?: number }
): { src: string; srcSet?: string; defaultSizes?: string } {
  if (!src || src.startsWith('data:')) {
    return { src };
  }

  const preset = VARIANT_CONFIG[variant];
  const limit = options?.limit ?? false;

  // Custom width override only when no preset srcSet is desired
  if (options?.width && !preset.srcSetWidths) {
    return {
      src: getImageUrl(src, { width: options.width, limit }),
    };
  }

  const primarySrc = getImageUrl(src, { width: preset.srcWidth, limit });
  if (!preset.srcSetWidths || preset.srcSetWidths.length === 0) {
    return { src: primarySrc };
  }

  const srcSet = preset.srcSetWidths
    .map((w) => `${getImageUrl(src, { width: w, limit })} ${w}w`)
    .join(', ');

  return {
    src: primarySrc,
    srcSet,
    defaultSizes: preset.defaultSizes,
  };
}

/**
 * Get a thumbnail URL (400px wide, auto quality)
 * Kept for backwards compatibility.
 */
export function getThumbnailUrl(
  localPath: string,
  options?: Omit<ImageOptions, 'width'>
): string {
  return getImageUrl(localPath, { ...options, width: 400 });
}

/**
 * Get a preview URL (800px wide, auto quality)
 * Kept for backwards compatibility.
 */
export function getPreviewUrl(
  localPath: string,
  options?: Omit<ImageOptions, 'width'>
): string {
  return getImageUrl(localPath, { ...options, width: 800 });
}

/**
 * Get a hero URL (1200px wide, auto quality)
 * Use for SEO / high-DPI previews / feeds
 */
export function getHeroUrl(
  localPath: string,
  options?: Omit<ImageOptions, 'width'>
): string {
  return getImageUrl(localPath, { ...options, width: CLOUDINARY_WIDTHS.preview });
}

const MAX_LOADED_IMAGE_CACHE = 2500;
const loadedImageUrls = new Set<string>();
const loadedVariantUrls = new Map<string, string>();
const preloadedVariantKeys = new Set<string>();
const activePreloadImages = new Map<string, HTMLImageElement>();

/**
 * Check whether an exact image URL has already finished loading in this session.
 * Helps skip redundant loading skeletons and reuse already-cached assets across views.
 */
export function isImageLoaded(url: string): boolean {
  return Boolean(url) && loadedImageUrls.has(url);
}

/**
 * Record an exact image URL as loaded in session memory (FIFO bounded).
 */
export function markImageLoaded(url: string): void {
  if (!url) return;
  if (loadedImageUrls.size >= MAX_LOADED_IMAGE_CACHE) {
    const oldest = loadedImageUrls.values().next().value;
    if (oldest !== undefined) loadedImageUrls.delete(oldest);
  }
  loadedImageUrls.add(url);
}

/**
 * Check whether a responsive variant key (primarySrc + sizes) already resolved
 * to a loaded currentSrc in this session — avoids redundant skeleton/fallback layers
 * when srcSet selects a width different from primarySrc (e.g. 600w instead of 300w).
 */
export function isVariantImageLoaded(variantKey: string): boolean {
  if (!variantKey) return false;
  const resolved = loadedVariantUrls.get(variantKey);
  return Boolean(resolved && isImageLoaded(resolved));
}

/**
 * Record which resolved URL satisfied a responsive variant key (FIFO bounded).
 */
export function markVariantImageLoaded(variantKey: string, resolvedUrl: string): void {
  if (!variantKey || !resolvedUrl) return;
  if (loadedVariantUrls.size >= MAX_LOADED_IMAGE_CACHE) {
    const oldest = loadedVariantUrls.keys().next().value;
    if (oldest !== undefined) loadedVariantUrls.delete(oldest);
  }
  loadedVariantUrls.set(variantKey, resolvedUrl);
}

/**
 * Return the highest-resolution Cloudinary URL for a given asset path that has
 * already finished loading in this session (e.g. 600w or 300w from grid cards),
 * allowing instant 0ms rendering in detail previews while higher widths load.
 */
export function getBestCachedImageUrl(
  src: string,
  options?: { limit?: boolean }
): string | null {
  if (!src) return null;
  if (src.startsWith('data:')) return src;

  const limit = options?.limit ?? false;
  const candidateWidths = [
    CLOUDINARY_WIDTHS.preview,
    800,
    CLOUDINARY_WIDTHS.listing,
    400,
    CLOUDINARY_WIDTHS.thumb,
    CLOUDINARY_WIDTHS.micro,
  ];

  for (const width of candidateWidths) {
    const url = getImageUrl(src, { width, limit });
    if (isImageLoaded(url)) {
      return url;
    }
  }

  const baseUrl = getImageUrl(src, { limit });
  if (isImageLoaded(baseUrl)) {
    return baseUrl;
  }

  if (isImageLoaded(src)) {
    return src;
  }

  return null;
}

/**
 * Preload a responsive image variant (e.g. 'preview' on pointerdown/hover)
 * using the exact same sizes + srcSet order as <OptimizedImage> so the browser
 * picks and caches the matching width before the preview sheet finishes opening.
 */
export function preloadImageVariant(
  src: string,
  variant: ImageVariant = 'preview',
  options?: { limit?: boolean; width?: number }
): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined' || !src || src.startsWith('data:')) {
    return;
  }

  const limit = options?.limit ?? false;
  const { src: primarySrc, srcSet, defaultSizes } = getResponsiveImageAttributes(src, variant, {
    limit,
    width: options?.width,
  });

  if (!primarySrc || isImageLoaded(primarySrc)) return;

  const key = `${variant}:${limit ? '1' : '0'}:${primarySrc}`;
  if (preloadedVariantKeys.has(key) || activePreloadImages.has(key)) return;

  if (preloadedVariantKeys.size >= MAX_LOADED_IMAGE_CACHE) {
    const oldest = preloadedVariantKeys.values().next().value;
    if (oldest !== undefined) preloadedVariantKeys.delete(oldest);
  }
  preloadedVariantKeys.add(key);

  const img = new Image();
  activePreloadImages.set(key, img);

  const finish = (loaded: boolean) => {
    if (loaded) {
      markImageLoaded(img.currentSrc || primarySrc);
    } else {
      preloadedVariantKeys.delete(key);
    }
    activePreloadImages.delete(key);
  };

  img.decoding = 'async';
  img.onload = () => finish(true);
  img.onerror = () => finish(false);

  // Set sizes and srcset BEFORE src so the browser selects the right srcSet width immediately
  if (defaultSizes) img.sizes = defaultSizes;
  if (srcSet) img.srcset = srcSet;
  img.src = primarySrc;

  if (img.complete && img.naturalWidth > 0) {
    finish(true);
  }
}
