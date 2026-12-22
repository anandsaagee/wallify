import React, { memo } from 'react';
import { BULK_OFFERS } from '../data/config';
import { Gift } from 'lucide-react';

export const BulkOffers: React.FC = memo(() => {
  return (
    <div className="px-4 py-4" id="offers">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs font-black text-primary uppercase tracking-widest">
            Bulk Offers
          </span>
          <div className="h-[1px] flex-1 bg-black/10" />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
          {BULK_OFFERS.map((offer) => (
            <div
              key={offer.buy}
              className="shrink-0 bg-black/[0.03] border border-black/[0.08] rounded-xl p-3 sm:p-3.5 flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4 text-primary" />
              </div>
              <div className="whitespace-nowrap">
                <p className="text-xs sm:text-sm font-black text-gray-900">
                  Buy {offer.buy}{' '}
                  <span className="text-primary">+ Get {offer.getFree} Free</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

BulkOffers.displayName = 'BulkOffers';
