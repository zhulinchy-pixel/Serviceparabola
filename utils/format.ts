import type {TvPackage} from '../types';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace('Rp\u00a0', 'Rp ')
    .replace(/^Rp(?=\d)/, 'Rp ');
}

export function sanitizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  return digits;
}

export function formatDisplayPhone(raw: string): string {
  const clean = sanitizeWhatsappNumber(raw);
  if (!clean) return '-';
  if (clean.startsWith('62')) {
    const rest = clean.slice(2);
    const groups = rest.match(/.{1,4}/g) || [rest];
    return `+62 ${groups.join(' ')}`;
  }
  return `+${clean}`;
}

export function buildWhatsappUrl(phone: string, message: string): string {
  const cleanPhone = sanitizeWhatsappNumber(phone);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export function groupPackagesByCategory(packages: TvPackage[]): Array<{
  category: string;
  items: TvPackage[];
}> {
  const map = new Map<string, TvPackage[]>();
  for (const pkg of packages) {
    const key = pkg.category.trim() || 'Lainnya';
    const existing = map.get(key);
    if (existing) {
      existing.push(pkg);
    } else {
      map.set(key, [pkg]);
    }
  }
  return Array.from(map.entries()).map(([category, items]) => ({category, items}));
}
