import {useMemo, useState} from 'react';
import {Check, Copy, ExternalLink, MessageCircle, Tv} from 'lucide-react';
import type {TvPackage} from '../types';
import {buildWhatsappUrl, formatDisplayPhone, formatRupiah, groupPackagesByCategory} from '../utils/format';

interface PackagesSectionProps {
  businessName: string;
  whatsappNumber: string;
  packages: TvPackage[];
}

export function PackagesSection({
  businessName,
  whatsappNumber,
  packages,
}: PackagesSectionProps) {
  const [selectedPackageId, setSelectedPackageId] = useState<string>(packages[0]?.id || '');
  const [buyerName, setBuyerName] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [validationError, setValidationError] = useState('');
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('semua');

  const grouped = useMemo(() => groupPackagesByCategory(packages), [packages]);
  const categories = useMemo(() => grouped.map((g) => g.category), [grouped]);

  const effectiveSelectedId = useMemo(() => {
    if (packages.some((p) => p.id === selectedPackageId)) return selectedPackageId;
    return packages[0]?.id || '';
  }, [packages, selectedPackageId]);

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === effectiveSelectedId) || null,
    [packages, effectiveSelectedId],
  );

  const visibleGroups = useMemo(() => {
    if (activeCategory === 'semua') return grouped;
    return grouped.filter((g) => g.category === activeCategory);
  }, [grouped, activeCategory]);

  const trimmedName = buyerName.trim();
  const trimmedId = customerId.trim();
  const isFormValid = Boolean(trimmedName && trimmedId && selectedPackage);

  const orderMessage = useMemo(() => {
    if (!selectedPackage) return '';
    return [
      `Halo ${businessName}, saya ingin pesan paket TV berbayar:`,
      '',
      `Nama Pembeli: ${trimmedName || '-'}`,
      `Kategori: ${selectedPackage.category}`,
      `Paket: ${selectedPackage.name}`,
      `Harga: ${formatRupiah(selectedPackage.price)}`,
      `No. ID / SMC / Serial Number: ${trimmedId || '-'}`,
      '',
      'Mohon informasi pembayaran dan proses aktivasinya. Terima kasih.',
    ].join('\n');
  }, [businessName, selectedPackage, trimmedName, trimmedId]);

  const whatsappUrl = useMemo(
    () => buildWhatsappUrl(whatsappNumber, orderMessage),
    [whatsappNumber, orderMessage],
  );

  function handleSelectPackage(pkgId: string) {
    setSelectedPackageId(pkgId);
    setOrderConfirmed(false);
    setValidationError('');
  }

  function handleValidateClick() {
    if (!trimmedName) {
      setValidationError('Silakan masukkan Nama Pembeli terlebih dahulu.');
      return;
    }
    if (!selectedPackage) {
      setValidationError('Silakan pilih salah satu paket TV terlebih dahulu.');
      return;
    }
    if (!trimmedId) {
      setValidationError('Silakan masukkan Nomor ID Pelanggan / SMC / Serial Number.');
      return;
    }
    setValidationError('');
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(orderMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="paket-heading" className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">01 · Isi Ulang Cepat</p>
          <h2
            id="paket-heading"
            className="mt-1 text-2xl md:text-3xl font-bold tracking-tight text-navy-900"
          >
            Beli / Isi Paket TV Berbayar
          </h2>
          <p className="mt-2 text-sm md:text-base text-slate-600 leading-relaxed">
            Pilih paket di bawah ini, isi ID pelanggan atau nomor SMC, lalu lanjutkan pesanan langsung via WhatsApp ke{' '}
            <span className="font-mono text-slate-800 tabular-nums">
              {formatDisplayPhone(whatsappNumber)}
            </span>
            .
          </p>
        </div>

        {categories.length > 1 && (
          <div
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start md:self-auto"
            role="tablist"
            aria-label="Filter kategori paket"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'semua'}
              onClick={() => setActiveCategory('semua')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                activeCategory === 'semua'
                  ? 'bg-white text-navy-900 shadow-sm'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              Semua Paket
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat}
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  activeCategory === cat
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {packages.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Tv className="mx-auto h-10 w-10 text-slate-400" strokeWidth={1.5} />
          <h3 className="mt-3 text-base font-semibold text-navy-900">
            Belum ada paket yang tersedia
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Daftar paket TV berbayar sedang diperbarui oleh pemilik usaha.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Grouped package catalog */}
          <div className="lg:col-span-7 space-y-8">
            {visibleGroups.map((group) => (
              <div key={group.category} className="space-y-3">
                <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
                  <h3 className="text-lg font-bold text-navy-900">{group.category}</h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {group.items.length} pilihan paket
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {group.items.map((pkg) => {
                    const isSelected = effectiveSelectedId === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => handleSelectPackage(pkg.id)}
                        aria-pressed={isSelected}
                        className={`group flex flex-col justify-between text-left rounded-xl p-4 min-h-[124px] transition-all border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 ${
                          isSelected
                            ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                            : 'bg-white text-slate-900 border-slate-200 hover:border-navy-700/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`text-xs font-medium ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {pkg.duration}
                          </span>
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-300">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Dipilih
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-400 group-hover:text-navy-700">
                              Pilih
                            </span>
                          )}
                        </div>

                        <div className="mt-4">
                          <div
                            className={`text-sm font-semibold leading-snug ${
                              isSelected ? 'text-white' : 'text-navy-900'
                            }`}
                          >
                            {pkg.name}
                          </div>
                          <div
                            className={`mt-1.5 font-mono text-lg font-bold tabular-nums tracking-tight ${
                              isSelected ? 'text-orange-300' : 'text-accent-600'
                            }`}
                          >
                            {formatRupiah(pkg.price)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Right: Order Form */}
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="border-b border-slate-100 pb-4">
                <h3 className="text-lg font-bold text-navy-900">Formulir Pesanan</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Lengkapi data berikut agar aktivasi paket bisa diproses lebih cepat.
                </p>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="buyer-name"
                    className="block text-sm font-semibold text-navy-900 mb-1.5"
                  >
                    Nama Pembeli
                  </label>
                  <input
                    id="buyer-name"
                    type="text"
                    value={buyerName}
                    onChange={(e) => {
                      setBuyerName(e.target.value);
                      setValidationError('');
                      setOrderConfirmed(false);
                    }}
                    placeholder="Contoh: Budi Santoso"
                    autoComplete="name"
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="package-select"
                    className="block text-sm font-semibold text-navy-900 mb-1.5"
                  >
                    Pilihan Paket
                  </label>
                  <select
                    id="package-select"
                    value={effectiveSelectedId}
                    onChange={(e) => handleSelectPackage(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                  >
                    {grouped.map((group) => (
                      <optgroup key={group.category} label={group.category}>
                        {group.items.map((pkg) => (
                          <option key={pkg.id} value={pkg.id}>
                            {pkg.name} — {formatRupiah(pkg.price)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="customer-id"
                    className="block text-sm font-semibold text-navy-900 mb-1.5"
                  >
                    Nomor ID Pelanggan / Nomor SMC / Serial Number
                  </label>
                  <input
                    id="customer-id"
                    type="text"
                    value={customerId}
                    onChange={(e) => {
                      setCustomerId(e.target.value);
                      setValidationError('');
                      setOrderConfirmed(false);
                    }}
                    placeholder="Contoh: 1234 5678 9012"
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    Dapat dilihat di stiker bawah receiver atau menu Informasi Akun pada TV.
                  </p>
                </div>

                {selectedPackage && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
                    <div>
                      <div className="text-xs text-slate-500">{selectedPackage.category}</div>
                      <div className="font-semibold text-navy-900">{selectedPackage.name}</div>
                    </div>
                    <div className="font-mono text-xl font-bold text-navy-900 tabular-nums">
                      {formatRupiah(selectedPackage.price)}
                    </div>
                  </div>
                )}

                {validationError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
                  >
                    {validationError}
                  </p>
                )}

                {isFormValid ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setValidationError('');
                      setOrderConfirmed(true);
                    }}
                    className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 whitespace-nowrap"
                  >
                    <MessageCircle className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    Pesan via WhatsApp
                    <ExternalLink className="h-3.5 w-3.5 opacity-80 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleValidateClick}
                    className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 whitespace-nowrap"
                  >
                    <MessageCircle className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    Pesan via WhatsApp
                  </button>
                )}

                {isFormValid && (
                  <div className="pt-2 space-y-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        {orderConfirmed
                          ? 'Pesanan siap dikirim di WhatsApp'
                          : 'Ringkasan pesan WhatsApp'}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyMessage}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-navy-700 hover:text-navy-900 min-h-[32px] px-2"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Salin teks
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-xs text-slate-600 leading-relaxed border border-slate-100">
                      {orderMessage}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
