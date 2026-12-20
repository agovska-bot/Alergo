import { ArrowRight, MapPin } from 'lucide-react';
import { B2B_PLANS, DIRECTORY_VENUES, UI_TEXT } from '../data';
import type { Language } from '../types';

interface DirectoryTabProps {
  lang: Language;
  onOpenVenueMenu: (menuVenueId: string) => void;
}

export function DirectoryTab({ lang, onOpenVenueMenu }: DirectoryTabProps) {
  const t = UI_TEXT[lang];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#111C18]">
          {t.directoryTitle}
        </h1>
        <p className="text-sm text-[#4B5D56]">{t.directorySub}</p>
      </div>

      {/* 3 demo Skopje venues */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {DIRECTORY_VENUES.map((venue) => (
          <article
            key={venue.id}
            className="rounded-2xl bg-white border border-[#E2E8E5] p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#4B5D56] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0B6B53] shrink-0" />
                <span>{lang === 'mk' ? venue.areaMk : venue.areaEn}</span>
              </div>
              <h2 className="text-base font-extrabold text-[#111C18]">
                {lang === 'mk' ? venue.nameMk : venue.nameEn}
              </h2>
              <p className="text-xs text-[#4B5D56]">
                {lang === 'mk' ? venue.cuisineMk : venue.cuisineEn} ·{' '}
                {lang === 'mk' ? venue.protocolMk : venue.protocolEn}
              </p>
              <p className="text-xs text-[#6A7D75]">{venue.address}</p>
            </div>

            {venue.menuVenueId ? (
              <button
                type="button"
                onClick={() => onOpenVenueMenu(venue.menuVenueId!)}
                className="w-full min-h-[44px] rounded-xl bg-[#0B6B53]/10 hover:bg-[#0B6B53]/15 text-[#0B6B53] text-xs font-bold px-3.5 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.openMenuBtn}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="min-h-[44px] rounded-xl bg-[#F6F8F7] border border-[#E8EEEC] text-xs font-medium text-[#4B5D56] px-3.5 flex items-center justify-center text-center">
                {lang === 'mk' ? 'Информации на лице место' : 'In-store allergen sheet'}
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Compact B2B pricing preview */}
      <section className="rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-[#111C18]">{t.b2bTitle}</h2>
          <span className="text-xs text-[#4B5D56]">{t.b2bSub}</span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {B2B_PLANS.map((plan) => (
            <div
              key={plan.labelEn}
              className="rounded-xl bg-[#F6F8F7] border border-[#E8EEEC] px-3.5 py-3 flex flex-col gap-0.5"
            >
              <span className="text-xs font-medium text-[#4B5D56]">
                {lang === 'mk' ? plan.labelMk : plan.labelEn}
              </span>
              <span className="text-base font-extrabold text-[#111C18] tabular-nums">
                {lang === 'mk' ? plan.priceMk : plan.priceEn}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
