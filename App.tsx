import {useEffect, useRef, useState} from 'react';
import {onAuthStateChanged, signOut, type User} from 'firebase/auth';
import {MessageSquareText, Tv, Wrench} from 'lucide-react';
import {AdminDashboard} from './components/AdminDashboard';
import {AdminLoginModal} from './components/AdminLoginModal';
import {AiAssistantSection} from './components/AiAssistantSection';
import {PackagesSection} from './components/PackagesSection';
import {ServiceFormSection} from './components/ServiceFormSection';
import {auth} from './lib/firebase';
import {
  DEFAULT_CONFIG,
  formatFirestoreUserError,
  subscribePackages,
  subscribeSettings,
} from './lib/firestoreStore';
import type {ActiveTab, AppConfig, DeviceType} from './types';
import {formatDisplayPhone} from './utils/format';

const NAV_ITEMS: Array<{id: ActiveTab; label: string; shortLabel: string; icon: typeof Tv}> = [
  {id: 'paket', label: 'Paket TV Berbayar', shortLabel: 'Paket TV', icon: Tv},
  {id: 'servis', label: 'Panggil Servis', shortLabel: 'Servis', icon: Wrench},
  {id: 'ai', label: 'Asisten Teknisi AI', shortLabel: 'Asisten AI', icon: MessageSquareText},
];

