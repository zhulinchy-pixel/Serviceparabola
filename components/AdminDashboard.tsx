import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  type User,
} from 'firebase/auth';
import {
  Check,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  addPackageToFirestore,
  deletePackageFromFirestore,
  formatFirestoreUserError,
  saveSettingsToFirestore,
  seedDefaultDataToFirestore,
  updatePackageInFirestore,
} from '../lib/firestoreStore';
import type {AppConfig, TvPackage} from '../types';
import {formatDisplayPhone, formatRupiah, sanitizeWhatsappNumber} from '../utils/format';

interface AdminDashboardProps {
  user: User;
  config: AppConfig;
  settingsExistInDb: boolean;
  packagesEmptyInDb: boolean;
  firestoreError: string;
  onLogout: () => void;
}

function mapPasswordChangeError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Sandi saat ini salah. Gagal mengubah sandi.';
    case 'auth/weak-password':
      return 'Sandi baru terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.';
    case 'auth/requires-recent-login':
      return 'Demi keamanan, silakan logout dan login kembali sebelum mengganti sandi.';
    default:
      return 'Gagal mengganti sandi akun admin. Silakan coba lagi.';
  }
}

export function AdminDashboard({
  user,
  config,
  settingsExistInDb,
  packagesEmptyInDb,
  firestoreError,
  onLogout,
}: AdminDashboardProps) {
  // Settings form state
  const [businessName, setBusinessName] = useState(config.businessName);
  const [whatsappNumber, setWhatsappNumber] = useState(config.whatsappNumber);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Sync settings form when live Firestore snapshot changes
  useEffect(() => {
    setBusinessName(config.businessName);
    setWhatsappNumber(config.whatsappNumber);
  }, [config.businessName, config.whatsappNumber]);

  // Seed default data state
  const [seeding, setSeeding] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Add package form state
  const [newCategory, setNewCategory] = useState('K-Vision');
  const [newName, setNewName] = useState('');
  const [newDuration, setNewDuration] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [addingPkg, setAddingPkg] = useState(false);
  const [pkgFeedback, setPkgFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState('');
  const [editName, setEditName] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Inline delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Change password state (Firebase Auth)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassFields, setShowPassFields] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const existingCategories = useMemo(() => {
    const set = new Set<string>(['K-Vision', 'Nex Parabola']);
    config.packages.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [config.packages]);

  async function handleSeedDefaults() {
    setSeeding(true);
    setSeedFeedback(null);
    try {
      await seedDefaultDataToFirestore(!settingsExistInDb, packagesEmptyInDb);
      setSeedFeedback({
        type: 'success',
        text: 'Data awal berhasil disimpan ke Firestore.',
      });
    } catch (err) {
      setSeedFeedback({
        type: 'error',
        text: formatFirestoreUserError(err, 'Gagal menyimpan data awal ke Firestore.'),
      });
    } finally {
      setSeeding(false);
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    const cleanName = businessName.trim();
    const cleanWa = sanitizeWhatsappNumber(whatsappNumber);

    if (!cleanName || cleanName.length > 80) {
      setSettingsFeedback({
        type: 'error',
        text: 'Nama usaha wajib diisi (maksimal 80 karakter).',
      });
      return;
    }
    if (!/^[0-9]{9,16}$/.test(cleanWa)) {
      setSettingsFeedback({
        type: 'error',
        text: 'Nomor WhatsApp tidak valid. Gunakan format seperti 628123456789.',
      });
      return;
    }

    setSavingSettings(true);
    setSettingsFeedback(null);

    try {
      await saveSettingsToFirestore(cleanName, cleanWa);
      setSettingsFeedback({
        type: 'success',
        text: 'Pengaturan tersimpan permanen di Firestore dan langsung tampil di halaman pelanggan.',
      });
    } catch (err) {
      setSettingsFeedback({
        type: 'error',
        text: formatFirestoreUserError(err, 'Gagal menyimpan pengaturan usaha ke Firestore.'),
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddPackage(e: FormEvent) {
    e.preventDefault();
    const parsedPrice = Number(newPrice.replace(/\D/g, ''));
    if (
      !newCategory.trim() ||
      !newName.trim() ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice <= 0
    ) {
      setPkgFeedback({
        type: 'error',
        text: 'Kategori, nama paket, dan harga (lebih dari 0) wajib diisi.',
      });
      return;
    }

    setAddingPkg(true);
    setPkgFeedback(null);

    try {
      await addPackageToFirestore(
        {
          category: newCategory.trim(),
          name: newName.trim(),
          duration: newDuration.trim() || '-',
          price: parsedPrice,
        },
        Date.now(),
      );
      setNewName('');
      setNewDuration('');
      setNewPrice('');
      setPkgFeedback({
        type: 'success',
        text: 'Paket baru berhasil disimpan ke Firestore.',
      });
    } catch (err) {
      setPkgFeedback({
        type: 'error',
        text: formatFirestoreUserError(err, 'Gagal menambahkan paket baru ke Firestore.'),
      });
    } finally {
      setAddingPkg(false);
    }
  }

  function startEdit(pkg: TvPackage) {
    setEditingId(pkg.id);
    setEditCategory(pkg.category);
    setEditName(pkg.name);
    setEditDuration(pkg.duration);
    setEditPrice(String(pkg.price));
    setConfirmDeleteId(null);
    setPkgFeedback(null);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function handleSaveEdit(pkgId: string) {
    const parsedPrice = Number(editPrice.replace(/\D/g, ''));
    if (
      !editCategory.trim() ||
      !editName.trim() ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0
    ) {
      setPkgFeedback({
        type: 'error',
        text: 'Kategori, nama paket, dan harga harus valid.',
      });
      return;
    }

    setSavingEdit(true);
    setPkgFeedback(null);

    try {
      await updatePackageInFirestore(pkgId, {
        category: editCategory.trim(),
        name: editName.trim(),
        duration: editDuration.trim() || '-',
        price: parsedPrice,
      });
      setEditingId(null);
      setPkgFeedback({
        type: 'success',
        text: 'Perubahan harga dan detail paket tersimpan ke Firestore.',
      });
    } catch (err) {
      setPkgFeedback({
        type: 'error',
        text: formatFirestoreUserError(err, 'Gagal memperbarui paket di Firestore.'),
      });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(pkgId: string) {
    setDeletingId(pkgId);
    setPkgFeedback(null);

    try {
      await deletePackageFromFirestore(pkgId);
      setConfirmDeleteId(null);
      setPkgFeedback({
        type: 'success',
        text: 'Paket berhasil dihapus dari Firestore.',
      });
    } catch (err) {
      setPkgFeedback({
        type: 'error',
        text: formatFirestoreUserError(err, 'Gagal menghapus paket dari Firestore.'),
      });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!user.email) {
      setPasswordFeedback({
        type: 'error',
        text: 'Akun saat ini tidak memiliki email untuk ganti sandi.',
      });
      return;
    }
    if (!currentPassword) {
      setPasswordFeedback({type: 'error', text: 'Sandi saat ini wajib diisi.'});
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: 'error',
        text: 'Sandi baru minimal 6 karakter (ketentuan Firebase Auth).',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({type: 'error', text: 'Konfirmasi sandi baru tidak cocok.'});
      return;
    }

    setSavingPassword(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'success',
        text: 'Sandi akun admin berhasil diperbarui di Firebase Authentication.',
      });
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : '';
      setPasswordFeedback({
        type: 'error',
        text: mapPasswordChangeError(code),
      });
    } finally {
      setSavingPassword(false);
    }
  }

  if (!user || user.isAnonymous || !user.email) {
    return null;
  }

  const displayedPackages = packagesEmptyInDb ? [] : config.packages;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-30 bg-navy-900 text-white border-b border-white/10">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-base sm:text-lg font-bold tracking-tight">
              Menu Admin
            </h1>
            {user.email && (
              <p className="truncate text-xs text-slate-300">{user.email}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8 space-y-8">
        {firestoreError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {firestoreError}
          </div>
        )}

        {/* One-click seed banner when Firestore collections are empty */}
        {(!settingsExistInDb || packagesEmptyInDb) && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <Database className="h-5 w-5 text-accent-600 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-navy-900">
                  Data awal belum tersimpan di Firestore
                </h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Klik tombol di samping untuk menyimpan pengaturan awal (Layanan Parabola &amp; Elektronik) dan 6 paket K-Vision &amp; Nex Parabola ke database Firestore Anda.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDefaults()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-accent-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-accent-700 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {seeding ? 'Menyimpan...' : 'Simpan Data Awal ke Firestore'}
            </button>
          </div>
        )}

        {seedFeedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              seedFeedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {seedFeedback.text}
          </div>
        )}

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-medium text-slate-500">Judul Aplikasi Aktif</p>
            <p className="mt-1 text-base font-bold text-navy-900 truncate">
              {config.businessName}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Nomor WhatsApp Tujuan</p>
            <p className="mt-1 font-mono text-base font-bold text-navy-900 tabular-nums">
              {formatDisplayPhone(config.whatsappNumber)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Paket di Firestore</p>
            <p className="mt-1 font-mono text-base font-bold text-navy-900 tabular-nums">
              {displayedPackages.length} paket
            </p>
          </div>
        </div>

        {/* 1. Settings Card: WhatsApp & Business Name */}
        <section
          aria-labelledby="admin-settings-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 id="admin-settings-heading" className="text-lg font-bold text-navy-900">
              1. Pengaturan Nama Usaha &amp; Nomor WhatsApp
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Perubahan langsung tersimpan permanen ke Firestore dan aktif di halaman pelanggan.
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admin-business-name"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Nama Usaha / Judul Aplikasi
                </label>
                <input
                  id="admin-business-name"
                  type="text"
                  maxLength={80}
                  value={businessName}
                  onChange={(e) => {
                    setBusinessName(e.target.value);
                    setSettingsFeedback(null);
                  }}
                  placeholder="Contoh: Layanan Parabola & Elektronik"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-wa-number"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Nomor WhatsApp Tujuan
                </label>
                <input
                  id="admin-wa-number"
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => {
                    setWhatsappNumber(e.target.value);
                    setSettingsFeedback(null);
                  }}
                  placeholder="Contoh: 628123456789"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Format internasional tanpa tanda + (awalan 0 akan otomatis diubah menjadi 62).
                </p>
              </div>
            </div>

            {settingsFeedback && (
              <div
                role="status"
                className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                  settingsFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {settingsFeedback.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-700 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          </form>
        </section>

        {/* 2. Package Management Card */}
        <section
          aria-labelledby="admin-packages-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6"
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 id="admin-packages-heading" className="text-lg font-bold text-navy-900">
              2. Kelola Paket TV Berbayar
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Tambah paket baru, ubah harga paket yang ada, atau hapus paket langsung di database Firestore.
            </p>
          </div>

          {/* Add New Package Form */}
          <form
            onSubmit={handleAddPackage}
            className="rounded-xl bg-slate-50 border border-slate-200 p-4 sm:p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-navy-900">Tambah Paket Baru</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="new-pkg-category"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Kategori
                </label>
                <input
                  id="new-pkg-category"
                  list="category-suggestions"
                  type="text"
                  maxLength={40}
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="K-Vision / Nex Parabola"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
                <datalist id="category-suggestions">
                  {existingCategories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="new-pkg-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Paket
                </label>
                <input
                  id="new-pkg-name"
                  type="text"
                  maxLength={60}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Paket Cling 1 Bulan"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="new-pkg-duration"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Durasi
                </label>
                <input
                  id="new-pkg-duration"
                  type="text"
                  maxLength={30}
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  placeholder="Contoh: 1 Bulan"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="new-pkg-price"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Harga (Rp)
                </label>
                <input
                  id="new-pkg-price"
                  type="number"
                  min={0}
                  step={500}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Contoh: 50000"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={addingPkg}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-sm font-bold text-white hover:bg-navy-800 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {addingPkg ? 'Menambahkan...' : 'Tambah Paket'}
              </button>
            </div>
          </form>

          {pkgFeedback && (
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                pkgFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {pkgFeedback.text}
            </div>
          )}

          {/* Existing Packages Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 pr-4">Kategori</th>
                  <th className="py-3 pr-4">Nama Paket</th>
                  <th className="py-3 pr-4">Durasi</th>
                  <th className="py-3 pr-4 text-right">Harga</th>
                  <th className="py-3 pl-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {displayedPackages.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Belum ada paket TV tersimpan di Firestore. Klik &ldquo;Simpan Data Awal ke Firestore&rdquo; di atas atau tambahkan paket baru.
                    </td>
                  </tr>
                ) : (
                  displayedPackages.map((pkg) => {
                    const isEditing = editingId === pkg.id;
                    const isConfirmingDelete = confirmDeleteId === pkg.id;

                    if (isEditing) {
                      return (
                        <tr key={pkg.id} className="bg-slate-50/80">
                          <td className="py-3 pr-2 align-middle">
                            <input
                              type="text"
                              maxLength={40}
                              aria-label="Edit kategori paket"
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                              className="w-full min-w-[110px] min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                            />
                          </td>
                          <td className="py-3 pr-2 align-middle">
                            <input
                              type="text"
                              maxLength={60}
                              aria-label="Edit nama paket"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full min-w-[140px] min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                            />
                          </td>
                          <td className="py-3 pr-2 align-middle">
                            <input
                              type="text"
                              maxLength={30}
                              aria-label="Edit durasi paket"
                              value={editDuration}
                              onChange={(e) => setEditDuration(e.target.value)}
                              className="w-full min-w-[90px] min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                            />
                          </td>
                          <td className="py-3 pr-2 align-middle">
                            <input
                              type="number"
                              min={0}
                              step={500}
                              aria-label="Edit harga paket"
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              className="w-full min-w-[100px] min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-right font-mono text-sm"
                            />
                          </td>
                          <td className="py-3 pl-2 align-middle text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => void handleSaveEdit(pkg.id)}
                                aria-label="Simpan perubahan"
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-accent-600 px-3 text-xs font-bold text-white hover:bg-accent-700 disabled:opacity-60"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                aria-label="Batal edit"
                                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={pkg.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                          {pkg.category}
                        </td>
                        <td className="py-3.5 pr-4 font-semibold text-navy-900 whitespace-nowrap">
                          {pkg.name}
                        </td>
                        <td className="py-3.5 pr-4 text-slate-600 whitespace-nowrap">
                          {pkg.duration}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono font-bold text-navy-900 tabular-nums whitespace-nowrap">
                          {formatRupiah(pkg.price)}
                        </td>
                        <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === pkg.id}
                                onClick={() => void handleDelete(pkg.id)}
                                className="inline-flex min-h-[36px] items-center rounded-lg bg-red-600 px-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                              >
                                {deletingId === pkg.id ? 'Menghapus...' : 'Ya, Hapus'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEdit(pkg)}
                                aria-label={`Ubah ${pkg.name}`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-navy-900 hover:bg-slate-100 transition-colors"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(pkg.id)}
                                aria-label={`Hapus ${pkg.name}`}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Hapus
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Change Admin Password Card (Firebase Auth) */}
        <section
          aria-labelledby="admin-password-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 id="admin-password-heading" className="text-lg font-bold text-navy-900">
                3. Ganti Sandi Akun Admin
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Ubah sandi akun Firebase Authentication Anda ({user.email || 'Admin'}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPassFields((prev) => !prev)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 self-start sm:self-auto whitespace-nowrap shrink-0"
            >
              {showPassFields ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Sembunyikan Sandi
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Tampilkan Sandi
                </>
              )}
            </button>
          </div>

          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="current-admin-password"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Sandi Saat Ini
                </label>
                <input
                  id="current-admin-password"
                  type={showPassFields ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPasswordFeedback(null);
                  }}
                  placeholder="Masukkan sandi saat ini"
                  autoComplete="current-password"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="new-admin-password"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Sandi Baru
                </label>
                <input
                  id="new-admin-password"
                  type={showPassFields ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPasswordFeedback(null);
                  }}
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-admin-password"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Ulangi Sandi Baru
                </label>
                <input
                  id="confirm-admin-password"
                  type={showPassFields ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPasswordFeedback(null);
                  }}
                  placeholder="Ketik ulang sandi baru"
                  autoComplete="new-password"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>
            </div>

            {passwordFeedback && (
              <div
                role="status"
                className={`rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                  passwordFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {passwordFeedback.text}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {savingPassword ? 'Menyimpan...' : 'Simpan Sandi Baru'}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
