import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {AppConfig, TvPackage} from '../types';
import {sanitizeWhatsappNumber} from '../utils/format';
import {auth, db, handleFirestoreError, OperationType} from './firebase';

function requireFirebaseAdmin(): void {
  const user = auth.currentUser;
  if (!user || user.isAnonymous || !user.email) {
    throw new Error('Akses ditolak! Silakan login terlebih dahulu menggunakan akun Email dan Sandi Firebase.');
  }
}

export const SETTINGS_DOC_PATH = 'settings/main';
export const PACKAGES_COLLECTION = 'packages';

export const DEFAULT_SETTINGS: Pick<AppConfig, 'businessName' | 'whatsappNumber'> = {
  businessName: 'Layanan Parabola & Elektronik',
  whatsappNumber: '628123456789',
};

export const DEFAULT_PACKAGES: Array<TvPackage & {sortOrder: number}> = [
  {
    id: 'kvision-cling-3',
    category: 'K-Vision',
    name: 'Paket Cling 3 Bulan',
    duration: '3 Bulan',
    price: 80000,
    sortOrder: 1,
  },
  {
    id: 'kvision-cling-6',
    category: 'K-Vision',
    name: 'Paket Cling 6 Bulan',
    duration: '6 Bulan',
    price: 120000,
    sortOrder: 2,
  },
  {
    id: 'kvision-cling-12',
    category: 'K-Vision',
    name: 'Paket Cling 12 Bulan',
    duration: '12 Bulan',
    price: 230000,
    sortOrder: 3,
  },
  {
    id: 'basic-3',
    category: 'Nex Parabola',
    name: 'Paket Basic 3 Bulan',
    duration: '3 Bulan',
    price: 80000,
    sortOrder: 4,
  },
  {
    id: 'basic-6',
    category: 'Nex Parabola',
    name: 'Paket Basic 6 Bulan',
    duration: '6 Bulan',
    price: 120000,
    sortOrder: 5,
  },
  {
    id: 'basic-12',
    category: 'Nex Parabola',
    name: 'Paket Basic 12 Bulan',
    duration: '12 Bulan',
    price: 230000,
    sortOrder: 6,
  },
];

export const DEFAULT_CONFIG: AppConfig = {
  businessName: DEFAULT_SETTINGS.businessName,
  whatsappNumber: DEFAULT_SETTINGS.whatsappNumber,
  packages: DEFAULT_PACKAGES.map(({sortOrder: _order, ...pkg}) => pkg),
};

export function formatFirestoreUserError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Akses ditolak oleh Firestore Rules. Pastikan aturan keamanan (firestore.rules) di Firebase Console sudah mengizinkan baca publik dan tulis untuk admin yang login.';
  }
  if (raw.includes('failed-precondition') || raw.includes('unavailable') || raw.includes('offline')) {
    return 'Tidak dapat terhubung ke database Firestore. Periksa koneksi internet atau status database di Firebase Console.';
  }
  return fallback;
}