export default function App() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [packagesLoaded, setPackagesLoaded] = useState(false);
  const [settingsExistInDb, setSettingsExistInDb] = useState(false);
  const [packagesEmptyInDb, setPackagesEmptyInDb] = useState(true);
  const [firestoreError, setFirestoreError] = useState('');

  const [activeTab, setActiveTab] = useState<ActiveTab>('paket');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Handoff state from AI assistant to Service form
  const [servicePrefill, setServicePrefill] = useState<{
    device?: DeviceType;
    complaint?: string;
    key: number;
  }>({key: 0});

  // Firebase Auth state
  const [authReady, setAuthReady] = useState(false);
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Hidden 5-rapid-click trigger on main hero title to open Firebase admin login
  const titleTapCountRef = useRef(0);
  const titleTapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (titleTapTimerRef.current !== null) {
        window.clearTimeout(titleTapTimerRef.current);
      }
    };
  }, []);

  // Listen to Firebase Auth state (only non-anonymous Email/Password accounts granted Admin)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser && !currentUser.isAnonymous && Boolean(currentUser.email)) {
        setAdminUser(currentUser);
      } else {
        setAdminUser(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe live to public Firestore settings & packages (no login required)
  useEffect(() => {
    const unsubSettings = subscribeSettings(
      ({businessName, whatsappNumber, exists}) => {
        setConfig((prev) => ({
          ...prev,
          businessName,
          whatsappNumber,
        }));
        setSettingsExistInDb(exists);
        setSettingsLoaded(true);
        setFirestoreError('');
      },
      (err) => {
        setSettingsLoaded(true);
        setFirestoreError(
          formatFirestoreUserError(err, 'Gagal membaca pengaturan usaha dari Firestore.'),
        );
      },
    );

    const unsubPackages = subscribePackages(
      (packages, isEmpty) => {
        setConfig((prev) => ({
          ...prev,
          packages: isEmpty ? DEFAULT_CONFIG.packages : packages,
        }));
        setPackagesEmptyInDb(isEmpty);
        setPackagesLoaded(true);
        setFirestoreError('');
      },
      (err) => {
        setPackagesLoaded(true);
        setFirestoreError(
          formatFirestoreUserError(err, 'Gagal membaca daftar paket dari Firestore.'),
        );
      },
    );

    return () => {
      unsubSettings();
      unsubPackages();
    };
  }, []);

  // Keep HTML document title synced with configured business title
  useEffect(() => {
    document.title = config.businessName || 'Layanan Parabola & Elektronik';
  }, [config.businessName]);

  function handleHeroTitleClick() {
    if (titleTapTimerRef.current !== null) {
      window.clearTimeout(titleTapTimerRef.current);
    }
    titleTapCountRef.current += 1;
    if (titleTapCountRef.current >= 5) {
      titleTapCountRef.current = 0;
      titleTapTimerRef.current = null;
      setIsLoginModalOpen(true);
      return;
    }
    titleTapTimerRef.current = window.setTimeout(() => {
      titleTapCountRef.current = 0;
      titleTapTimerRef.current = null;
    }, 1500);
  }

  function handleSwitchTab(tab: ActiveTab) {
    setActiveTab(tab);
    const contentEl = document.getElementById('layanan-utama');
    if (contentEl && window.scrollY > 280) {
      contentEl.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  }

  function handleRequestServiceFromAi(device: DeviceType, complaint: string) {
    setServicePrefill((prev) => ({
      device,
      complaint,
      key: prev.key + 1,
    }));
    setActiveTab('servis');
    const contentEl = document.getElementById('layanan-utama');
    if (contentEl) {
      contentEl.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  }

  function handleAdminLoginSuccess() {
    setIsLoginModalOpen(false);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  async function handleAdminLogout() {
    try {
      await signOut(auth);
    } catch {
      // Tetap kembalikan ke halaman pelanggan jika signOut gagal sesaat
      setAdminUser(null);
    }
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  const isLoadingConfig = !settingsLoaded || !packagesLoaded;

  // Dedicated Admin View (strictly blocked unless signed in via Firebase Auth Email/Password)
  if (authReady && adminUser && !adminUser.isAnonymous && Boolean(adminUser.email)) {
    return (
      <AdminDashboard
        user={adminUser}
        config={config}
        settingsExistInDb={settingsExistInDb}
        packagesEmptyInDb={packagesEmptyInDb}
        firestoreError={firestoreError}
        onLogout={() => void handleAdminLogout()}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 md:pb-0">
      {/* Top Bar: strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="mx-auto flex h-14 md:h-16 max-w-6xl items-center justify-between gap-4 md:gap-8 px-4 sm:px-6">
          {/* Zone 1: Single text wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            className="text-base md:text-lg font-extrabold tracking-tight text-navy-900 whitespace-nowrap truncate max-w-[230px] sm:max-w-[340px]"
          >
            {config.businessName}
          </a>

          {/* Zone 2: Clean single-line text nav links (Desktop) */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600"
            aria-label="Menu utama"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-accent-600 text-navy-900'
                      : 'border-transparent hover:text-navy-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchTab('servis')}
              className="inline-flex min-h-[38px] md:min-h-[40px] items-center justify-center rounded-lg bg-accent-600 px-3.5 md:px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-accent-700 whitespace-nowrap shrink-0"
            >
              Panggil Servis
            </button>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <div id="top" className="relative bg-navy-900 text-white overflow-hidden">
        {!heroImgFailed && (
          <img
            src="/src/assets/images/hero_parabola_service_1798014357434.jpg"
            alt="Teknisi memeriksa antena parabola di atap rumah"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/92 via-navy-900/82 to-navy-900/50" />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14 md:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-orange-300">
              Servis Parabola · TV LED &amp; Receiver · Paket TV Berbayar
            </p>
            <h1
              onClick={handleHeroTitleClick}
              className="mt-2.5 text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.12] [text-wrap:balance] select-none"
            >
              {config.businessName}
            </h1>
            <p className="mt-3.5 text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
              Pesan isi ulang paket K-Vision dan Nex Parabola, panggil teknisi servis ke rumah, atau konsultasi diagnosa kerusakan awal bersama Asisten Teknisi AI.
            </p>

            {/* Primary 3-menu switcher visible above the fold */}
            <div
              className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-2xl"
              role="tablist"
              aria-label="Pilih layanan utama"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(item.id);
                      const el = document.getElementById('layanan-utama');
                      el?.scrollIntoView({behavior: 'smooth', block: 'start'});
                    }}
                    className={`flex min-h-[50px] items-center gap-2.5 rounded-xl px-4 py-3 text-left text-sm font-bold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                      active
                        ? 'bg-accent-600 text-white shadow-sm'
                        : 'bg-white/12 text-white hover:bg-white/20 backdrop-blur-sm border border-white/15'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main
        id="layanan-utama"
        className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8 sm:py-12 scroll-mt-16"
      >
        {firestoreError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
          >
            {firestoreError}
          </div>
        )}

        {isLoadingConfig ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Memuat layanan dan daftar paket dari Firestore...
          </div>
        ) : (
          <>
            {activeTab === 'paket' && (
              <PackagesSection
                businessName={config.businessName}
                whatsappNumber={config.whatsappNumber}
                packages={config.packages}
              />
            )}

            {activeTab === 'servis' && (
              <ServiceFormSection
                key={servicePrefill.key}
                businessName={config.businessName}
                whatsappNumber={config.whatsappNumber}
                prefillDevice={servicePrefill.device}
                prefillComplaint={servicePrefill.complaint}
              />
            )}

            {activeTab === 'ai' && (
              <AiAssistantSection
                businessName={config.businessName}
                onRequestService={handleRequestServiceFromAi}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 text-center sm:text-left">
            <span className="font-semibold text-navy-900">{config.businessName}</span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums">
              WhatsApp: {formatDisplayPhone(config.whatsappNumber)}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span>© {new Date().getFullYear()} Hak Cipta Dilindungi</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="Navigasi bawah layar HP"
      >
        <div className="grid grid-cols-3 h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  active ? 'text-accent-600' : 'text-slate-500 hover:text-navy-900'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Admin Firebase Email/Password Login Modal */}
      <AdminLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={handleAdminLoginSuccess}
      />
    </div>
  );
}
