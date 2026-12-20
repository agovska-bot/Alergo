export type Language = 'mk' | 'en';

export type TabId = 'home' | 'passport' | 'scanner' | 'directory';

export type ScannerSubTab = 'barcode' | 'menu' | 'ocr';

export type Severity = 'critical' | 'allergy' | 'intolerance' | 'avoid';

export type AllergenId =
  | 'peanuts'
  | 'tree_nuts'
  | 'milk'
  | 'eggs'
  | 'gluten'
  | 'soy'
  | 'fish'
  | 'sesame';

export type VerdictLevel = 'risky' | 'warning' | 'safe';

export interface AllergenDef {
  id: AllergenId;
  mk: string;
  en: string;
  keywords: string[];
}

export interface CustomAllergen {
  id: string;
  name: string;
  severity: Severity;
}

export interface UserPassport {
  allergens: Partial<Record<AllergenId, Severity>>;
  custom: CustomAllergen[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  isDemo?: boolean;
  passport: UserPassport;
  createdAt: string;
}

export interface Product {
  barcode: string;
  nameMk: string;
  nameEn: string;
  brand: string;
  categoryMk: string;
  categoryEn: string;
  ingredientsMk: string;
  ingredientsEn: string;
  allergens: AllergenId[];
  traces: AllergenId[];
  incompleteData?: boolean;
  incompleteReasonMk?: string;
  incompleteReasonEn?: string;
}

export interface MenuDish {
  id: string;
  nameMk: string;
  nameEn: string;
  descriptionMk: string;
  descriptionEn: string;
  priceDen: number;
  allergens: AllergenId[];
  traces: AllergenId[];
  incompleteData?: boolean;
  incompleteReasonMk?: string;
  incompleteReasonEn?: string;
}

export interface MenuVenue {
  id: string;
  nameMk: string;
  nameEn: string;
  areaMk: string;
  areaEn: string;
  cuisineMk: string;
  cuisineEn: string;
  qrCode: string;
  dishes: MenuDish[];
}

export interface DirectoryVenue {
  id: string;
  nameMk: string;
  nameEn: string;
  areaMk: string;
  areaEn: string;
  cuisineMk: string;
  cuisineEn: string;
  protocolMk: string;
  protocolEn: string;
  menuVenueId?: string;
  address: string;
}

export interface MatchedItem {
  id: string;
  labelMk: string;
  labelEn: string;
  severity: Severity;
  source: 'direct' | 'trace';
  via: 'passport' | 'ai' | 'keyword' | 'both';
}

export interface ScanRecord {
  id: string;
  userId: string;
  sourceType: 'barcode' | 'menu' | 'ocr' | 'text';
  sourceLabelMk: string;
  sourceLabelEn: string;
  itemNameMk: string;
  itemNameEn: string;
  verdict: VerdictLevel;
  timestamp: string;
  directMatches: MatchedItem[];
  traceMatches: MatchedItem[];
  translatedIngredientsMk?: string;
  originalText?: string;
  mayContainTraces?: string[];
  notesMk?: string;
  notesEn?: string;
  missingData?: boolean;
  barcode?: string;
}

export interface LabelAnalysisApiResult {
  productName: string;
  originalText: string;
  translatedMk: string;
  ingredientsList: string[];
  mayContainTraces: string[];
  detectedAllergenIds: AllergenId[];
  traceAllergenIds: AllergenId[];
  missingData: boolean;
  notesMk: string;
}
