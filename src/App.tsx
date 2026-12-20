import { useEffect, useMemo, useState } from 'react';
import { Home, IdCard, ScanBarcode, ShieldCheck, Store, X } from 'lucide-react';
import { DEMO_USER, UI_TEXT } from './data';
import { DirectoryTab } from './components/DirectoryTab';
import { HomeTab } from './components/HomeTab';
import { PassportTab } from './components/PassportTab';
import { ScannerTab } from './components/ScannerTab';
import { VerdictCard } from './components/VerdictCard';
import { WaiterQrModal } from './components/WaiterQrModal';
import type {
  AllergenId,
  Language,
  ScanRecord,
  ScannerSubTab,
  Severity,
  TabId,
  UserProfile,
} from './types';
import {
  loadActiveUserId,
  loadLanguage,
  loadScans,
  loadUsers,
  saveActiveUserId,
  saveLanguage,
  saveScans,
  saveUsers,
} from './utils/storage';

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadLanguage());
  const [users, setUsers] = useState<UserProfile[]>(() => loadUsers());
  const [activeUserId, setActiveUserId] = useState<string>(() =>
    loadActiveUserId(loadUsers())
  );
  const [scans, setScans] = useState<ScanRecord[]>(() => loadScans());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [scannerSubTab, setScannerSubTab] = useState<ScannerSubTab>('barcode');
  const [selectedMenuVenueId, setSelectedMenuVenueId] = useState<string>('stara-carsija');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [inspectedScan, setInspectedScan] = useState<ScanRecord | null>(null);

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) ?? users[0] ?? DEMO_USER,
    [users, activeUserId]
  );

  const userScans = useMemo(
    () => scans.filter((s) => s.userId === activeUser.id),
    [scans, activeUser.id]
  );

  const t = UI_TEXT[lang];

  useEffect(() => {
    saveLanguage(lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    saveActiveUserId(activeUserId);
  }, [activeUserId]);

  useEffect(() => {
    saveScans(scans);
  }, [scans]);

  const updateActiveUserPassport = (
    updater: (passport: UserProfile['passport']) => UserProfile['passport']
  ) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === activeUser.id ? { ...u, passport: updater(u.passport) } : u
      )
    );
  };

  const handleSetAllergenSeverity = (id: AllergenId, severity: Severity | null) => {
    updateActiveUserPassport((passport) => {
      const nextAllergens = { ...passport.allergens };
      if (severity === null) {
        delete nextAllergens[id];
      } else {
        nextAllergens[id] = severity;
      }
      return { ...passport, allergens: nextAllergens };
    });
  };

  const handleAddCustomAllergen = (name: string, severity: Severity) => {
    updateActiveUserPassport((passport) => ({
      ...passport,
      custom: [
        ...passport.custom,
        { id: `custom-${Date.now()}`, name, severity },
      ],
    }));
  };

  const handleRemoveCustomAllergen = (id: string) => {
    updateActiveUserPassport((passport) => ({
      ...passport,
      custom: passport.custom.filter((c) => c.id !== id),
    }));
  };

  const handleCreateUser = (name: string, email: string) => {
    const newUser: UserProfile = {
      id: `user-${Date.now()}`,
      name,
      email,
      createdAt: new Date().toISOString(),
      passport: { allergens: {}, custom: [] },
    };
    setUsers((prev) => [...prev, newUser]);
    setActiveUserId(newUser.id);
  };

  const handleDeleteUser = (userId: string) => {
    if (users.length <= 1) return;
    const remaining = users.filter((u) => u.id !== userId);
    setUsers(remaining);
    if (activeUserId === userId) {
      setActiveUserId(remaining[0].id);
    }
  };

  const handleActivateDemo = () => {
    const exists = users.find((u) => u.id === DEMO_USER.id);
    if (!exists) {
      setUsers((prev) => [DEMO_USER, ...prev]);
    }
    setActiveUserId(DEMO_USER.id);
  };

  const handleRecordScan = (record: ScanRecord) => {
    setScans((prev) => [record, ...prev].slice(0, 60));
  };

  const handleClearHistory = () => {
    setScans((prev) => prev.filter((s) => s.userId !== activeUser.id));
  };

  const handleOpenVenueMenu = (menuVenueId: string) => {
    setSelectedMenuVenueId(menuVenueId);
    setScannerSubTab('menu');
    setActiveTab('scanner');
  };

  const navItems: Array<{ id: TabId; label: string; icon: typeof Home }> = [
    { id: 'home', label: t.tabHome, icon: Home },
    { id: 'passport', label: t.tabPassport, icon: IdCard },
    { id: 'scanner', label: t.tabScanner, icon: ScanBarcode },
    { id: 'directory', label: t.tabDirectory, icon: Store },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#111C18] flex flex-col">
      {/* Compact sticky top header (52px) */}
      <header className="sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-[#E2E8E5]">
        <div className="max-w-5xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5 text-[#0B6B53]" />
            <span className="text-base font-extrabold tracking-tight text-[#111C18]">
              {t.brand}
            </span>
          </button>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#E7ECEA] shrink-0"
          >
            <button
              type="button"
              onClick={() => setLang('mk')}
              className={`min-h-[30px] px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'mk'
                  ? 'bg-white text-[#111C18]'
                  : 'text-[#4B5D56] hover:text-[#111C18]'
              }`}
            >
              MK
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`min-h-[30px] px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-white text-[#111C18]'
                  : 'text-[#4B5D56] hover:text-[#111C18]'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 pt-5 pb-24">
        {activeTab === 'home' && (
          <HomeTab
            user={activeUser}
            lang={lang}
            scans={userScans}
            onScanClick={() => setActiveTab('scanner')}
            onEditPassport={() => setActiveTab('passport')}
            onOpenQr={() => setQrModalOpen(true)}
            onSelectScan={(record) => setInspectedScan(record)}
            onClearHistory={handleClearHistory}
          />
        )}

        {activeTab === 'passport' && (
          <PassportTab
            users={users}
            activeUser={activeUser}
            lang={lang}
            onSelectUser={(id) => setActiveUserId(id)}
            onActivateDemo={handleActivateDemo}
            onCreateUser={handleCreateUser}
            onDeleteUser={handleDeleteUser}
            onSetAllergenSeverity={handleSetAllergenSeverity}
            onAddCustomAllergen={handleAddCustomAllergen}
            onRemoveCustomAllergen={handleRemoveCustomAllergen}
            onOpenQr={() => setQrModalOpen(true)}
          />
        )}

        {activeTab === 'scanner' && (
          <ScannerTab
            user={activeUser}
            lang={lang}
            subTab={scannerSubTab}
            onSubTabChange={setScannerSubTab}
            selectedMenuVenueId={selectedMenuVenueId}
            onSelectMenuVenueId={setSelectedMenuVenueId}
            onRecordScan={handleRecordScan}
          />
        )}

        {activeTab === 'directory' && (
          <DirectoryTab lang={lang} onOpenVenueMenu={handleOpenVenueMenu} />
        )}
      </main>

      {/* Fixed bottom tab bar (64px) */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8E5] pb-safe"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0B6B53]'
                    : 'text-[#5C6F68] hover:text-[#111C18]'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Live Waiter QR Code Modal */}
      <WaiterQrModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        user={activeUser}
        lang={lang}
      />

      {/* History Verdict Detail Modal */}
      {inspectedScan && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setInspectedScan(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full sm:max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-4 sm:p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#4B5D56]">
                {t.recentScans}
              </span>
              <button
                type="button"
                onClick={() => setInspectedScan(null)}
                aria-label={t.closeBtn}
                className="min-w-[40px] min-h-[40px] -mr-2 rounded-xl flex items-center justify-center text-[#4B5D56] hover:bg-[#F1F5F3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <VerdictCard record={inspectedScan} lang={lang} />
          </div>
        </div>
      )}
    </div>
  );
}
