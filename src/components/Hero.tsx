import React, { lazy, Suspense } from 'react';
import { isSaleActive, SALE } from '../utils/sale';
import { trackMetaContact } from '../utils/metaPixel';
import { PosterSearchBar, type PosterSearchBarProps } from './PosterSearchBar';

const SaleBanner = lazy(() =>
  import('./SaleBanner').then((m) => ({ default: m.SaleBanner }))
);

// ── Stable live-stats helpers ─────────────────────────────────────────────────
function seedRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

function getWeeklyOrders(): number {
  const daySeed = new Date().getDate();
  return Math.floor(seedRandom(daySeed + 100) * 58) + 42;
}

function getLiveOrdering(weekly: number): number {
  const max = weekly - 5;
  const min = Math.max(10, Math.floor(weekly * 0.3));
  const hourSeed = new Date().getHours();
  return Math.floor(seedRandom(hourSeed) * (max - min + 1)) + min;
}

// ── Live Stats Widget ─────────────────────────────────────────────────────────
const LiveStats: React.FC = () => {
  const weekly = getWeeklyOrders();
  const live = getLiveOrdering(weekly);

  return (
    <div className="flex items-center gap-2 justify-center flex-wrap">
      <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-3 py-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-green-600 animate-pulseDot shrink-0" />
        <span className="text-xs font-body font-semibold text-green-800 uppercase tracking-wider">
          {String(live).padStart(2, '0')} ordering now
        </span>
      </div>
      <div className="flex items-center gap-2 bg-black/[0.04] border border-black/10 rounded-xl px-3 py-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-gray-500 shrink-0" />
        <span className="text-xs font-body font-semibold text-gray-700 uppercase tracking-wider">
          {String(weekly).padStart(2, '0')} this week
        </span>
      </div>
    </div>
  );
};

// ── Hero ──────────────────────────────────────────────────────────────────────
export const Hero: React.FC<{
  onShopNow: () => void;
  onExplore: () => void;
  isMainH1?: boolean;
  searchBarProps?: PosterSearchBarProps;
}> = ({ onShopNow, onExplore, isMainH1 = true, searchBarProps }) => {
  return (
    <section
      className="relative z-20 bg-white border-b border-black/[0.06] flex items-center justify-center"
      style={{
        paddingLeft: 'max(16px, env(safe-area-inset-left))',
        paddingRight: 'max(16px, env(safe-area-inset-right))',
        paddingTop: 'max(76px, calc(env(safe-area-inset-top) + 64px))',
        paddingBottom: '20px',
      }}
    >
      <div className="relative z-10 text-center w-full max-w-lg mx-auto flex flex-col items-center gap-2.5 sm:gap-3">
        {/* Anniversary Sale modal — lazy-loaded only when active */}
        {isSaleActive() && (
          <Suspense fallback={null}>
            <SaleBanner onShopNow={onShopNow} />
          </Suspense>
        )}

        {isMainH1 ? (
          <h1
            className="font-display text-black leading-none tracking-tight text-center w-full"
            style={{ fontSize: 'clamp(32px, 6.5vw, 52px)' }}
          >
            WallifyStore<span className="text-primary">.</span>
          </h1>
        ) : (
          <h2
            className="font-display text-black leading-none tracking-tight text-center w-full"
            style={{ fontSize: 'clamp(32px, 6.5vw, 52px)' }}
          >
            WallifyStore<span className="text-primary">.</span>
          </h2>
        )}

        <p className="font-body text-sm sm:text-base font-semibold text-gray-800 tracking-tight">
          6500+ posters delivered
        </p>

        <LiveStats />

        {/* Search bar in Hero — searches across all 1,850+ posters */}
        {searchBarProps && (
          <PosterSearchBar {...searchBarProps} inputId="hero-poster-search" className="pt-0.5" />
        )}

        {/* Persistent sale pill — always visible during sale */}
        {isSaleActive() && (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-red-500/30 bg-red-50 text-xs font-body font-bold text-red-700 uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulseDot shrink-0" />
            🎉 {SALE.discountPct}% OFF + Free Delivery — Anniversary Sale
          </div>
        )}

        {/* CTA Buttons */}
        <div className="flex gap-2.5 w-full max-w-[300px] sm:max-w-none sm:w-auto pt-0.5">
          <button
            onClick={onShopNow}
            className="font-body flex-1 sm:flex-none sm:w-auto px-6 py-2.5 min-h-[44px] bg-primary text-black font-bold text-sm rounded-full transition-all duration-200 active:scale-95 hover:brightness-110 shadow-sm shadow-primary/25"
          >
            Shop Posters
          </button>
          <button
            onClick={onExplore}
            className="font-body flex-1 sm:flex-none sm:w-auto px-6 py-2.5 min-h-[44px] font-semibold text-gray-900 rounded-full border border-black/15 bg-black/[0.04] hover:bg-black/10 active:scale-95 transition-all duration-200 text-sm"
          >
            Explore
          </button>
        </div>

        {/* WhatsApp Custom Order CTA */}
        <a
          href="https://wa.me/917736497186?text=Hi!%20I%27d%20like%20to%20customize%20my%20own%20poster%20or%20car%20frame%20%F0%9F%9A%97%F0%9F%96%BC%EF%B8%8F"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackMetaContact('hero_custom_poster_whatsapp')}
          className="flex items-center gap-2.5 px-4 py-2 rounded-xl border border-[#25D366]/35 bg-[#25D366]/10 hover:bg-[#25D366]/15 active:scale-95 transition-all duration-200 w-full max-w-[300px] sm:max-w-[320px]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-6 h-6 shrink-0" aria-hidden="true">
            <circle cx="24" cy="24" r="24" fill="#25D366" />
            <path fill="#fff" d="M34.6 13.4A14.9 14.9 0 0 0 24 9C16.3 9 10 15.3 10 23c0 2.5.7 4.9 1.9 7L10 39l9.3-1.9a15 15 0 0 0 4.7.8C31.7 38 38 31.7 38 24c0-4-1.6-7.8-3.4-10.6zM24 35.7c-2.1 0-4.2-.6-6-1.6l-.4-.3-4.4.9.9-4.3-.3-.5A12.1 12.1 0 0 1 12 23c0-6.6 5.4-12 12-12 3.2 0 6.2 1.2 8.5 3.5A11.9 11.9 0 0 1 36 23c0 6.6-5.4 12-12 12zm6.6-9c-.4-.2-2.1-1-2.4-1.1-.3-.1-.6-.2-.8.2-.3.4-1 1.1-1.2 1.3-.2.2-.5.3-.9.1-.4-.2-1.7-.6-3.2-2-1.2-1-2-2.3-2.2-2.7-.2-.4 0-.6.2-.8l.6-.7c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6-.1-.2-.8-2-1.1-2.7-.3-.7-.6-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.4-1.2 1.2-1.2 2.9s1.2 3.3 1.4 3.5c.2.2 2.4 3.7 5.8 5.1.8.4 1.4.6 1.9.7.8.3 1.5.2 2.1.1.6-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6z" />
          </svg>
          <div className="flex flex-col text-left">
            <span className="font-body text-[#15803d] font-semibold text-xs">
              Customize your poster or frame
            </span>
            <span className="font-body text-[11px] text-[#166534] font-medium">
              Posters Free · Frames from ₹349
            </span>
          </div>
        </a>

        {/* Trust indicators */}
        <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs font-body font-semibold text-gray-700 uppercase tracking-wider">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-px bg-black/25" />Free Posters
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-px bg-black/25" />Premium Quality
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-px bg-black/25" />Fast Delivery
          </span>
        </div>
      </div>
    </section>
  );
};
