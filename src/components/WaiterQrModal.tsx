import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, X } from 'lucide-react';
import { SEVERITY_META, UI_TEXT } from '../data';
import type { Language, UserProfile } from '../types';
import { getActiveAllergenSummary } from '../utils/allergenEngine';

interface WaiterQrModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile;
  lang: Language;
}

export function WaiterQrModal({ open, onClose, user, lang }: WaiterQrModalProps) {
  const t = UI_TEXT[lang];
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const active = getActiveAllergenSummary(user.passport);

  useEffect(() => {
    if (!open) return;

    const lines = [
      `AllergoPass / АлергоПас`,
      `Name / Име: ${user.name}`,
      active.length === 0
        ? 'No active allergens / Нема активни алергени'
        : active
            .map(
              (a) =>
                `- ${a.mk} / ${a.en} [${SEVERITY_META[a.severity].mk} / ${SEVERITY_META[a.severity].en}]`
            )
            .join('\n'),
    ];
    const payload = lines.join('\n');

    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: { dark: '#111C18', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [open, user, active]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.waiterQrTitle}
    >
      <div
        className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-[#E2E8E5] p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#D0DAD5] rounded-full mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-[#111C18] flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#0B6B53]" />
              {t.waiterQrTitle}
            </h2>
            <p className="text-xs text-[#4B5D56]">{t.waiterQrSub}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#4B5D56] hover:bg-[#F1F5F3] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#E2E8E5] bg-[#F6F8F7] p-4 flex flex-col items-center gap-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={t.waiterQrTitle}
              className="w-52 h-52 rounded-xl bg-white p-2 border border-[#E2E8E5]"
            />
          ) : (
            <div className="w-52 h-52 rounded-xl bg-white border border-[#E2E8E5] flex items-center justify-center text-xs text-[#4B5D56]">
              QR...
            </div>
          )}
          <div className="text-center">
            <div className="text-sm font-bold text-[#111C18]">{user.name}</div>
            <div className="text-xs text-[#4B5D56]">АлергоПас · AllergoPass</div>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-bold text-[#354640]">
            MK / EN · {active.length} {lang === 'mk' ? 'активни' : 'active'}
          </div>
          {active.length === 0 ? (
            <p className="text-sm text-[#4B5D56] py-3 text-center rounded-xl bg-[#F6F8F7]">
              {t.waiterNoAllergens}
            </p>
          ) : (
            <ul className="divide-y divide-[#E8EEEC] rounded-xl border border-[#E2E8E5] overflow-hidden">
              {active.map((a) => {
                const isHigh = a.severity === 'critical' || a.severity === 'allergy';
                return (
                  <li
                    key={a.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                      a.severity === 'critical' ? 'bg-[#FEF3F2]' : 'bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-[#111C18]">{a.mk}</div>
                      <div className="text-xs text-[#4B5D56]">{a.en}</div>
                    </div>
                    <div
                      className={`text-right text-xs font-bold whitespace-nowrap ${
                        isHigh ? 'text-[#B42318]' : 'text-[#B54708]'
                      }`}
                    >
                      <div>{SEVERITY_META[a.severity].mk}</div>
                      <div className="font-medium opacity-80">{SEVERITY_META[a.severity].en}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-[#111C18] text-white text-sm font-semibold hover:bg-[#1E2E28] transition-colors cursor-pointer"
        >
          {t.closeBtn}
        </button>
      </div>
    </div>
  );
}
