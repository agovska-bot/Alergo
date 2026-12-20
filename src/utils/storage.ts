import { DEMO_USER } from '../data';
import type { Language, ScanRecord, UserProfile } from '../types';

const KEYS = {
  users: 'allergopass_users_v1',
  activeUserId: 'allergopass_active_user_v1',
  scans: 'allergopass_scans_v1',
  lang: 'allergopass_lang_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted contexts
  }
}

export function loadUsers(): UserProfile[] {
  const list = safeRead<UserProfile[]>(KEYS.users, []);
  if (!Array.isArray(list) || list.length === 0) {
    return [DEMO_USER];
  }
  return list;
}

export function saveUsers(users: UserProfile[]): void {
  safeWrite(KEYS.users, users);
}

export function loadActiveUserId(users: UserProfile[]): string {
  const saved = safeRead<string>(KEYS.activeUserId, '');
  if (saved && users.some((u) => u.id === saved)) {
    return saved;
  }
  return users[0]?.id ?? DEMO_USER.id;
}

export function saveActiveUserId(userId: string): void {
  safeWrite(KEYS.activeUserId, userId);
}

export function loadScans(): ScanRecord[] {
  const list = safeRead<ScanRecord[]>(KEYS.scans, []);
  return Array.isArray(list) ? list : [];
}

export function saveScans(scans: ScanRecord[]): void {
  safeWrite(KEYS.scans, scans.slice(0, 60));
}

export function loadLanguage(): Language {
  const saved = safeRead<string>(KEYS.lang, 'mk');
  return saved === 'en' ? 'en' : 'mk';
}

export function saveLanguage(lang: Language): void {
  safeWrite(KEYS.lang, lang);
}
