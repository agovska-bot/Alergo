import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  Camera,
  FileText,
  Loader2,
  QrCode,
  ScanBarcode,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { MENU_VENUES, PRELOADED_PRODUCTS, SEVERITY_META, UI_TEXT } from '../data';
import type {
  LabelAnalysisApiResult,
  Language,
  ScanRecord,
  ScannerSubTab,
  UserProfile,
} from '../types';
import {
  evaluateDish,
  evaluateLabelWithAiAndKeywords,
  evaluateProduct,
  getActiveAllergenSummary,
} from '../utils/allergenEngine';
import { VerdictBadgeInline, VerdictCard } from './VerdictCard';

interface ScannerTabProps {
  user: UserProfile;
  lang: Language;
  subTab: ScannerSubTab;
  onSubTabChange: (tab: ScannerSubTab) => void;
  selectedMenuVenueId: string;
  onSelectMenuVenueId: (id: string) => void;
  onRecordScan: (record: ScanRecord) => void;
}

const SAMPLE_OCR_TEXT =
  'Ingredients: Sugar, glucose syrup, wheat flour, whole milk powder, whey powder, egg white, soy lecithin (E322), cocoa butter, hazelnuts. May contain traces of peanuts and sesame.';

async function readFileAsResizedBase64(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read failed'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => {
        const [, raw = ''] = dataUrl.split(',');
        resolve({ base64: raw, mimeType: file.type || 'image/jpeg', previewUrl: dataUrl });
      };
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const [, raw = ''] = dataUrl.split(',');
          resolve({ base64: raw, mimeType: file.type || 'image/jpeg', previewUrl: dataUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        const [, base64 = ''] = compressed.split(',');
        resolve({ base64, mimeType: 'image/jpeg', previewUrl: compressed });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ScannerTab({
  user,
  lang,
  subTab,
  onSubTabChange,
  selectedMenuVenueId,
  onSelectMenuVenueId,
  onRecordScan,
}: ScannerTabProps) {
  const t = UI_TEXT[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeError, setBarcodeError] = useState('');
  const [currentVerdict, setCurrentVerdict] = useState<ScanRecord | null>(null);

  const [ocrText, setOcrText] = useState('');
  const [imagePreview, setImagePreview] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [imageMime, setImageMime] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [ocrError, setOcrError] = useState('');

  // Clear stale verdict when switching sub-tab
  useEffect(() => {
    setBarcodeError('');
    setOcrError('');
  }, [subTab]);

  const activeVenue =
    MENU_VENUES.find((v) => v.id === selectedMenuVenueId) ?? MENU_VENUES[0];

  const handleBarcodeLookup = (code: string) => {
    const clean = code.trim();
    setBarcodeError('');
    const found = PRELOADED_PRODUCTS.find((p) => p.barcode === clean);
    if (!found) {
      setCurrentVerdict(null);
      setBarcodeError(t.barcodeNotFound);
      return;
    }
    const record = evaluateProduct(found, user.passport, user.id);
    setCurrentVerdict(record);
    onRecordScan(record);
  };

  const handleBarcodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    handleBarcodeLookup(barcodeInput);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrError('');
    try {
      const processed = await readFileAsResizedBase64(file);
      setImageBase64(processed.base64);
      setImageMime(processed.mimeType);
      setImagePreview(processed.previewUrl);
    } catch {
      setOcrError(
        lang === 'mk'
          ? 'Сликата не можеше да се прочита. Обидете се со друга фотографија.'
          : 'Could not read image file. Please try another photo.'
      );
    }
  };

  const clearImage = () => {
    setImagePreview('');
    setImageBase64('');
    setImageMime('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyzeLabel = async () => {
    const hasText = ocrText.trim().length > 0;
    const hasImg = imageBase64.length > 0;
    if (!hasText && !hasImg) {
      setOcrError(
        lang === 'mk'
          ? 'Прикачи фотографија од декларација или внеси текст.'
          : 'Upload a label photo or paste ingredient text.'
      );
      return;
    }

    setIsAnalyzing(true);
    setOcrError('');
    setCurrentVerdict(null);

    const activeAllergens = getActiveAllergenSummary(user.passport).map((a) => ({
      label: `${a.mk} / ${a.en}`,
      severity: `${SEVERITY_META[a.severity].mk} / ${SEVERITY_META[a.severity].en}`,
    }));

    try {
      const res = await fetch('/api/analyze-label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: ocrText.trim(),
          imageBase64: hasImg ? imageBase64 : undefined,
          imageMimeType: hasImg ? imageMime : undefined,
          userAllergens: activeAllergens,
        }),
      });

      const payload = (await res.json()) as {
        result?: LabelAnalysisApiResult;
        error?: string;
      };

      if (!res.ok || !payload.result) {
        const msg =
          payload.error ||
          (lang === 'mk'
            ? 'Грешка при анализа со Gemini API.'
            : 'Error analyzing with Gemini API.');
        setOcrError(msg);
        if (hasText) {
          const fallbackRecord = evaluateLabelWithAiAndKeywords(
            null,
            ocrText.trim(),
            hasImg,
            user.passport,
            user.id,
            `${msg} — ${t.ocrErrorHint}`,
            `${msg} — ${t.ocrErrorHint}`
          );
          setCurrentVerdict(fallbackRecord);
          onRecordScan(fallbackRecord);
        }
        return;
      }

      const record = evaluateLabelWithAiAndKeywords(
        payload.result,
        ocrText.trim(),
        hasImg,
        user.passport,
        user.id
      );
      setCurrentVerdict(record);
      onRecordScan(record);
    } catch {
      const msg =
        lang === 'mk'
          ? 'Нема врска со серверот за AI анализа.'
          : 'Unable to reach the AI analysis server.';
      setOcrError(msg);
      if (hasText) {
        const fallbackRecord = evaluateLabelWithAiAndKeywords(
          null,
          ocrText.trim(),
          hasImg,
          user.passport,
          user.id,
          `${msg} — ${t.ocrErrorHint}`,
          `${msg} — ${t.ocrErrorHint}`
        );
        setCurrentVerdict(fallbackRecord);
        onRecordScan(fallbackRecord);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact 3 sub-tab switcher */}
      <div
        role="tablist"
        aria-label={t.tabScanner}
        className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#E7ECEA] max-w-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'barcode'}
          onClick={() => onSubTabChange('barcode')}
          className={`min-h-[44px] rounded-xl px-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            subTab === 'barcode'
              ? 'bg-white text-[#111C18] shadow-xs'
              : 'text-[#4B5D56] hover:text-[#111C18]'
          }`}
        >
          <ScanBarcode className="w-4 h-4 shrink-0" />
          {t.subBarcode}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'menu'}
          onClick={() => onSubTabChange('menu')}
          className={`min-h-[44px] rounded-xl px-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            subTab === 'menu'
              ? 'bg-white text-[#111C18] shadow-xs'
              : 'text-[#4B5D56] hover:text-[#111C18]'
          }`}
        >
          <QrCode className="w-4 h-4 shrink-0" />
          {t.subMenu}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'ocr'}
          onClick={() => onSubTabChange('ocr')}
          className={`min-h-[44px] rounded-xl px-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
            subTab === 'ocr'
              ? 'bg-white text-[#111C18] shadow-xs'
              : 'text-[#4B5D56] hover:text-[#111C18]'
          }`}
        >
          <FileText className="w-4 h-4 shrink-0" />
          {t.subOcr}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Sub-tab 1: Barcode */}
          {subTab === 'barcode' && (
            <section className="rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-5">
              <form onSubmit={handleBarcodeSubmit} className="space-y-2.5">
                <label
                  htmlFor="barcode-field"
                  className="block text-sm font-bold text-[#111C18]"
                >
                  {t.barcodeLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    id="barcode-field"
                    type="text"
                    inputMode="numeric"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder={t.barcodePlaceholder}
                    className="flex-1 min-h-[48px] rounded-xl border border-[#D0DAD5] bg-[#F6F8F7] px-3.5 text-sm font-mono tabular-nums text-[#111C18] focus:outline-none focus:border-[#0B6B53] focus:bg-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[48px] px-4 rounded-xl bg-[#0B6B53] hover:bg-[#095542] text-white text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Search className="w-4 h-4" />
                    {t.barcodeCheckBtn}
                  </button>
                </div>
                {barcodeError && (
                  <p className="text-xs font-semibold text-[#B42318]">{barcodeError}</p>
                )}
              </form>

              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#4B5D56]">{t.barcodeSamples}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PRELOADED_PRODUCTS.map((product) => (
                    <button
                      key={product.barcode}
                      type="button"
                      onClick={() => {
                        setBarcodeInput(product.barcode);
                        handleBarcodeLookup(product.barcode);
                      }}
                      className="min-h-[68px] text-left rounded-xl border border-[#E2E8E5] bg-[#F6F8F7] hover:border-[#0B6B53] hover:bg-white p-3 transition-colors cursor-pointer flex flex-col justify-between gap-1.5"
                    >
                      <div className="text-sm font-bold text-[#111C18] leading-snug">
                        {lang === 'mk' ? product.nameMk : product.nameEn}
                      </div>
                      <div className="text-[11px] text-[#4B5D56] font-mono tabular-nums">
                        {product.barcode} · {lang === 'mk' ? product.categoryMk : product.categoryEn}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Sub-tab 2: QR Menu */}
          {subTab === 'menu' && (
            <section className="rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#4B5D56]">{t.menuSelectLabel}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MENU_VENUES.map((venue) => {
                    const active = venue.id === activeVenue.id;
                    return (
                      <button
                        key={venue.id}
                        type="button"
                        onClick={() => onSelectMenuVenueId(venue.id)}
                        className={`min-h-[56px] text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0B6B53] bg-[#0B6B53]/5'
                            : 'border-[#E2E8E5] bg-[#F6F8F7] hover:bg-white'
                        }`}
                      >
                        <div className="text-sm font-bold text-[#111C18]">
                          {lang === 'mk' ? venue.nameMk : venue.nameEn}
                        </div>
                        <div className="text-xs text-[#4B5D56]">
                          {lang === 'mk' ? venue.areaMk : venue.areaEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#4B5D56]">{t.menuAutoTagged}</p>
              </div>

              <ul className="divide-y divide-[#E8EEEC] border-t border-[#E8EEEC]">
                {activeVenue.dishes.map((dish) => {
                  const preview = evaluateDish(
                    dish,
                    activeVenue.nameMk,
                    activeVenue.nameEn,
                    user.passport,
                    user.id
                  );
                  return (
                    <li key={dish.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentVerdict(preview);
                          onRecordScan(preview);
                        }}
                        className="w-full py-3.5 text-left flex items-start justify-between gap-3 hover:bg-[#F6F8F7] -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-bold text-[#111C18]">
                            {lang === 'mk' ? dish.nameMk : dish.nameEn}
                          </div>
                          <p className="text-xs text-[#4B5D56] leading-relaxed">
                            {lang === 'mk' ? dish.descriptionMk : dish.descriptionEn}
                          </p>
                          <div className="text-xs font-semibold text-[#111C18] tabular-nums">
                            {dish.priceDen} {t.denLabel}
                          </div>
                        </div>
                        <VerdictBadgeInline verdict={preview.verdict} lang={lang} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Sub-tab 3: Declaration OCR / Text */}
          {subTab === 'ocr' && (
            <section className="rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#111C18]">{t.ocrTitle}</h2>
                <button
                  type="button"
                  onClick={() => {
                    setOcrText(SAMPLE_OCR_TEXT);
                    setOcrError('');
                  }}
                  className="text-xs font-bold text-[#0B6B53] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {t.ocrSampleBtn}
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {imagePreview ? (
                <div className="rounded-xl border border-[#E2E8E5] bg-[#F6F8F7] p-3 flex items-center gap-3">
                  <img
                    src={imagePreview}
                    alt={t.subOcr}
                    className="w-20 h-20 rounded-lg object-cover border border-[#E2E8E5] shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="text-xs font-bold text-[#111C18]">
                      {lang === 'mk' ? 'Фотографијата е подготвена' : 'Photo ready for analysis'}
                    </div>
                    <button
                      type="button"
                      onClick={clearImage}
                      className="min-h-[36px] px-3 rounded-lg border border-[#E2E8E5] bg-white text-xs font-bold text-[#B42318] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t.ocrRemoveImg}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[56px] rounded-xl border border-dashed border-[#B7C7C0] bg-[#F6F8F7] hover:bg-[#ECF3F0] hover:border-[#0B6B53] text-[#111C18] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#0B6B53]" />
                  {t.ocrUploadBtn}
                </button>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="ocr-textarea"
                  className="block text-xs font-bold text-[#4B5D56]"
                >
                  {t.ocrTextLabel}
                </label>
                <textarea
                  id="ocr-textarea"
                  rows={4}
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  placeholder={t.ocrTextPlaceholder}
                  className="w-full rounded-xl border border-[#D0DAD5] bg-[#F6F8F7] p-3 text-sm text-[#111C18] leading-relaxed focus:outline-none focus:border-[#0B6B53] focus:bg-white resize-y"
                />
              </div>

              {ocrError && (
                <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-xs font-semibold text-[#B42318]">
                  {ocrError}
                </div>
              )}

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyzeLabel}
                className="w-full min-h-[52px] rounded-xl bg-[#0B6B53] hover:bg-[#095542] disabled:opacity-65 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t.ocrAnalyzing}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {t.ocrAnalyzeBtn}
                  </>
                )}
              </button>
            </section>
          )}
        </div>

        {/* Verdict column */}
        <div className="lg:col-span-5">
          {currentVerdict ? (
            <VerdictCard
              record={currentVerdict}
              lang={lang}
              onClose={() => setCurrentVerdict(null)}
            />
          ) : (
            <div className="rounded-2xl border border-[#E2E8E5] bg-white p-6 text-center space-y-2">
              <div className="text-sm font-bold text-[#111C18]">
                {lang === 'mk' ? 'Резултат од проверка' : 'Check verdict'}
              </div>
              <p className="text-xs text-[#4B5D56] leading-relaxed">
                {lang === 'mk'
                  ? 'Избери производ, јадење од QR мени или анализирај декларација за да го видиш исходот.'
                  : 'Select a product, a QR menu dish, or analyze a label to view the safety verdict.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
