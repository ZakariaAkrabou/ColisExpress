import React from 'react';
import { Truck } from 'lucide-react';
import type { TranslationSet } from '../../translations/i18n';

interface TrackingLoaderProps {
  t: TranslationSet;
}

/** Shown while a No colis is being searched: truck crossing France → Maroc + result skeleton. */
export const TrackingLoader: React.FC<TrackingLoaderProps> = ({ t }) => (
  <div
    className="bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-200/80 overflow-hidden animate-fade-up"
    role="status"
    aria-live="polite"
  >
    <div className="h-1.5 w-full loader-bar" />

    <div className="p-6 sm:p-8">
      {/* Route animation */}
      <div className="flex items-center gap-3 mb-6">
        <span className="text-xs font-bold text-[#001B5E] shrink-0">🇫🇷 FR</span>
        <div className="relative flex-1 h-10">
          <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 border-t-2 border-dashed border-slate-200" />
          <div className="absolute top-1/2 -translate-y-1/2 truck-move">
            <div className="w-10 h-10 rounded-xl bg-[#001B5E] text-white flex items-center justify-center shadow-lg shadow-[#001B5E]/30">
              <Truck className="w-5 h-5" />
            </div>
          </div>
        </div>
        <span className="text-xs font-bold text-[#D90429] shrink-0">MA 🇲🇦</span>
      </div>

      <div className="text-center mb-7">
        <p className="text-lg font-bold text-[#001B5E]">{t.searchingTitle}</p>
        <p className="text-sm text-slate-500 mt-1">{t.searchingDesc}</p>
      </div>

      {/* Skeleton of the result card */}
      <div className="space-y-4" aria-hidden="true">
        <div className="flex items-center justify-between gap-4">
          <div className="h-6 w-40 rounded-lg skeleton" />
          <div className="h-7 w-28 rounded-full skeleton" />
        </div>
        <div className="h-4 w-3/4 rounded-lg skeleton" />
        <div className="grid grid-cols-7 gap-2 pt-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-2.5 rounded-full skeleton" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="h-24 rounded-2xl skeleton" />
          <div className="h-24 rounded-2xl skeleton" />
        </div>
      </div>
    </div>
  </div>
);
