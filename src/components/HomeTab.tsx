import { ArrowRight, QrCode, ScanBarcode, ShieldAlert, Trash2 } from 'lucide-react';
import { SEVERITY_META, UI_TEXT } from '../data';
import type { Language, ScanRecord, Severity, UserProfile } from '../types';
import { getActiveAllergenSummary } from '../utils/allergenEngine';
import { formatTimestamp, VerdictBadgeInline } from './VerdictCard';

interface HomeTabProps {
  user: UserProfile;
  lang: Language;
  scans: ScanRecord[];
  onScanClick: () => void;
  onEditPassport: () => void;
  onOpenQr: () => void;
  onSelectScan: (record: ScanRecord) => void;
  onClearHistory: () => void;
}

function severityTagClasses(severity: Severity): string {
  switch (severity) {
    case 'critical':
      return 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]';
    case 'allergy':
      return 'bg-[#FFF4ED] border-[#F9DBAF] text-[#B93815]';
    case 'intolerance':
      return 'bg-[#FFFAEB] border-[#FEDF89] text-[#B54708]';
    default:
      return 'bg-[#F2F6F4] border-[#D8E2DD] text-[#354640]';
  }
}

export function HomeTab({
  user,
  lang,
  scans,
  onScanClick,
  onEditPassport,
  onOpenQr,
  onSelectScan,
  onClearHistory,
}: HomeTabProps) {
  const t = UI_TEXT[lang];
  const activeAllergens = getActiveAllergenSummary(user.passport);
  const firstName = user.name.split(' ')[0] || user.name;

  return (
    <div className="space-y-5">
      {/* Non-dismissible safety disclaimer */}
      <div
        role="note"
        className="rounded-2xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3.5 flex items-start gap-3"
      >
        <ShieldAlert className="w-5 h-5 text-[#B54708] shrink-0 mt-0.5" />
        <p className="text-xs sm:text-[13px] font-semibold text-[#7A2E0E] leading-relaxed">
          {t.disclaimer}
        </p>
      </div>

      {/* Main desktop 2-column split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Greeting + Big Scan CTA */}
          <section className="rounded-3xl bg-white border border-[#E2E8E5] p-5 sm:p-6 space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111C18] text-balance">
                {t.greetingMorning}, {firstName}
              </h1>
              <p className="text-sm text-[#4B5D56]">{t.homeSub}</p>
            </div>

            <button
              type="button"
              onClick={onScanClick}
              className="w-full min-h-[68px] rounded-2xl bg-[#0B6B53] hover:bg-[#095542] active:scale-[0.99] text-white px-5 py-4 flex items-center justify-between gap-4 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ScanBarcode className="w-6 h-6" />
                </div>
                <div className="text-left">
                  <div className="text-lg font-extrabold leading-tight">{t.scanCta}</div>
                  <div className="text-xs text-white/85 mt-0.5">{t.scanCtaSub}</div>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenQr}
                className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8E5] bg-[#F6F8F7] hover:bg-[#EBF0EE] text-[#111C18] text-xs sm:text-sm font-bold px-3.5 flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-4 h-4 text-[#0B6B53] shrink-0" />
                {t.showWaiterQr}
              </button>
              <button
                type="button"
                onClick={onEditPassport}
                className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8E5] bg-white hover:bg-[#F6F8F7] text-[#111C18] text-xs sm:text-sm font-bold px-3.5 flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.editPassport}
              </button>
            </div>
          </section>

          {/* Active allergen summary badges */}
          <section className="rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#111C18]">
                {t.activeAllergens}
              </h2>
              <span className="text-xs font-medium text-[#4B5D56] tabular-nums">
                {activeAllergens.length}
              </span>
            </div>

            {activeAllergens.length === 0 ? (
              <p className="text-sm text-[#4B5D56]">{t.noAllergensYet}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeAllergens.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={onEditPassport}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-opacity hover:opacity-85 cursor-pointer ${severityTagClasses(
                      item.severity
                    )}`}
                  >
                    <span>{lang === 'mk' ? item.mk : item.en}</span>
                    <span aria-hidden="true" className="opacity-50">·</span>
                    <span className="font-medium">
                      {lang === 'mk'
                        ? SEVERITY_META[item.severity].shortMk
                        : SEVERITY_META[item.severity].shortEn}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Recent scans list */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111C18]">{t.recentScans}</h2>
            {scans.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="min-h-[36px] px-2 text-xs font-semibold text-[#4B5D56] hover:text-[#B42318] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.clearHistory}
              </button>
            )}
          </div>

          {scans.length === 0 ? (
            <div className="py-8 px-4 rounded-xl bg-[#F6F8F7] text-center space-y-2">
              <p className="text-sm text-[#4B5D56]">{t.noScansYet}</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E8EEEC]">
              {scans.slice(0, 8).map((scan) => (
                <li key={scan.id}>
                  <button
                    type="button"
                    onClick={() => onSelectScan(scan)}
                    className="w-full min-h-[60px] py-3 text-left flex items-start justify-between gap-3 hover:bg-[#F6F8F7] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-bold text-[#111C18] truncate">
                        {lang === 'mk' ? scan.itemNameMk : scan.itemNameEn}
                      </div>
                      <div className="text-xs text-[#4B5D56] tabular-nums truncate">
                        {lang === 'mk' ? scan.sourceLabelMk : scan.sourceLabelEn} ·{' '}
                        {formatTimestamp(scan.timestamp, lang)}
                      </div>
                    </div>
                    <VerdictBadgeInline verdict={scan.verdict} lang={lang} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
