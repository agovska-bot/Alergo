import { useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, QrCode, Trash2, UserCheck, UserPlus, X } from 'lucide-react';
import { CORE_ALLERGENS, SEVERITY_META, UI_TEXT } from '../data';
import type { AllergenId, Language, Severity, UserProfile } from '../types';

interface PassportTabProps {
  users: UserProfile[];
  activeUser: UserProfile;
  lang: Language;
  onSelectUser: (userId: string) => void;
  onActivateDemo: () => void;
  onCreateUser: (name: string, email: string) => void;
  onDeleteUser: (userId: string) => void;
  onSetAllergenSeverity: (id: AllergenId, severity: Severity | null) => void;
  onAddCustomAllergen: (name: string, severity: Severity) => void;
  onRemoveCustomAllergen: (id: string) => void;
  onOpenQr: () => void;
}

const SEVERITIES: Severity[] = ['critical', 'allergy', 'intolerance', 'avoid'];

function severityButtonActive(severity: Severity): string {
  switch (severity) {
    case 'critical':
      return 'bg-[#B42318] text-white border-[#B42318]';
    case 'allergy':
      return 'bg-[#B93815] text-white border-[#B93815]';
    case 'intolerance':
      return 'bg-[#B54708] text-white border-[#B54708]';
    default:
      return 'bg-[#354640] text-white border-[#354640]';
  }
}

