import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { LoadingSkeleton } from './LoadingSkeleton';
import {
  getBestCachedImageUrl,
  getResponsiveImageAttributes,
  isImageLoaded,
  isVariantImageLoaded,
  markImageLoaded,
  markVariantImageLoaded,
  type ImageVariant,
} from '../utils/imageUrl';

const MAX_IMAGE_RETRIES = 2;
const RETRY_DELAYS_MS = [400, 1000] as const;

interface OptimizedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  width?: number | string;
  height?: number | string;
  className?: string;
  containerClassName?: string;
  variant?: ImageVariant;
  priority?: boolean;
  limit?: boolean;
}

export const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  width = 300,
  height = 400,
  className = '',
  containerClassName = '',
  variant = 'listing',
  sizes,
  priority = false,
  limit = false,
  loading: propLoading,
  onLoad: propOnLoad,
  onError: propOnError,
  ...props
}) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { src: cloudinarySrc, srcSet, defaultSizes } = useMemo(
    () =>
      getResponsiveImageAttributes(src, variant, {
        limit,
        width: variant === 'micro' || variant === 'thumb'
          ? typeof width === 'number'
            ? width
            : undefined
          : undefined,
      }),
    [src, variant, limit, width]
  );

  const resolvedSizes = srcSet ? sizes ?? defaultSizes : undefined;
  const resolvedLoading = propLoading ?? (priority ? 'eager' : 'lazy');
  const variantCacheKey = `${cloudinarySrc}|${resolvedSizes ?? ''}`;

  const [isLoaded, setIsLoaded] = useState(
    () => isImageLoaded(cloudinarySrc) || isVariantImageLoaded(variantCacheKey)
  );
  const [hasError, setHasError] = useState(false);
  const [fallbackActive, setFallbackActive] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [useBaseFallback, setUseBaseFallback] = useState(false);

  const cachedFallbackSrc = useMemo(() => {
    if (isLoaded) return null;
    const best = getBestCachedImageUrl(src, { limit });
    return best && best !== cloudinarySrc ? best : null;
  }, [src, limit, isLoaded, cloudinarySrc]);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const scheduleRetry = useCallback(
    (attempt: number) => {
      clearRetryTimer();
      const delay = RETRY_DELAYS_MS[attempt] ?? 1000;
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        if (attempt >= 1) {
          setUseBaseFallback(true);
        }
        setRetryAttempt(attempt + 1);
      }, delay);
    },
    [clearRetryTimer]
  );

  useEffect(() => {
    return clearRetryTimer;
  }, [clearRetryTimer]);

  // Reset loading/retry state on source change and handle instant memory-cache hits
  useEffect(() => {
    clearRetryTimer();
    setHasError(false);
    setFallbackActive(false);
    setRetryAttempt(0);
    setUseBaseFallback(false);

    if (
      isImageLoaded(cloudinarySrc) ||
      isVariantImageLoaded(variantCacheKey) ||
      (imgRef.current?.complete && imgRef.current.naturalWidth > 0)
    ) {
      const loadedUrl = imgRef.current?.currentSrc || cloudinarySrc;
      markImageLoaded(loadedUrl);
      markVariantImageLoaded(variantCacheKey, loadedUrl);
      setIsLoaded(true);
    } else if (
      resolvedLoading === 'eager' &&
      imgRef.current?.complete &&
      imgRef.current.naturalWidth === 0
    ) {
      scheduleRetry(0);
      setIsLoaded(false);
    } else {
      setIsLoaded(false);
    }
  }, [cloudinarySrc, variantCacheKey, resolvedLoading, clearRetryTimer, scheduleRetry]);

  const activeSrcSet = useBaseFallback ? undefined : srcSet;
  const activeSizes = useBaseFallback ? undefined : resolvedSizes;
  const showSkeleton = !isLoaded && !hasError && !cachedFallbackSrc;
  const showCachedLayer = !isLoaded && !hasError && Boolean(cachedFallbackSrc);
  const hasPositionClass = /\b(absolute|fixed|sticky|relative)\b/.test(containerClassName);
  const isAbsoluteContainer = /\babsolute\b/.test(containerClassName);

  return (
    <div
      className={`${hasPositionClass ? '' : 'relative '}overflow-hidden bg-surface ${containerClassName}`}
      style={isAbsoluteContainer ? undefined : { aspectRatio: `${width}/${height}` }}
    >
      {showSkeleton && (
        <div className="absolute inset-0 flex items-center justify-center">
          <LoadingSkeleton className="w-full h-full" />
        </div>
      )}

      {showCachedLayer && cachedFallbackSrc && (
        <img
          src={cachedFallbackSrc}
          alt={fallbackActive ? alt : ''}
          aria-hidden={fallbackActive ? undefined : true}
          width={width}
          height={height}
          decoding="sync"
          className={`absolute inset-0 w-full h-full object-cover ${className}`}
        />
      )}

      {!fallbackActive && (
        <img
          key={`${cloudinarySrc}:${retryAttempt}:${useBaseFallback ? 1 : 0}`}
          ref={imgRef}
          src={cloudinarySrc}
          srcSet={activeSrcSet}
          sizes={activeSizes}
          alt={alt}
          width={width}
          height={height}
          loading={resolvedLoading}
          // @ts-expect-error: fetchpriority is not yet in React types
          fetchpriority={priority ? 'high' : 'auto'}
          decoding={priority ? 'sync' : 'async'}
          onLoad={(e) => {
            clearRetryTimer();
            const loadedUrl = e.currentTarget.currentSrc || cloudinarySrc;
            markImageLoaded(loadedUrl);
            markVariantImageLoaded(variantCacheKey, loadedUrl);
            setHasError(false);
            setFallbackActive(false);
            setIsLoaded(true);
            propOnLoad?.(e);
          }}
          onError={(e) => {
            if (retryAttempt < MAX_IMAGE_RETRIES) {
              scheduleRetry(retryAttempt);
              return;
            }
            if (cachedFallbackSrc) {
              setFallbackActive(true);
              return;
            }
            setHasError(true);
            propOnError?.(e);
          }}
          className={`absolute inset-0 w-full h-full object-cover ${
            cachedFallbackSrc ? 'transition-none' : 'transition-opacity duration-150'
          } ${isLoaded ? 'opacity-100' : 'opacity-0'} ${className}`}
          {...props}
        />
      )}

      {hasError && (
        <div className="absolute inset-0 bg-surface flex flex-col items-center justify-center text-black/60 font-semibold text-[10px] text-center p-4">
          <span className="text-xl mb-2">🖼️</span>
          Image Unavailable
        </div>
      )}
    </div>
  );
};
