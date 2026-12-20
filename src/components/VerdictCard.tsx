import { AlertOctagon, AlertTriangle, ShieldCheck, X } from 'lucide-react';
import { SEVERITY_META, UI_TEXT } from '../data';
import type { Language, ScanRecord } from '../types';

interface VerdictCardProps {
  record: ScanRecord;
  lang: Language;
  onClose?: () => void;
  compact?: boolean;
}

export function formatTimestamp(iso: string, lang: Language): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(lang === 'mk' ? 'mk-MK' : 'en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function VerdictBadgeInline({
  verdict,
  lang,
}: {
  verdict: ScanRecord['verdict'];
  lang: Language;
}) {
  const t = UI_TEXT[lang];
  if (verdict === 'risky') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B42318] whitespace-nowrap shrink-0">
        <span aria-hidden="true">🔴</span>
        {t.verdictRisky}
      </span>
    );
  }
  if (verdict === 'warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B54708] whitespace-nowrap shrink-0">
        <span aria-hidden="true">🟡</span>
        {lang === 'mk' ? 'ПРЕДУПРЕДУВАЊЕ' : 'WARNING'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#067647] whitespace-nowrap shrink-0">
      <span aria-hidden="true">🟢</span>
      {lang === 'mk' ? 'БЕЗБЕДНО' : 'SAFE'}
    </span>
  );
}

export function VerdictCard({ record, lang, onClose }: VerdictCardProps) {
  const t = UI_TEXT[lang];

  const palette =
    record.verdict === 'risky'
      ? {
          bg: 'bg-[#FEF3F2]',
          border: 'border-[#FECDCA]',
          text: 'text-[#B42318]',
          icon: <AlertOctagon className="w-6 h-6 text-[#B42318] shrink-0" />,
          title: `🔴 ${t.verdictRisky}`,
        }
      : record.verdict === 'warning'
        ? {
            bg: 'bg-[#FFFAEB]',
            border: 'border-[#FEDF89]',
            text: 'text-[#B54708]',
            icon: <AlertTriangle className="w-6 h-6 text-[#B54708] shrink-0" />,
            title: `🟡 ${t.verdictWarning}`,
          }
        : {
            bg: 'bg-[#ECFDF3]',
            border: 'border-[#ABEFC6]',
            text: 'text-[#067647]',
            icon: <ShieldCheck className="w-6 h-6 text-[#067647] shrink-0" />,
            title: `🟢 ${t.verdictSafe}`,
          };

  const itemName = lang === 'mk' ? record.itemNameMk : record.itemNameEn;
  const sourceLabel = lang === 'mk' ? record.sourceLabelMk : record.sourceLabelEn;
  const note = lang === 'mk' ? record.notesMk : record.notesEn || record.notesMk;

  return (
    <article
      className={`rounded-2xl border ${palette.border} ${palette.bg} p-4 sm:p-5 space-y-4`}
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {palette.icon}
          <div className="min-w-0 space-y-1">
            <h3 className={`text-base sm:text-lg font-extrabold leading-tight ${palette.text}`}>
              {palette.title}
            </h3>
            <p className="text-base font-bold text-[#111C18] break-words">{itemName}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4B5D56] tabular-nums">
              <span>{sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTimestamp(record.timestamp, lang)}</span>
            </div>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="min-w-[40px] min-h-[40px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#4B5D56] hover:bg-black/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {record.directMatches.length > 0 && (
        <div className="rounded-xl bg-white/90 border border-[#FECDCA] p-3.5 space-y-2">
          <div className="text-xs font-bold text-[#B42318]">{t.directMatches}</div>
          <ul className="space-y-1.5">
            {record.directMatches.map((m) => (
              <li key={`d-${m.id}`} className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-[#111C18]">
                  {lang === 'mk' ? m.labelMk : m.labelEn}
                </span>
                <span className="text-xs font-semibold text-[#B42318] whitespace-nowrap">
                  {lang === 'mk' ? SEVERITY_META[m.severity].mk : SEVERITY_META[m.severity].en}
                  {m.via === 'both'
                    ? ' · AI + Keyword'
                    : m.via === 'keyword'
                      ? ' · Keyword'
                      : m.via === 'ai'
                        ? ' · AI'
                        : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {record.traceMatches.length > 0 && (
        <div className="rounded-xl bg-white/90 border border-[#FEDF89] p-3.5 space-y-2">
          <div className="text-xs font-bold text-[#B54708]">{t.traceMatches}</div>
          <ul className="space-y-1.5">
            {record.traceMatches.map((m) => (
              <li key={`t-${m.id}`} className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-[#111C18]">
                  {lang === 'mk' ? m.labelMk : m.labelEn}
                </span>
                <span className="text-xs font-semibold text-[#B54708] whitespace-nowrap">
                  {lang === 'mk' ? SEVERITY_META[m.severity].mk : SEVERITY_META[m.severity].en}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {record.directMatches.length === 0 && record.traceMatches.length === 0 && (
        <p className="text-sm font-medium text-[#111C18]">
          {record.missingData ? t.incompleteNote : t.noMatchesNote}
        </p>
      )}

      {note && (
        <p className="text-sm text-[#354640] leading-relaxed">{note}</p>
      )}

      {record.mayContainTraces && record.mayContainTraces.length > 0 && (
        <div className="pt-2 border-t border-black/10 text-xs text-[#354640]">
          <span className="font-bold text-[#B54708]">{t.traceMatches}: </span>
          {record.mayContainTraces.join(', ')}
        </div>
      )}

      {record.translatedIngredientsMk && (
        <div className="pt-2 border-t border-black/10 space-y-1">
          <div className="text-xs font-bold text-[#354640]">{t.translatedIngredients}</div>
          <p className="text-xs text-[#354640] leading-relaxed">{record.translatedIngredientsMk}</p>
        </div>
      )}

      {record.originalText && record.originalText !== record.translatedIngredientsMk && (
        <details className="pt-1 text-xs text-[#4B5D56]">
          <summary className="cursor-pointer font-semibold hover:text-[#111C18]">
            {t.originalTextLabel}
          </summary>
          <p className="mt-1.5 leading-relaxed font-mono text-[11px] bg-white/70 rounded-lg p-2.5 border border-black/5">
            {record.originalText}
          </p>
        </details>
      )}
    </article>
  );
}
