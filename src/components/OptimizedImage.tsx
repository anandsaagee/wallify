import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LoadingSkeleton } from './LoadingSkeleton';
import {
  getBestCachedImageUrl,
  getResponsiveImageAttributes,
  isImageLoaded,
  markImageLoaded,
  type ImageVariant,
} from '../utils/imageUrl';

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
  onLoad: propOnLoad,
  onError: propOnError,
  ...props
}) => {
  const imgRef = useRef<HTMLImageElement>(null);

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

  const [isLoaded, setIsLoaded] = useState(() => isImageLoaded(cloudinarySrc));
  const [hasError, setHasError] = useState(false);

  const cachedFallbackSrc = useMemo(() => {
    if (isLoaded) return null;
    const best = getBestCachedImageUrl(src, { limit });
    return best && best !== cloudinarySrc ? best : null;
  }, [src, limit, isLoaded, cloudinarySrc]);

  // Reset loading state on source change and handle instant memory-cache hits
  useEffect(() => {
    setHasError(false);
    if (
      isImageLoaded(cloudinarySrc) ||
      (imgRef.current?.complete && imgRef.current.naturalWidth > 0)
    ) {
      markImageLoaded(imgRef.current?.currentSrc || cloudinarySrc);
      setIsLoaded(true);
    } else {
      setIsLoaded(false);
    }
  }, [cloudinarySrc]);

  const resolvedSizes = srcSet ? sizes ?? defaultSizes : undefined;
  const showSkeleton = !isLoaded && !hasError && !cachedFallbackSrc;
  const showCachedLayer = !isLoaded && !hasError && Boolean(cachedFallbackSrc);

  return (
    <div
      className={`relative overflow-hidden ${cachedFallbackSrc ? 'bg-surface' : 'bg-[#121212]'} ${containerClassName}`}
      style={{ aspectRatio: `${width}/${height}` }}
    >
      {showSkeleton && (
        <div className="absolute inset-0 flex items-center justify-center">
          <LoadingSkeleton className="w-full h-full" />
        </div>
      )}

      {showCachedLayer && cachedFallbackSrc && (
        <img
          src={cachedFallbackSrc}
          alt=""
          aria-hidden="true"
          width={width}
          height={height}
          decoding="sync"
          className={`absolute inset-0 w-full h-full object-cover ${className}`}
        />
      )}

      <img
        ref={imgRef}
        src={cloudinarySrc}
        srcSet={srcSet}
        sizes={resolvedSizes}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        // @ts-expect-error: fetchpriority is not yet in React types
        fetchpriority={priority ? 'high' : 'auto'}
        decoding={priority ? 'sync' : 'async'}
        onLoad={(e) => {
          markImageLoaded(e.currentTarget.currentSrc || cloudinarySrc);
          setIsLoaded(true);
          propOnLoad?.(e);
        }}
        onError={(e) => {
          setHasError(true);
          propOnError?.(e);
        }}
        className={`absolute inset-0 w-full h-full object-cover ${
          cachedFallbackSrc ? 'transition-none' : 'transition-opacity duration-150'
        } ${isLoaded ? 'opacity-100' : 'opacity-0'} ${className}`}
        {...props}
      />

      {hasError && (
        <div className="absolute inset-0 bg-surface flex flex-col items-center justify-center text-black/60 font-semibold text-[10px] text-center p-4">
          <span className="text-xl mb-2">🖼️</span>
          Image Unavailable
        </div>
      )}
    </div>
  );
};
