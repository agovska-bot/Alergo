import { CORE_ALLERGENS, SEVERITY_META } from '../data';
import type {
  AllergenId,
  LabelAnalysisApiResult,
  MatchedItem,
  MenuDish,
  Product,
  ScanRecord,
  Severity,
  UserPassport,
  VerdictLevel,
} from '../types';

const TRACE_SPLIT_REGEX =
  /(?:може да содржи(?: траги од)?|во траги(?: од)?|можни траги(?: од)?|траги од|may contain(?: traces of)?|can contain(?: traces of)?|traces of|produced in a facility that|manufactured on equipment|kann spuren von|spuren von|može sadržavati(?: tragove)?|moze sadrzavati(?: tragove)?|u tragovima|può contenere(?: tracce di)?|peut contenir(?: des traces de)?)/i;

function splitMainAndTraces(rawText: string): { mainText: string; traceText: string } {
  const match = rawText.match(TRACE_SPLIT_REGEX);
  if (!match || match.index === undefined) {
    return { mainText: rawText, traceText: '' };
  }
  return {
    mainText: rawText.slice(0, match.index),
    traceText: rawText.slice(match.index),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordMatches(haystack: string, keyword: string): boolean {
  const lowerHay = haystack.toLowerCase();
  const lowerKey = keyword.toLowerCase().trim();
  if (!lowerKey) return false;

  // Short Latin words (e.g. "ei", "soy") need boundary matching to avoid false positives
  if (lowerKey.length <= 3 && /^[a-z]+$/i.test(lowerKey)) {
    const rx = new RegExp(`(^|[^a-zа-яѓќѕљњџ])${escapeRegex(lowerKey)}([^a-zа-яѓќѕљњџ]|$)`, 'i');
    return rx.test(lowerHay);
  }
  return lowerHay.includes(lowerKey);
}

export function detectAllergensInText(text: string): {
  directIds: AllergenId[];
  traceIds: AllergenId[];
  customDirect: string[];
  customTrace: string[];
} {
  const { mainText, traceText } = splitMainAndTraces(text);
  const directSet = new Set<AllergenId>();
  const traceSet = new Set<AllergenId>();

  for (const allergen of CORE_ALLERGENS) {
    if (allergen.keywords.some((kw) => keywordMatches(mainText, kw))) {
      directSet.add(allergen.id);
    }
    if (traceText && allergen.keywords.some((kw) => keywordMatches(traceText, kw))) {
      if (!directSet.has(allergen.id)) {
        traceSet.add(allergen.id);
      }
    }
  }

  return {
    directIds: Array.from(directSet),
    traceIds: Array.from(traceSet),
    customDirect: [],
    customTrace: [],
  };
}

function buildMatches(
  passport: UserPassport,
  directIds: Set<AllergenId>,
  traceIds: Set<AllergenId>,
  combinedMainText: string,
  combinedTraceText: string,
  viaMap?: Map<string, 'passport' | 'ai' | 'keyword' | 'both'>
): { directMatches: MatchedItem[]; traceMatches: MatchedItem[] } {
  const directMatches: MatchedItem[] = [];
  const traceMatches: MatchedItem[] = [];

  for (const def of CORE_ALLERGENS) {
    const severity = passport.allergens[def.id];
    if (!severity) continue;

    if (directIds.has(def.id)) {
      directMatches.push({
        id: def.id,
        labelMk: def.mk,
        labelEn: def.en,
        severity,
        source: 'direct',
        via: viaMap?.get(`d:${def.id}`) ?? 'passport',
      });
    } else if (traceIds.has(def.id)) {
      traceMatches.push({
        id: def.id,
        labelMk: def.mk,
        labelEn: def.en,
        severity,
        source: 'trace',
        via: viaMap?.get(`t:${def.id}`) ?? 'passport',
      });
    }
  }

  // Match custom user ingredients
  for (const item of passport.custom) {
    const term = item.name.trim();
    if (!term) continue;

    if (combinedMainText && keywordMatches(combinedMainText, term)) {
      directMatches.push({
        id: item.id,
        labelMk: term,
        labelEn: term,
        severity: item.severity,
        source: 'direct',
        via: 'keyword',
      });
    } else if (combinedTraceText && keywordMatches(combinedTraceText, term)) {
      traceMatches.push({
        id: item.id,
        labelMk: term,
        labelEn: term,
        severity: item.severity,
        source: 'trace',
        via: 'keyword',
      });
    }
  }

  const sortBySeverity = (a: MatchedItem, b: MatchedItem) =>
    SEVERITY_META[b.severity].weight - SEVERITY_META[a.severity].weight;

  return {
    directMatches: directMatches.sort(sortBySeverity),
    traceMatches: traceMatches.sort(sortBySeverity),
  };
}

function decideVerdict(
  directMatches: MatchedItem[],
  traceMatches: MatchedItem[],
  missingData: boolean
): VerdictLevel {
  if (directMatches.length > 0) return 'risky';
  if (traceMatches.length > 0) {
    // Critical/allergy on traces is always risky; intolerance/avoid is warning
    const hasHighTrace = traceMatches.some(
      (m) => m.severity === 'critical' || m.severity === 'allergy'
    );
    return hasHighTrace ? 'risky' : 'warning';
  }
  if (missingData) return 'warning';
  return 'safe';
}

export function evaluateProduct(
  product: Product,
  passport: UserPassport,
  userId: string
): ScanRecord {
  const { mainText, traceText } = splitMainAndTraces(
    `${product.ingredientsMk} ${product.ingredientsEn}`
  );
  const kwDetected = detectAllergensInText(`${product.ingredientsMk}\n${product.ingredientsEn}`);

  const directIds = new Set<AllergenId>([...product.allergens, ...kwDetected.directIds]);
  const traceIds = new Set<AllergenId>(
    [...product.traces, ...kwDetected.traceIds].filter((id) => !directIds.has(id))
  );

  const { directMatches, traceMatches } = buildMatches(
    passport,
    directIds,
    traceIds,
    mainText,
    traceText
  );

  const missingData = Boolean(product.incompleteData);
  const verdict = decideVerdict(directMatches, traceMatches, missingData);

  return {
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    sourceType: 'barcode',
    sourceLabelMk: `Баркод · ${product.barcode}`,
    sourceLabelEn: `Barcode · ${product.barcode}`,
    itemNameMk: `${product.nameMk} (${product.brand})`,
    itemNameEn: `${product.nameEn} (${product.brand})`,
    verdict,
    timestamp: new Date().toISOString(),
    directMatches,
    traceMatches,
    translatedIngredientsMk: product.ingredientsMk,
    originalText: product.ingredientsEn,
    missingData,
    notesMk: product.incompleteReasonMk,
    notesEn: product.incompleteReasonEn,
    barcode: product.barcode,
  };
}

export function evaluateDish(
  dish: MenuDish,
  venueNameMk: string,
  venueNameEn: string,
  passport: UserPassport,
  userId: string
): ScanRecord {
  const { mainText, traceText } = splitMainAndTraces(
    `${dish.nameMk} ${dish.descriptionMk} ${dish.nameEn} ${dish.descriptionEn}`
  );
  const kwDetected = detectAllergensInText(
    `${dish.nameMk} ${dish.descriptionMk}\n${dish.nameEn} ${dish.descriptionEn}`
  );

  const directIds = new Set<AllergenId>([...dish.allergens, ...kwDetected.directIds]);
  const traceIds = new Set<AllergenId>(
    [...dish.traces, ...kwDetected.traceIds].filter((id) => !directIds.has(id))
  );

  const { directMatches, traceMatches } = buildMatches(
    passport,
    directIds,
    traceIds,
    mainText,
    traceText
  );

  const missingData = Boolean(dish.incompleteData);
  const verdict = decideVerdict(directMatches, traceMatches, missingData);

  return {
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    sourceType: 'menu',
    sourceLabelMk: `QR Мени · ${venueNameMk}`,
    sourceLabelEn: `QR Menu · ${venueNameEn}`,
    itemNameMk: dish.nameMk,
    itemNameEn: dish.nameEn,
    verdict,
    timestamp: new Date().toISOString(),
    directMatches,
    traceMatches,
    translatedIngredientsMk: dish.descriptionMk,
    originalText: dish.descriptionEn,
    missingData,
    notesMk: dish.incompleteReasonMk,
    notesEn: dish.incompleteReasonEn,
  };
}

export function evaluateLabelWithAiAndKeywords(
  aiResult: LabelAnalysisApiResult | null,
  rawInputText: string,
  hasImage: boolean,
  passport: UserPassport,
  userId: string,
  fallbackNoteMk?: string,
  fallbackNoteEn?: string
): ScanRecord {
  const combinedText = [rawInputText, aiResult?.originalText ?? '', aiResult?.translatedMk ?? '']
    .filter(Boolean)
    .join('\n');
  const split = splitMainAndTraces(combinedText);
  const traceCombined = [split.traceText, ...(aiResult?.mayContainTraces ?? [])]
    .filter(Boolean)
    .join(' ');

  const kwOriginal = detectAllergensInText(rawInputText);
  const kwAiOrig = detectAllergensInText(aiResult?.originalText ?? '');
  const kwAiMk = detectAllergensInText(aiResult?.translatedMk ?? '');
  const kwTraces = detectAllergensInText(`траги од ${traceCombined}`);

  const kwDirect = new Set<AllergenId>([
    ...kwOriginal.directIds,
    ...kwAiOrig.directIds,
    ...kwAiMk.directIds,
  ]);
  const aiDirect = new Set<AllergenId>(aiResult?.detectedAllergenIds ?? []);

  const kwTrace = new Set<AllergenId>([
    ...kwOriginal.traceIds,
    ...kwAiOrig.traceIds,
    ...kwAiMk.traceIds,
    ...kwTraces.traceIds,
  ]);
  const aiTrace = new Set<AllergenId>(aiResult?.traceAllergenIds ?? []);

  const directIds = new Set<AllergenId>([...aiDirect, ...kwDirect]);
  const traceIds = new Set<AllergenId>(
    [...aiTrace, ...kwTrace].filter((id) => !directIds.has(id))
  );

  const viaMap = new Map<string, 'passport' | 'ai' | 'keyword' | 'both'>();
  for (const id of directIds) {
    viaMap.set(
      `d:${id}`,
      aiDirect.has(id) && kwDirect.has(id) ? 'both' : aiDirect.has(id) ? 'ai' : 'keyword'
    );
  }
  for (const id of traceIds) {
    viaMap.set(
      `t:${id}`,
      aiTrace.has(id) && kwTrace.has(id) ? 'both' : aiTrace.has(id) ? 'ai' : 'keyword'
    );
  }

  const { directMatches, traceMatches } = buildMatches(
    passport,
    directIds,
    traceIds,
    split.mainText,
    traceCombined,
    viaMap
  );

  const tooShort = combinedText.trim().length < 8;
  const missingData = Boolean(aiResult?.missingData) || tooShort;
  const verdict = decideVerdict(directMatches, traceMatches, missingData);

  const productName = aiResult?.productName?.trim();

  return {
    id: `scan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    sourceType: hasImage ? 'ocr' : 'text',
    sourceLabelMk: hasImage ? 'Декларација (OCR фото)' : 'Декларација (Текст)',
    sourceLabelEn: hasImage ? 'Label (OCR photo)' : 'Label (Text)',
    itemNameMk: productName || (hasImage ? 'Скенирана декларација' : 'Анализиран текст'),
    itemNameEn: productName || (hasImage ? 'Scanned label' : 'Analyzed declaration'),
    verdict,
    timestamp: new Date().toISOString(),
    directMatches,
    traceMatches,
    translatedIngredientsMk: aiResult?.translatedMk || undefined,
    originalText: aiResult?.originalText || rawInputText || undefined,
    mayContainTraces:
      aiResult?.mayContainTraces && aiResult.mayContainTraces.length > 0
        ? aiResult.mayContainTraces
        : undefined,
    missingData,
    notesMk: fallbackNoteMk || aiResult?.notesMk || undefined,
    notesEn: fallbackNoteEn || undefined,
  };
}

export function getActiveAllergenSummary(passport: UserPassport): Array<{
  id: string;
  mk: string;
  en: string;
  severity: Severity;
}> {
  const list: Array<{ id: string; mk: string; en: string; severity: Severity }> = [];
  for (const def of CORE_ALLERGENS) {
    const sev = passport.allergens[def.id];
    if (sev) {
      list.push({ id: def.id, mk: def.mk, en: def.en, severity: sev });
    }
  }
  for (const c of passport.custom) {
    list.push({ id: c.id, mk: c.name, en: c.name, severity: c.severity });
  }
  return list.sort((a, b) => SEVERITY_META[b.severity].weight - SEVERITY_META[a.severity].weight);
}