export function PassportTab({
  users,
  activeUser,
  lang,
  onSelectUser,
  onActivateDemo,
  onCreateUser,
  onDeleteUser,
  onSetAllergenSeverity,
  onAddCustomAllergen,
  onRemoveCustomAllergen,
  onOpenQr,
}: PassportTabProps) {
  const t = UI_TEXT[lang];
  const [showAddUser, setShowAddUser] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [customName, setCustomName] = useState('');
  const [customSeverity, setCustomSeverity] = useState<Severity>('allergy');

  const handleUserSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    const cleanEmail = newEmail.trim();
    if (!cleanName || !cleanEmail) return;
    onCreateUser(cleanName, cleanEmail);
    setNewName('');
    setNewEmail('');
    setShowAddUser(false);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = customName.trim();
    if (!clean) return;
    onAddCustomAllergen(clean, customSeverity);
    setCustomName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#111C18]">
          {t.passportTitle}
        </h1>
        <button
          type="button"
          onClick={onOpenQr}
          className="min-h-[44px] px-4 rounded-xl bg-[#0B6B53] hover:bg-[#095542] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <QrCode className="w-4 h-4 shrink-0" />
          {t.waiterQrBtn}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Multi-user switcher & creator */}
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[#111C18]">{t.usersTitle}</h2>
            <p className="text-xs text-[#4B5D56]">{t.switchUserHint}</p>
          </div>

          <ul className="space-y-2">
            {users.map((u) => {
              const isSelected = u.id === activeUser.id;
              return (
                <li
                  key={u.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-colors ${
                    isSelected
                      ? 'border-[#0B6B53] bg-[#0B6B53]/5'
                      : 'border-[#E2E8E5] bg-[#F6F8F7]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectUser(u.id)}
                    className="flex-1 min-w-0 min-h-[40px] flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <UserCheck
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[#0B6B53]' : 'text-[#6A7D75]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111C18] truncate">{u.name}</div>
                      <div className="text-xs text-[#4B5D56] truncate">{u.email}</div>
                    </div>
                  </button>
                  {users.length > 1 && !u.isDemo && (
                    <button
                      type="button"
                      onClick={() => onDeleteUser(u.id)}
                      aria-label={t.deleteUser}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#6A7D75] hover:text-[#B42318] hover:bg-white cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onActivateDemo}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#0B6B53]/30 bg-[#ECFDF3] hover:bg-[#D1FADF] text-[#067647] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.demoUserBtn}
            </button>
            <button
              type="button"
              onClick={() => setShowAddUser((prev) => !prev)}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#E2E8E5] bg-white hover:bg-[#F6F8F7] text-[#111C18] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              {t.addUserBtn}
            </button>
          </div>

          {showAddUser && (
            <form onSubmit={handleUserSubmit} className="space-y-2.5 pt-2 border-t border-[#E8EEEC]">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.namePlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#D0DAD5] bg-[#F6F8F7] px-3.5 text-sm text-[#111C18] focus:outline-none focus:border-[#0B6B53] focus:bg-white"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#D0DAD5] bg-[#F6F8F7] px-3.5 text-sm text-[#111C18] focus:outline-none focus:border-[#0B6B53] focus:bg-white"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#111C18] text-white text-xs font-bold hover:bg-[#1E2E28] cursor-pointer"
                >
                  {t.createUserBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E2E8E5] text-xs font-bold text-[#4B5D56] hover:bg-[#F6F8F7] cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Allergen selector + custom ingredient */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#E2E8E5] p-5 space-y-5">
          <h2 className="text-sm font-bold text-[#111C18]">{t.allergenSelectorTitle}</h2>

          <div className="divide-y divide-[#E8EEEC]">
            {CORE_ALLERGENS.map((allergen) => {
              const current = activeUser.passport.allergens[allergen.id] ?? null;
              return (
                <div key={allergen.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#111C18]">
                      {lang === 'mk' ? allergen.mk : allergen.en}
                    </span>
                    <span className="text-xs font-medium text-[#4B5D56]">
                      {current
                        ? lang === 'mk'
                          ? SEVERITY_META[current].mk
                          : SEVERITY_META[current].en
                        : t.allergenOff}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSetAllergenSeverity(allergen.id, null)}
                      className={`min-h-[38px] rounded-lg border text-[11px] font-bold transition-colors cursor-pointer px-1 ${
                        current === null
                          ? 'bg-[#111C18] text-white border-[#111C18]'
                          : 'bg-[#F6F8F7] text-[#4B5D56] border-[#E2E8E5] hover:bg-[#EBF0EE]'
                      }`}
                    >
                      {t.allergenOff}
                    </button>
                    {SEVERITIES.map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => onSetAllergenSeverity(allergen.id, sev)}
                        className={`min-h-[38px] rounded-lg border text-[11px] font-bold transition-colors cursor-pointer px-1 truncate ${
                          current === sev
                            ? severityButtonActive(sev)
                            : 'bg-[#F6F8F7] text-[#4B5D56] border-[#E2E8E5] hover:bg-[#EBF0EE]'
                        }`}
                      >
                        {lang === 'mk' ? SEVERITY_META[sev].shortMk : SEVERITY_META[sev].shortEn}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Custom ingredient input */}
          <div className="pt-4 border-t border-[#E8EEEC] space-y-3">
            <h3 className="text-sm font-bold text-[#111C18]">{t.customTitle}</h3>
            <form onSubmit={handleCustomSubmit} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={t.customPlaceholder}
                className="flex-1 min-h-[44px] rounded-xl border border-[#D0DAD5] bg-[#F6F8F7] px-3.5 text-sm text-[#111C18] focus:outline-none focus:border-[#0B6B53] focus:bg-white"
              />
              <select
                value={customSeverity}
                onChange={(e) => setCustomSeverity(e.target.value as Severity)}
                className="min-h-[44px] rounded-xl border border-[#D0DAD5] bg-[#F6F8F7] px-3 text-sm font-semibold text-[#111C18] focus:outline-none focus:border-[#0B6B53]"
                aria-label={t.allergenSelectorTitle}
              >
                {SEVERITIES.map((sev) => (
                  <option key={sev} value={sev}>
                    {lang === 'mk' ? SEVERITY_META[sev].mk : SEVERITY_META[sev].en}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#0B6B53] hover:bg-[#095542] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {t.addCustomBtn}
              </button>
            </form>

            {activeUser.passport.custom.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {activeUser.passport.custom.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#D0DAD5] bg-[#F6F8F7] pl-3 pr-1.5 py-1 text-xs font-bold text-[#111C18]"
                  >
                    <span>{c.name}</span>
                    <span className="font-medium text-[#4B5D56]">
                      {lang === 'mk' ? SEVERITY_META[c.severity].mk : SEVERITY_META[c.severity].en}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomAllergen(c.id)}
                      aria-label={t.deleteUser}
                      className="min-w-[26px] min-h-[26px] rounded-md flex items-center justify-center text-[#4B5D56] hover:text-[#B42318] hover:bg-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
