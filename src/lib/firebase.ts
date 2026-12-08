import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getFunctions, type Functions } from 'firebase/functions';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim() || undefined,
};

function isPlaceholderValue(value: string): boolean {
  return (
    !value ||
    value.startsWith('your-') ||
    value.startsWith('YOUR_') ||
    value.includes('your-project-id')
  );
}

function resolveFirebaseConfigStatus(): {
  isConfigured: boolean;
  reason: string | null;
} {
  const requiredEntries: Array<[string, string]> = [
    ['VITE_FIREBASE_API_KEY', firebaseConfig.apiKey],
    ['VITE_FIREBASE_AUTH_DOMAIN', firebaseConfig.authDomain],
    ['VITE_FIREBASE_PROJECT_ID', firebaseConfig.projectId],
    ['VITE_FIREBASE_STORAGE_BUCKET', firebaseConfig.storageBucket],
    ['VITE_FIREBASE_MESSAGING_SENDER_ID', firebaseConfig.messagingSenderId],
    ['VITE_FIREBASE_APP_ID', firebaseConfig.appId],
  ];

  const missingKeys = requiredEntries
    .filter(([, val]) => isPlaceholderValue(val))
    .map(([key]) => key);

  if (missingKeys.length > 0) {
    return {
      isConfigured: false,
      reason: `Configure ${missingKeys.join(', ')} in .env.local before continuing.`,
    };
  }

  return { isConfigured: true, reason: null };
}

export const firebaseConfigStatus = resolveFirebaseConfigStatus();
export const isFirebaseConfigured = firebaseConfigStatus.isConfigured;
export const isGoogleAuthEnabled = import.meta.env.VITE_ENABLE_GOOGLE_AUTH === 'true';

const functionsRegion =
  import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION?.trim() || 'asia-south1';

export const firebaseApp: FirebaseApp | null = isFirebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const auth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null;

if (auth && typeof window !== 'undefined') {
  void setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to default persistence if storage is restricted
  });
}

export const db: Firestore | null = firebaseApp ? getFirestore(firebaseApp) : null;
export const storage: FirebaseStorage | null = firebaseApp ? getStorage(firebaseApp) : null;
export const functions: Functions | null = firebaseApp
  ? getFunctions(firebaseApp, functionsRegion)
  : null;

export const googleProvider: GoogleAuthProvider | null =
  firebaseApp && isGoogleAuthEnabled ? new GoogleAuthProvider() : null;

if (googleProvider) {
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export function requireFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error(
      firebaseConfigStatus.reason ??
        'Firebase Authentication is not configured in .env.local.'
    );
  }
  return auth;
}

export function requireFirestore(): Firestore {
  if (!db) {
    throw new Error(
      firebaseConfigStatus.reason ??
        'Cloud Firestore is not configured in .env.local.'
    );
  }
  return db;
}

export function requireStorage(): FirebaseStorage {
  if (!storage) {
    throw new Error(
      firebaseConfigStatus.reason ??
        'Firebase Storage is not configured in .env.local.'
    );
  }
  return storage;
}

export function requireFunctions(): Functions {
  if (!functions) {
    throw new Error(
      firebaseConfigStatus.reason ??
        'Firebase Cloud Functions is not configured in .env.local.'
    );
  }
  return functions;
}

export default firebaseApp;