export function subscribeSettings(
  onData: (settings: {businessName: string; whatsappNumber: string; exists: boolean}) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const ref = doc(db, 'settings', 'main');
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData({
          businessName: DEFAULT_SETTINGS.businessName,
          whatsappNumber: DEFAULT_SETTINGS.whatsappNumber,
          exists: false,
        });
        return;
      }
      const data = snapshot.data();
      const businessName =
        typeof data.businessName === 'string' && data.businessName.trim()
          ? data.businessName.trim()
          : DEFAULT_SETTINGS.businessName;
      const whatsappNumber =
        typeof data.whatsappNumber === 'string' && data.whatsappNumber.trim()
          ? sanitizeWhatsappNumber(data.whatsappNumber)
          : DEFAULT_SETTINGS.whatsappNumber;
      onData({businessName, whatsappNumber, exists: true});
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, SETTINGS_DOC_PATH);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export function subscribePackages(
  onData: (packages: TvPackage[], isEmpty: boolean) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, PACKAGES_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData([], true);
        return;
      }
      const rows = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          category: typeof data.category === 'string' ? data.category.trim() : 'Lainnya',
          name: typeof data.name === 'string' ? data.name.trim() : '',
          duration: typeof data.duration === 'string' ? data.duration.trim() : '-',
          price: typeof data.price === 'number' && Number.isFinite(data.price) ? data.price : 0,
          sortOrder:
            typeof data.sortOrder === 'number' && Number.isFinite(data.sortOrder)
              ? data.sortOrder
              : 999,
        };
      });
      rows.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      const clean: TvPackage[] = rows
        .filter((r) => r.name.length > 0)
        .map(({sortOrder: _order, ...pkg}) => pkg);
      onData(clean, false);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PACKAGES_COLLECTION);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function saveSettingsToFirestore(
  businessName: string,
  whatsappNumber: string,
): Promise<void> {
  requireFirebaseAdmin();
  const cleanName = businessName.trim().slice(0, 80);
  const cleanWa = sanitizeWhatsappNumber(whatsappNumber).slice(0, 16);
  if (!cleanName) {
    throw new Error('Nama usaha wajib diisi.');
  }
  if (!/^[0-9]{9,16}$/.test(cleanWa)) {
    throw new Error('Nomor WhatsApp tidak valid. Gunakan format angka seperti 628123456789.');
  }

  try {
    await setDoc(doc(db, 'settings', 'main'), {
      businessName: cleanName,
      whatsappNumber: cleanWa,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SETTINGS_DOC_PATH);
  }
}

export async function addPackageToFirestore(
  input: {category: string; name: string; duration: string; price: number},
  nextSortOrder: number,
): Promise<string> {
  requireFirebaseAdmin();
  const category = input.category.trim().slice(0, 40);
  const name = input.name.trim().slice(0, 60);
  const duration = (input.duration.trim() || '-').slice(0, 30);
  const price = Math.round(Number(input.price));

  if (!category || !name || !Number.isFinite(price) || price < 0 || price > 100000000) {
    throw new Error('Kategori, nama paket, dan harga harus valid.');
  }

  const pkgId = `pkg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `${PACKAGES_COLLECTION}/${pkgId}`;
  try {
    await setDoc(doc(db, PACKAGES_COLLECTION, pkgId), {
      category,
      name,
      duration,
      price,
      sortOrder: nextSortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return pkgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePackageInFirestore(
  pkgId: string,
  input: {category: string; name: string; duration: string; price: number},
): Promise<void> {
  requireFirebaseAdmin();
  const category = input.category.trim().slice(0, 40);
  const name = input.name.trim().slice(0, 60);
  const duration = (input.duration.trim() || '-').slice(0, 30);
  const price = Math.round(Number(input.price));

  if (!category || !name || !Number.isFinite(price) || price < 0 || price > 100000000) {
    throw new Error('Kategori, nama paket, dan harga harus valid.');
  }

  const path = `${PACKAGES_COLLECTION}/${pkgId}`;
  try {
    await updateDoc(doc(db, PACKAGES_COLLECTION, pkgId), {
      category,
      name,
      duration,
      price,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePackageFromFirestore(pkgId: string): Promise<void> {
  requireFirebaseAdmin();
  const path = `${PACKAGES_COLLECTION}/${pkgId}`;
  try {
    await deleteDoc(doc(db, PACKAGES_COLLECTION, pkgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultDataToFirestore(
  includeSettings: boolean,
  includePackages: boolean,
): Promise<void> {
  requireFirebaseAdmin();
  try {
    const batch = writeBatch(db);
    if (includeSettings) {
      batch.set(doc(db, 'settings', 'main'), {
        businessName: DEFAULT_SETTINGS.businessName,
        whatsappNumber: DEFAULT_SETTINGS.whatsappNumber,
        updatedAt: serverTimestamp(),
      });
    }
    if (includePackages) {
      for (const pkg of DEFAULT_PACKAGES) {
        batch.set(doc(db, PACKAGES_COLLECTION, pkg.id), {
          category: pkg.category,
          name: pkg.name,
          duration: pkg.duration,
          price: pkg.price,
          sortOrder: pkg.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/main & packages');
  }
}
