import React, { memo } from 'react';
import { Instagram } from 'lucide-react';

export const Footer: React.FC = memo(() => {
  return (
    <footer className="w-full bg-surface border-t border-black/10 mt-auto">
      <div className="container mx-auto px-4 py-10 flex flex-col items-center justify-center gap-5">

        {/* Brand with logo */}
        <div className="flex items-center gap-3">
          <img
            src="/wallify-logo.jpg"
            alt="Wallify logo"
            width={36}
            height={36}
            loading="lazy"
            decoding="async"
            className="w-9 h-9 rounded-xl object-cover"
          />
          <h3 className="font-display text-2xl sm:text-3xl text-gray-900">
            WallifyStore<span className="text-primary">.</span>
          </h3>
        </div>

        <p className="font-body text-sm text-muted max-w-sm text-center leading-relaxed">
          Premium posters at unbeatable prices. Transform your walls today.
        </p>

        {/* SEO Content Block */}
        <div className="max-w-2xl text-center px-2">
          <p className="font-body text-xs text-muted leading-relaxed">
            Planning a room makeover with aesthetic movie posters for wall decor in your bedroom or hostel?
            At Wallify Store, we deliver museum-quality HD wall posters across Kerala and India — from iconic
            Malayalam movie posters and Mollywood prints starring Mohanlal and Mammootty to Anime, JDM cars,
            and custom posters on fade-resistant 300 GSM paper.
          </p>
        </div>

        {/* SEO Internal Links */}
        <nav
          aria-label="Category navigation"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 max-w-2xl px-4 font-body text-xs font-semibold text-muted"
        >
          <span className="text-gray-300">Explore:</span>
          <a href="/category/anime" className="hover:text-primary transition-colors hover:underline">Anime Posters</a>
          <span className="text-gray-300">•</span>
          <a href="/category/hollywood" className="hover:text-primary transition-colors hover:underline">Movie Posters for Wall</a>
          <span className="text-gray-300">•</span>
          <a href="/category/automotive" className="hover:text-primary transition-colors hover:underline">JDM &amp; Supercars</a>
          <span className="text-gray-300">•</span>
          <a href="/category/mollywood" className="hover:text-primary transition-colors hover:underline">Malayalam Movie &amp; Mollywood Posters</a>
          <span className="text-gray-300">•</span>
          <a href="/category/football" className="hover:text-primary transition-colors hover:underline">Football Art</a>
          <span className="text-gray-300">•</span>
          <a href="/category/quotes" className="hover:text-primary transition-colors hover:underline">Motivational Quotes</a>
        </nav>

        {/* Instagram */}
        <a
          href="https://www.instagram.com/wallifystore.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-5 py-3 rounded-full border border-black/10 bg-black/5 hover:bg-black/10 transition-colors group shadow-sm hover:shadow-md min-h-[44px]"
        >
          <Instagram size={18} className="text-muted group-hover:text-primary transition-colors" />
          <span className="font-body text-sm font-semibold text-muted group-hover:text-gray-900 transition-colors">
            @wallifystore.in
          </span>
        </a>

        {/* Legal & Store Policies */}
        <nav
          aria-label="Store policies and legal"
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 font-body text-xs font-semibold text-muted"
        >
          {[
            { href: '/content-policy#shipping-policy', label: 'Shipping Policy' },
            { href: '/content-policy#return-policy', label: 'Return & Replacement Policy' },
            { href: '/content-policy#cancellation-policy', label: 'Cancellation Policy' },
            { href: '/content-policy', label: 'Copyright & Content Policy' },
          ].map(({ href, label }) => (
            <a
              key={href}
              href={href}
              onClick={(e) => {
                e.preventDefault();
                window.history.pushState({}, '', href);
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              className="hover:text-primary transition-colors hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 rounded-sm"
            >
              {label}
            </a>
          ))}
        </nav>

        <p className="font-body text-xs text-gray-400 text-center">
          © {new Date().getFullYear()} WallifyStore. All rights reserved.
        </p>
      </div>
    </footer>
  );
});

Footer.displayName = 'Footer';
