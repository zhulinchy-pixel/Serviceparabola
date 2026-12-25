import {useMemo, useState} from 'react';
import {Check, Copy, ExternalLink, MessageCircle, Tv, Radio, Cpu, Wrench} from 'lucide-react';
import type {DeviceType} from '../types';
import {buildWhatsappUrl, formatDisplayPhone} from '../utils/format';

interface ServiceFormSectionProps {
  businessName: string;
  whatsappNumber: string;
  prefillDevice?: DeviceType;
  prefillComplaint?: string;
}

const DEVICE_OPTIONS: Array<{value: DeviceType; label: string; icon: typeof Radio}> = [
  {value: 'Parabola', label: 'Parabola', icon: Radio},
  {value: 'TV LED', label: 'TV LED', icon: Tv},
  {value: 'Receiver', label: 'Receiver', icon: Cpu},
  {value: 'Elektronik Lain', label: 'Elektronik Lain', icon: Wrench},
];

export function ServiceFormSection({
  businessName,
  whatsappNumber,
  prefillDevice,
  prefillComplaint,
}: ServiceFormSectionProps) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [device, setDevice] = useState<DeviceType>(prefillDevice || 'Parabola');
  const [complaint, setComplaint] = useState(prefillComplaint || '');
  const [validationError, setValidationError] = useState('');
  const [sentNotice, setSentNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const trimmedName = name.trim();
  const trimmedAddress = address.trim();
  const trimmedComplaint = complaint.trim();
  const isValid = Boolean(trimmedName && trimmedAddress && trimmedComplaint);

  const waMessage = useMemo(() => {
    return [
      `Halo ${businessName}, saya ingin memanggil tukang servis:`,
      '',
      `Nama: ${trimmedName || '-'}`,
      `Alamat Lengkap: ${trimmedAddress || '-'}`,
      `Jenis Perangkat: ${device}`,
      `Keluhan: ${trimmedComplaint || '-'}`,
      '',
      'Mohon info jadwal kunjungan dan estimasi biaya pengecekan. Terima kasih.',
    ].join('\n');
  }, [businessName, trimmedName, trimmedAddress, device, trimmedComplaint]);

  const whatsappUrl = useMemo(
    () => buildWhatsappUrl(whatsappNumber, waMessage),
    [whatsappNumber, waMessage],
  );

  function handleValidate() {
    if (!trimmedName) {
      setValidationError('Silakan masukkan Nama Anda.');
      return;
    }
    if (!trimmedAddress) {
      setValidationError('Silakan masukkan Alamat lengkap untuk kunjungan teknisi.');
      return;
    }
    if (!trimmedComplaint) {
      setValidationError('Silakan jelaskan keluhan atau gejala kerusakan perangkat.');
      return;
    }
    setValidationError('');
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(waMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="servis-heading" className="space-y-8">
      <div className="border-b border-slate-200 pb-6 max-w-2xl">
        <p className="text-xs font-medium text-slate-500">02 · Kunjungan Teknisi</p>
        <h2
          id="servis-heading"
          className="mt-1 text-2xl md:text-3xl font-bold tracking-tight text-navy-900"
        >
          Panggil Tukang Servis
        </h2>
        <p className="mt-2 text-sm md:text-base text-slate-600 leading-relaxed">
          Perbaikan antena parabola, TV LED, receiver satelit, maupun elektronik rumah tangga. Isi formulir di bawah untuk terhubung langsung dengan teknisi kami.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Editorial Workshop Visual & Service Info */}
        <div className="lg:col-span-5 flex flex-col rounded-2xl overflow-hidden bg-navy-900 text-white">
          <div className="relative aspect-[4/3] lg:aspect-auto lg:flex-1 min-h-[220px] bg-navy-800 overflow-hidden">
            {!imgFailed ? (
              <img
                src="/src/assets/images/technician_electronics_repair_1798014357809.jpg"
                alt="Meja kerja servis TV LED dan receiver elektronik"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-navy-800 to-navy-950 p-6 text-center">
                <Wrench className="h-12 w-12 text-orange-400" strokeWidth={1.5} />
                <p className="mt-3 text-sm font-medium text-slate-200">
                  Bengkel &amp; Teknisi Lapangan
                </p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <p className="text-xs font-medium text-orange-300">Layanan Perbaikan</p>
              <p className="mt-1 text-lg font-bold text-white leading-snug">
                Datang ke Rumah atau Pengecekan Langsung
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm border-b border-white/10 pb-4">
              <div>
                <div className="font-semibold text-white">Tracking Parabola</div>
                <div className="text-xs text-slate-300 mt-0.5">Arah sinyal, LNB, ganti kabel</div>
              </div>
              <div>
                <div className="font-semibold text-white">Servis TV LED</div>
                <div className="text-xs text-slate-300 mt-0.5">Layar gelap, backlight, mati total</div>
              </div>
              <div>
                <div className="font-semibold text-white">Servis Receiver</div>
                <div className="text-xs text-slate-300 mt-0.5">Mode ON, mata merah, flash ulang</div>
              </div>
              <div>
                <div className="font-semibold text-white">Elektronik Lain</div>
                <div className="text-xs text-slate-300 mt-0.5">Amplifier, STB, adaptor &amp; lainnya</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Kontak WhatsApp Teknisi</span>
              <span className="font-mono text-sm font-semibold text-white tabular-nums">
                {formatDisplayPhone(whatsappNumber)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Service Request Form */}
        <div className="lg:col-span-7">
          <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 md:p-7 flex flex-col justify-between">
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="service-name"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Nama
                </label>
                <input
                  id="service-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setValidationError('');
                    setSentNotice(false);
                  }}
                  placeholder="Nama lengkap Anda"
                  autoComplete="name"
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="service-address"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Alamat Lengkap
                </label>
                <textarea
                  id="service-address"
                  rows={2}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setValidationError('');
                    setSentNotice(false);
                  }}
                  placeholder="Jalan, nomor rumah, RT/RW, desa/kelurahan, dan patokan lokasi"
                  autoComplete="street-address"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20 resize-y"
                />
              </div>

              <div>
                <span className="block text-sm font-semibold text-navy-900 mb-2">
                  Jenis Perangkat
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {DEVICE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = device === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setDevice(opt.value);
                          setSentNotice(false);
                        }}
                        aria-pressed={active}
                        className={`flex min-h-[52px] flex-col items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${
                          active
                            ? 'bg-navy-900 text-white border-navy-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-navy-900'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="whitespace-nowrap">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="service-complaint"
                  className="block text-sm font-semibold text-navy-900 mb-1.5"
                >
                  Keluhan
                </label>
                <textarea
                  id="service-complaint"
                  rows={4}
                  value={complaint}
                  onChange={(e) => {
                    setComplaint(e.target.value);
                    setValidationError('');
                    setSentNotice(false);
                  }}
                  placeholder="Ceritakan gejala kerusakannya. Contoh: Sejak hujan deras semalam sinyal parabola hilang, sudah restart receiver tetap tidak ada siaran."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20 resize-y"
                />
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {validationError && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {validationError}
                </p>
              )}

              {isValid ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setValidationError('');
                    setSentNotice(true);
                  }}
                  className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 whitespace-nowrap"
                >
                  <MessageCircle className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  Kirim via WhatsApp
                  <ExternalLink className="h-3.5 w-3.5 opacity-80 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleValidate}
                  className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-accent-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 whitespace-nowrap"
                >
                  <MessageCircle className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  Kirim via WhatsApp
                </button>
              )}

              {isValid && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      {sentNotice
                        ? 'Formulir siap dikirim melalui WhatsApp'
                        : 'Pratinjau pesan WhatsApp'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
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
                    {waMessage}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
