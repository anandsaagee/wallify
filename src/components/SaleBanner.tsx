import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { isSaleActive, SALE } from '../utils/sale';
import anniversaryImg from '../assets/anniversary-sale.jpg';

const SESSION_KEY = 'wallify_sale_modal_seen_v1';

function hasSeenSalePopup(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markSalePopupSeen(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_KEY, '1');
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export const SaleBanner: React.FC<{ onShopNow?: () => void }> = ({ onShopNow }) => {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isSaleActive() || hasSeenSalePopup()) return;
    const t = setTimeout(() => {
      markSalePopupSeen();
      setMounted(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    }, 800);
    return () => clearTimeout(t);
  }, []);

  const dismiss = () => {
    markSalePopupSeen();
    setVisible(false);
    setTimeout(() => setMounted(false), 350);
  };

  const handleShopNow = () => { dismiss(); onShopNow?.(); };

  if (!mounted) return null;

  // ── Portal renders directly into document.body — escapes all overflow/z-index traps ──
  return createPortal(
    <>
      <style>{`
        @keyframes saleNotifIn {
          0%   { opacity:0; transform:translateY(-18px) scale(0.96); }
          100% { opacity:1; transform:translateY(0) scale(1); }
        }
        @keyframes saleNotifOut {
          to { opacity:0; transform:translateY(-14px) scale(0.97); }
        }
        @keyframes shimmerGold {
          0%   { background-position:-200% center; }
          100% { background-position: 200% center; }
        }
        .sale-notif-in  { animation:saleNotifIn  .34s cubic-bezier(.22,1,.36,1) forwards; }
        .sale-notif-out { animation:saleNotifOut .24s ease forwards; }
        .shimmer-gold {
          background:linear-gradient(90deg,#f59e0b 0%,#fef3c7 35%,#d97706 65%,#fef3c7 100%);
          background-size:200% auto;
          -webkit-background-clip:text; background-clip:text;
          -webkit-text-fill-color:transparent;
          animation:shimmerGold 2.8s linear infinite;
        }
      `}</style>

      {/* Non-blocking top notification wrapper */}
      <div
        style={{
          position: 'fixed',
          top: 'max(68px, calc(env(safe-area-inset-top) + 66px))',
          left: 0,
          right: 0,
          zIndex: 60,
          display: 'flex',
          justifyContent: 'center',
          padding: '0 12px',
          pointerEvents: 'none',
        }}
      >
        <div
          role="status"
          aria-live="polite"
          className={visible ? 'sale-notif-in' : 'sale-notif-out'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            maxWidth: 360,
            padding: '7px 8px',
            borderRadius: 12,
            background: 'linear-gradient(135deg,#1b0303,#2b0606)',
            border: '1px solid rgba(255,255,255,0.16)',
            boxShadow: '0 10px 28px rgba(0,0,0,0.34)',
            pointerEvents: visible ? 'auto' : 'none',
          }}
        >
          <img
            src={anniversaryImg}
            alt="1st Anniversary Sale"
            width={36}
            height={36}
            decoding="async"
            draggable={false}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              objectFit: 'cover',
              flexShrink: 0,
              border: '1px solid rgba(255,255,255,0.18)',
            }}
          />

          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, lineHeight: 1.15 }}>
              <span className="shimmer-gold" style={{ fontWeight: 900, fontSize: 11 }}>
                1st Anniversary Sale
              </span>
            </p>
            <p
              style={{
                margin: '2px 0 0',
                fontSize: 9.5,
                fontWeight: 600,
                lineHeight: 1.2,
                color: 'rgba(255,255,255,0.8)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {SALE.discountPct}% off + Free delivery · Auto
            </p>
          </div>

          <button
            onClick={handleShopNow}
            style={{
              flexShrink: 0,
              padding: '5px 9px',
              borderRadius: 7,
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'linear-gradient(135deg,#b91c1c 0%,#dc2626 60%,#be123c 100%)',
              color: '#fff',
              fontWeight: 900,
              fontSize: 9.5,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            Shop →
          </button>

          <button
            aria-label="Close"
            onClick={dismiss}
            style={{
              flexShrink: 0,
              width: 20,
              height: 20,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff',
              fontWeight: 800,
              fontSize: 9,
              lineHeight: 1,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✕
          </button>
        </div>
      </div>
    </>,
    document.body
  );
};
