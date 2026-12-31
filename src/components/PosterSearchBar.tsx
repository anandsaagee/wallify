import React, { memo, useState, useRef, useEffect, useCallback } from 'react';
import { Search, X } from 'lucide-react';
import { getImageUrl, isImageLoaded, markImageLoaded, CLOUDINARY_WIDTHS } from '../utils/imageUrl';
import { FALLBACK_IMAGE } from '../data/config';
import type { SearchSuggestion } from '../utils/productSearch';

function resolveSuggestionImageUrl(src: string, isAutomotive: boolean): string {
  const thumbUrl = getImageUrl(src, { width: CLOUDINARY_WIDTHS.thumb, limit: isAutomotive });
  if (isImageLoaded(thumbUrl)) return thumbUrl;
  const listingUrl = getImageUrl(src, { width: CLOUDINARY_WIDTHS.listing, limit: isAutomotive });
  if (isImageLoaded(listingUrl)) return listingUrl;
  return getImageUrl(src, { width: CLOUDINARY_WIDTHS.micro, limit: isAutomotive });
}

const SuggestionThumbnail: React.FC<{ src: string; isAutomotive: boolean; alt?: string }> = memo(
  ({ src, isAutomotive, alt = '' }) => {
    const imgRef = useRef<HTMLImageElement>(null);
    const [imgSrc, setImgSrc] = useState(() => resolveSuggestionImageUrl(src, isAutomotive));
    const [loaded, setLoaded] = useState(() => isImageLoaded(imgSrc));

    useEffect(() => {
      const nextUrl = resolveSuggestionImageUrl(src, isAutomotive);
      setImgSrc(nextUrl);
      if (isImageLoaded(nextUrl) || (imgRef.current?.complete && imgRef.current.naturalWidth > 0)) {
        markImageLoaded(imgRef.current?.currentSrc || nextUrl);
        setLoaded(true);
      } else {
        setLoaded(false);
      }
    }, [src, isAutomotive]);

    return (
      <div className="w-10 shrink-0 aspect-[3/4] rounded-lg overflow-hidden bg-black/5 border border-black/[0.06] relative">
        {!loaded && <div className="absolute inset-0 bg-black/[0.06] animate-pulse" aria-hidden="true" />}
        <img
          ref={imgRef}
          src={imgSrc}
          alt={alt}
          width={40}
          height={53}
          loading="eager"
          decoding="async"
          onLoad={(e) => {
            markImageLoaded(e.currentTarget.currentSrc || imgSrc);
            setLoaded(true);
          }}
          onError={() => {
            if (imgSrc !== FALLBACK_IMAGE) {
              setImgSrc(FALLBACK_IMAGE);
            }
            setLoaded(true);
          }}
          className={`w-full h-full object-cover transition-opacity duration-150 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
    );
  }
);

SuggestionThumbnail.displayName = 'SuggestionThumbnail';

export interface PosterSearchBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  suggestions: readonly SearchSuggestion[];
  totalMatches?: number;
  onSelectSuggestion: (suggestion: SearchSuggestion) => void;
  onSubmitSearch: () => void;
  onFocusSearch?: () => void;
  placeholder?: string;
  inputId?: string;
  className?: string;
}

export const PosterSearchBar: React.FC<PosterSearchBarProps> = memo(({
  searchQuery,
  onSearchChange,
  onClearSearch,
  suggestions,
  totalMatches,
  onSelectSuggestion,
  onSubmitSearch,
  onFocusSearch,
  placeholder = 'Search 1,850+ posters (anime, cars, movies, quotes...)',
  inputId = 'poster-search',
  className = '',
}) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, []);

  const handlePick = useCallback(
    (suggestion: SearchSuggestion) => {
      setShowSuggestions(false);
      setActiveSuggestion(-1);
      inputRef.current?.blur();
      onSelectSuggestion(suggestion);
    },
    [onSelectSuggestion]
  );

  const handleSubmit = useCallback(() => {
    setShowSuggestions(false);
    setActiveSuggestion(-1);
    inputRef.current?.blur();
    onSubmitSearch();
  }, [onSubmitSearch]);

  return (
    <div className={`w-full text-left ${className}`} ref={containerRef}>
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-black/55 pointer-events-none" />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          placeholder={placeholder}
          value={searchQuery}
          autoComplete="off"
          aria-label="Search posters"
          onChange={(e) => {
            onSearchChange(e.target.value);
            setShowSuggestions(true);
            setActiveSuggestion(-1);
          }}
          onFocus={() => {
            onFocusSearch?.();
            if (searchQuery.trim().length >= 2) setShowSuggestions(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setShowSuggestions(false);
              setActiveSuggestion(-1);
              return;
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (showSuggestions && activeSuggestion >= 0 && suggestions[activeSuggestion]) {
                handlePick(suggestions[activeSuggestion]);
              } else {
                handleSubmit();
              }
              return;
            }
            if (!showSuggestions || suggestions.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveSuggestion((prev) => Math.max(prev - 1, -1));
            }
          }}
          className="w-full pl-10 pr-24 py-3 text-sm font-body rounded-2xl bg-black/[0.04] border border-black/15 text-black placeholder:text-black/45 focus:bg-white focus:border-primary focus:ring-2 focus:ring-primary/25 outline-none transition-all"
        />

        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                onClearSearch();
                setShowSuggestions(false);
                setActiveSuggestion(-1);
                inputRef.current?.focus();
              }}
              className="p-2 rounded-xl hover:bg-black/5 transition-colors"
              aria-label="Clear search"
            >
              <X className="w-4 h-4 text-black/55" />
            </button>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            className="px-3 py-1.5 rounded-xl bg-primary text-black font-body font-bold text-xs hover:brightness-105 active:scale-95 transition-all"
            aria-label="Search posters"
          >
            Search
          </button>
        </div>

        {/* Autocomplete Suggestions Dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div
            role="listbox"
            aria-label="Search suggestions"
            className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-black/10 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.14)] overflow-y-auto max-h-[55vh] overscroll-contain"
          >
            <p className="px-3.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-widest text-black/45">
              Matching Posters
            </p>
            {suggestions.map((s, i) => (
              <button
                key={s.product.id}
                type="button"
                role="option"
                aria-selected={i === activeSuggestion}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handlePick(s)}
                className={`w-full flex items-center gap-3 px-3.5 py-2 text-left transition-colors ${
                  i === activeSuggestion
                    ? 'bg-primary/15 text-black'
                    : 'hover:bg-black/[0.04] text-black/85'
                }`}
              >
                <SuggestionThumbnail
                  key={s.product.id}
                  src={s.product.image}
                  isAutomotive={s.product.category === 'Automotive'}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate leading-tight">{s.displayTitle}</p>
                  <p className="text-[11px] text-black/50 font-medium truncate">
                    {s.product.category} · {s.idCode}
                  </p>
                </div>
                <Search className="w-3.5 h-3.5 text-black/25 shrink-0" />
              </button>
            ))}
            {typeof totalMatches === 'number' && totalMatches > suggestions.length && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleSubmit}
                className="w-full px-3.5 py-2.5 text-xs font-bold text-black bg-black/[0.03] hover:bg-primary/15 border-t border-black/[0.06] text-center transition-colors"
              >
                View all {totalMatches} matching posters →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

PosterSearchBar.displayName = 'PosterSearchBar';
