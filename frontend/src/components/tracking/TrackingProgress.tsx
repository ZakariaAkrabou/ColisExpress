import React from 'react';
import { Check, RotateCcw, XCircle } from 'lucide-react';
import type { Language, ParcelRecord } from '../../types/tracking.types';
import type { TranslationSet } from '../../translations/i18n';

interface TrackingProgressProps {
  parcel: ParcelRecord;
  lang: Language;
  t: TranslationSet;
}

export const TrackingProgress: React.FC<TrackingProgressProps> = ({
  parcel,
  lang,
  t,
}) => {
  if (parcel.isCancelled || parcel.isReturned) {
    const isCancelled = parcel.isCancelled;
    return (
      <div className="p-6 sm:p-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-[#001B5E] uppercase tracking-wider">
            {t.progressTitle}
          </h3>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full ${
              isCancelled
                ? 'text-[#D90429] bg-[#D90429]/10'
                : 'text-amber-700 bg-amber-500/15'
            }`}
          >
            {parcel.statusText[lang]}
          </span>
        </div>

        <div
          className={`rounded-2xl border p-5 flex items-center gap-4 ${
            isCancelled
              ? 'bg-[#D90429]/5 border-[#D90429]/25 text-[#D90429]'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              isCancelled ? 'bg-[#D90429]/10' : 'bg-amber-500/15'
            }`}
          >
            {isCancelled ? (
              <XCircle className="w-6 h-6" />
            ) : (
              <RotateCcw className="w-6 h-6" />
            )}
          </div>
          <div>
            <p className="font-bold text-sm sm:text-base">
              {parcel.statusText[lang]}
            </p>
            <p className="text-xs sm:text-sm opacity-90">
              {parcel.headline[lang]}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const totalSteps = t.steps.length;
  const clampedStep = Math.min(Math.max(parcel.stepIndex, 0), totalSteps - 1);
  const progressPercent =
    totalSteps > 1 ? (clampedStep / (totalSteps - 1)) * 100 : 0;

  return (
    <div className="p-6 sm:p-8">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-sm font-bold text-[#001B5E] uppercase tracking-wider">
          {t.progressTitle}
        </h3>
        <span className="text-xs font-bold text-[#001B5E] bg-[#001B5E]/8 px-3 py-1 rounded-full">
          {lang === 'fr'
            ? `Étape ${clampedStep + 1} sur ${totalSteps}`
            : `Step ${clampedStep + 1} of ${totalSteps}`}
        </span>
      </div>

      <div className="relative">
        <div className="hidden sm:block absolute top-5 left-0 right-0 h-1 bg-slate-100 rounded-full mx-8">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${
              parcel.isDelivered
                ? 'bg-[#007A3D]'
                : 'bg-gradient-to-r from-[#001B5E] to-[#D90429]'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-7 gap-4 sm:gap-2 relative z-10">
          {t.steps.map((stepLabel, idx) => {
            const isCompleted =
              idx < clampedStep || (idx === clampedStep && parcel.isDelivered);
            const isCurrent = idx === clampedStep && !parcel.isDelivered;

            let circleClasses =
              'bg-[#F4F6FA] text-slate-400 border-2 border-slate-200';
            let labelClasses = 'text-slate-400 font-medium';

            if (isCompleted) {
              circleClasses = parcel.isDelivered
                ? 'bg-[#007A3D] text-white border-2 border-[#007A3D] shadow-sm'
                : 'bg-[#001B5E] text-white border-2 border-[#001B5E] shadow-sm';
              labelClasses = 'text-[#001B5E] font-semibold';
            } else if (isCurrent) {
              circleClasses =
                'bg-white text-[#D90429] border-2 border-[#D90429] ring-4 ring-[#D90429]/15 shadow-sm';
              labelClasses = 'text-[#D90429] font-bold';
            }

            return (
              <div
                key={stepLabel}
                className="flex sm:flex-col items-center gap-3 sm:gap-2.5 sm:text-center"
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${circleClasses}`}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  ) : isCurrent ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D90429] animate-pulse" />
                  ) : (
                    <span className="text-xs font-bold">{idx + 1}</span>
                  )}
                </div>
                <span className={`text-xs sm:text-[13px] leading-tight ${labelClasses}`}>
                  {stepLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
