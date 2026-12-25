import {useEffect, useRef, useState, type FormEvent} from 'react';
import {signInWithEmailAndPassword} from 'firebase/auth';
import {Eye, EyeOff, Lock, X} from 'lucide-react';
import {auth} from '../lib/firebase';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function mapAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'Format email tidak valid.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau sandi salah! Akses ditolak.';
    case 'auth/user-disabled':
      return 'Akun admin ini sedang dinonaktifkan di Firebase Console.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Sandi belum diaktifkan di Firebase Authentication Console.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Silakan coba lagi.';
    default:
      return 'Gagal login. Periksa kembali email, sandi, dan pengaturan Firebase Authentication.';
  }
}

export function AdminLoginModal({isOpen, onClose, onSuccess}: AdminLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEmail('');
      setPassword('');
      setError('');
      setShowPassword(false);
      window.setTimeout(() => emailRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Silakan masukkan email admin.');
      return;
    }
    if (!password) {
      setError('Silakan masukkan sandi admin.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const credential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (!credential.user || credential.user.isAnonymous || !credential.user.email) {
        setError('Akses ditolak! Gunakan akun email dan sandi yang terdaftar di Firebase.');
        return;
      }
      onSuccess();
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : '';
      setError(mapAuthError(code));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between bg-navy-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4.5 w-4.5 text-orange-400" aria-hidden="true" />
            <h2 id="admin-login-title" className="text-base font-bold">
              Login Admin
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela login"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Masuk dengan akun email dan sandi admin yang terdaftar di Firebase Authentication untuk mengelola data di Firestore.
          </p>

          <div>
            <label
              htmlFor="admin-email-input"
              className="block text-sm font-semibold text-navy-900 mb-1.5"
            >
              Email Admin
            </label>
            <input
              ref={emailRef}
              id="admin-email-input"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              placeholder="admin@email.com"
              autoComplete="email"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password-input"
              className="block text-sm font-semibold text-navy-900 mb-1.5"
            >
              Sandi
            </label>
            <div className="relative">
              <input
                id="admin-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Masukkan sandi admin"
                autoComplete="current-password"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-400 hover:text-navy-900"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 min-h-[44px] rounded-xl bg-accent-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-700 transition-colors disabled:opacity-60"
            >
              {isSubmitting ? 'Memeriksa...' : 'Masuk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
