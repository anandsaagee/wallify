import React, { memo, useState, useEffect } from 'react';
import { ShoppingBag, Instagram } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { trackMetaContact } from '../utils/metaPixel';

type View = 'store' | 'checkout';

interface HeaderProps {
  setView: (view: View) => void;
}

export const Header: React.FC<HeaderProps> = memo(({ setView }) => {
  const [scrolled, setScrolled] = useState(false);
  const { totals } = useCart();

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 20);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-black/10 shadow-sm'
          : 'bg-white/95 backdrop-blur-sm border-b border-black/[0.05]'
      }`}
      style={{
        paddingTop:    `max(${scrolled ? '8px' : '10px'}, env(safe-area-inset-top))`,
        paddingBottom: scrolled ? '8px' : '10px',
        paddingLeft:   'env(safe-area-inset-left)',
        paddingRight:  'env(safe-area-inset-right)',
      }}
    >
      <div className="w-full max-w-screen-xl mx-auto px-3 sm:px-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">

        {/* Left: Green WhatsApp logo & Instagram */}
        <div className="justify-self-start flex items-center gap-1 sm:gap-1.5">
          <a
            href="https://wa.me/917736497186?text=Hi!%20I%27d%20like%20to%20customize%20my%20own%20poster%20or%20car%20frame%20%F0%9F%9A%97%F0%9F%96%BC%EF%B8%8F"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackMetaContact('header_whatsapp')}
            className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-[#25D366]/10 active:scale-95 transition-all duration-200"
            aria-label="Chat on WhatsApp"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-6 h-6 shrink-0" aria-hidden="true">
              <circle cx="24" cy="24" r="24" fill="#25D366" />
              <path fill="#fff" d="M34.6 13.4A14.9 14.9 0 0 0 24 9C16.3 9 10 15.3 10 23c0 2.5.7 4.9 1.9 7L10 39l9.3-1.9a15 15 0 0 0 4.7.8C31.7 38 38 31.7 38 24c0-4-1.6-7.8-3.4-10.6zM24 35.7c-2.1 0-4.2-.6-6-1.6l-.4-.3-4.4.9.9-4.3-.3-.5A12.1 12.1 0 0 1 12 23c0-6.6 5.4-12 12-12 3.2 0 6.2 1.2 8.5 3.5A11.9 11.9 0 0 1 36 23c0 6.6-5.4 12-12 12zm6.6-9c-.4-.2-2.1-1-2.4-1.1-.3-.1-.6-.2-.8.2-.3.4-1 1.1-1.2 1.3-.2.2-.5.3-.9.1-.4-.2-1.7-.6-3.2-2-1.2-1-2-2.3-2.2-2.7-.2-.4 0-.6.2-.8l.6-.7c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6-.1-.2-.8-2-1.1-2.7-.3-.7-.6-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.4-1.2 1.2-1.2 2.9s1.2 3.3 1.4 3.5c.2.2 2.4 3.7 5.8 5.1.8.4 1.4.6 1.9.7.8.3 1.5.2 2.1.1.6-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6z" />
            </svg>
          </a>
          <a
            href="https://www.instagram.com/wallifystore.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-black/5 transition-colors duration-200 text-gray-700 hover:text-primary"
            aria-label="Follow on Instagram"
          >
            <Instagram size={20} />
          </a>
        </div>

        {/* Center: Brand — logo + DM Serif Display name */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setView('store');
          }}
          aria-label="Go to store homepage"
          className="justify-self-center flex items-center gap-1.5 sm:gap-2 hover:opacity-80 transition-opacity duration-150 no-underline min-w-0"
        >
          <img
            src="/wallify-logo.jpg"
            alt="Wallify Store logo"
            width={36}
            height={36}
            decoding="async"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover shadow-sm shrink-0"
          />
          <span
            className="font-display text-gray-900 whitespace-nowrap leading-none"
            style={{ fontSize: 'clamp(18px, 4.2vw, 28px)' }}
          >
            WallifyStore<span className="text-primary">.</span>
          </span>
        </a>

        {/* Right: Cart */}
        <button
          onClick={() => setView('checkout')}
          aria-label={`View cart — ${totals.totalPaidItems} items, ₹${totals.finalTotal}`}
          className="justify-self-end group relative flex items-center gap-2 bg-black/5 border border-black/10 rounded-2xl px-3 sm:px-4 min-h-[44px] hover:bg-black/10 transition-all duration-200 active:scale-95"
        >
          <div className="relative">
            <ShoppingBag size={18} className="text-gray-800 group-hover:text-primary transition-colors duration-200" />
            {totals.totalPaidItems > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-primary text-black text-[9px] font-body font-black w-4 h-4 rounded-full flex items-center justify-center">
                {totals.totalPaidItems > 99 ? '99+' : totals.totalPaidItems}
              </span>
            )}
          </div>
          <div className="hidden sm:block text-left">
            <p className="font-body text-[8px] font-bold uppercase tracking-widest text-gray-500 leading-none">Bag</p>
            <p className="font-body text-xs font-bold text-gray-900 mt-0.5 group-hover:text-primary transition-colors duration-200">
              ₹{totals.finalTotal}
            </p>
          </div>
        </button>
      </div>
    </header>
  );
});

Header.displayName = 'Header';
