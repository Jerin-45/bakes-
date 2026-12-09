import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail as firebaseSendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword as firebaseUpdatePassword,
  updateProfile as firebaseUpdateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  firebaseConfigStatus,
  googleProvider,
  isFirebaseConfigured,
  isGoogleAuthEnabled,
  requireFirebaseAuth,
  requireFirestore,
} from '@/firebase';

export type UserRole = 'customer' | 'admin';

export interface ProfileSummary {
  fullName: string | null;
  email: string | null;
  phone: string | null;
}

export interface RegisterCustomerInput {
  fullName: string;
  email: string;
  mobileNumber: string;
  password: string;
}

export interface RegisterCustomerResult {
  needsEmailVerification: boolean;
}

export interface AdminVerificationResult {
  uid: string;
  name: string;
  email: string;
}

interface AuthContextValue {
  user: User | null;
  role: UserRole | null;
  profile: ProfileSummary | null;
  isAdmin: boolean;
  isEmailVerified: boolean;
  isLoading: boolean;
  signInWithPassword: (email: string, password: string) => Promise<UserRole | null>;
  signInAdminWithPassword: (
    email: string,
    password: string
  ) => Promise<AdminVerificationResult>;
  signUpCustomer: (input: RegisterCustomerInput) => Promise<RegisterCustomerResult>;
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  resendVerificationEmail: (email?: string) => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  updatePassword: (newPassword: string, oobCode?: string | null) => Promise<void>;
  updateProfile: (updates: { fullName: string; phone: string }) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyFirebaseError(err: unknown): Error {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return new Error('Invalid email or password. Please check your credentials and try again.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/user-disabled':
      return new Error('This account has been disabled in Firebase Authentication.');
    case 'auth/operation-not-allowed':
      return new Error('Email/Password sign-in is not enabled in Firebase Authentication.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email address already exists.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a moment before trying again.');
    case 'auth/network-request-failed':
      return new Error('Network error reaching Firebase. Check your internet connection.');
    case 'auth/weak-password':
      return new Error(
        'Password is too weak. Please choose at least 8 characters with letters and numbers.'
      );
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return new Error(
        'This password reset link is invalid or has expired. Please request a new one.'
      );
    case 'auth/popup-closed-by-user':
      return new Error('Google sign-in popup was closed before completing.');
    case 'permission-denied':
    case 'firestore/permission-denied':
      return new Error(
        'Firestore permission denied while verifying authorisation. Deploy updated Firestore rules and confirm your admins/{uid} document.'
      );
    case 'unavailable':
      return new Error('Cloud Firestore is temporarily unavailable. Please try again.');
    default:
      return err instanceof Error ? err : new Error('Authentication failed. Please try again.');
  }
}

async function fetchActiveAdminRecord(
  uid: string
): Promise<{ isActiveAdmin: boolean; name: string | null; email: string | null; reason?: string }> {
  if (!db) {
    return { isActiveAdmin: false, name: null, email: null, reason: 'Firestore unavailable.' };
  }

  const adminRef = doc(db, 'admins', uid);
  const adminSnap = await getDoc(adminRef);

  if (!adminSnap.exists()) {
    return {
      isActiveAdmin: false,
      name: null,
      email: null,
      reason: 'No matching administrator document found at admins/{uid}.',
    };
  }

  const data = adminSnap.data();
  if (data.role !== 'admin') {
    return {
      isActiveAdmin: false,
      name: typeof data.name === 'string' ? data.name : null,
      email: typeof data.email === 'string' ? data.email : null,
      reason: 'Administrator record does not have role "admin".',
    };
  }

  if (data.active !== true) {
    return {
      isActiveAdmin: false,
      name: typeof data.name === 'string' ? data.name : null,
      email: typeof data.email === 'string' ? data.email : null,
      reason: 'This administrator account is marked inactive (active !== true).',
    };
  }

  return {
    isActiveAdmin: true,
    name: typeof data.name === 'string' ? data.name : 'Sweet Fix Admin',
    email: typeof data.email === 'string' ? data.email : null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured);

  const loadUserMetadata = async (
    firebaseUser: User,
    strictRoleRead = false
  ): Promise<UserRole | null> => {
    try {
      // 1. Check authoritative admins/{uid} collection first
      try {
        const adminCheck = await fetchActiveAdminRecord(firebaseUser.uid);
        if (adminCheck.isActiveAdmin) {
          setRole('admin');
          setProfile({
            fullName: adminCheck.name ?? firebaseUser.displayName ?? 'Sweet Fix Admin',
            email: adminCheck.email ?? firebaseUser.email,
            phone: null,
          });
          return 'admin';
        }
      } catch (adminErr) {
        if (strictRoleRead) {
          throw friendlyFirebaseError(adminErr);
        }
      }

      // 2. Otherwise treat authenticated user as a customer
      if (db) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const data = userSnap.data();
          setProfile({
            fullName:
              typeof data.fullName === 'string'
                ? data.fullName
                : firebaseUser.displayName,
            email:
              typeof data.email === 'string' ? data.email : firebaseUser.email,
            phone: typeof data.phone === 'string' ? data.phone : null,
          });
        } else {
          const nowIso = new Date().toISOString();
          await setDoc(
            userRef,
            {
              fullName: firebaseUser.displayName ?? 'Valued Customer',
              email: firebaseUser.email ?? '',
              phone: firebaseUser.phoneNumber ?? null,
              role: 'customer',
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            { merge: true }
          );
          setProfile({
            fullName: firebaseUser.displayName ?? 'Valued Customer',
            email: firebaseUser.email ?? null,
            phone: firebaseUser.phoneNumber ?? null,
          });
        }
      } else {
        setProfile({
          fullName: firebaseUser.displayName,
          email: firebaseUser.email,
          phone: null,
        });
      }

      setRole('customer');
      return 'customer';
    } catch (err) {
      if (strictRoleRead) {
        throw friendlyFirebaseError(err);
      }
      setRole('customer');
      return 'customer';
    }
  };

  useEffect(() => {
    if (!auth || !isFirebaseConfigured) {
      setIsLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        setIsLoading(true);
        setRole(null);
        try {
          await loadUserMetadata(nextUser);
        } catch {
          setRole('customer');
        } finally {
          setUser(nextUser);
          setIsLoading(false);
        }
      } else {
        setUser(null);
        setRole(null);
        setProfile(null);
        setIsLoading(false);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const signInWithPassword = async (
    email: string,
    password: string
  ): Promise<UserRole | null> => {
    if (!isFirebaseConfigured) {
      throw new Error(
        firebaseConfigStatus.reason ?? 'Firebase is not configured in .env.local.'
      );
    }

    try {
      const firebaseAuth = requireFirebaseAuth();
      const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
      const resolvedRole = await loadUserMetadata(cred.user, true);
      setUser(cred.user);
      return resolvedRole;
    } catch (err) {
      throw friendlyFirebaseError(err);
    }
  };

  const signInAdminWithPassword = async (
    email: string,
    password: string
  ): Promise<AdminVerificationResult> => {
    if (!isFirebaseConfigured) {
      throw new Error(
        firebaseConfigStatus.reason ?? 'Firebase is not configured in .env.local.'
      );
    }

    const firebaseAuth = requireFirebaseAuth();
    requireFirestore();

    let cred;
    try {
      cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
    } catch (err) {
      throw friendlyFirebaseError(err);
    }

    try {
      const check = await fetchActiveAdminRecord(cred.user.uid);
      if (!check.isActiveAdmin) {
        await firebaseSignOut(firebaseAuth);
        setUser(null);
        setRole(null);
        setProfile(null);
        throw new Error(
          `Access denied. ${check.reason ?? 'Unauthorised account signed out.'}`
        );
      }

      const resolvedName = check.name ?? cred.user.displayName ?? 'Sweet Fix Admin';
      const resolvedEmail = check.email ?? cred.user.email ?? email;

      setUser(cred.user);
      setRole('admin');
      setProfile({
        fullName: resolvedName,
        email: resolvedEmail,
        phone: null,
      });

      return {
        uid: cred.user.uid,
        name: resolvedName,
        email: resolvedEmail,
      };
    } catch (err) {
      // Ensure non-admins or failed permission checks do not stay logged in as admin
      if (firebaseAuth.currentUser) {
        await firebaseSignOut(firebaseAuth).catch(() => {});
        setUser(null);
        setRole(null);
        setProfile(null);
      }
      throw friendlyFirebaseError(err);
    }
  };

  const signUpCustomer = async (
    input: RegisterCustomerInput
  ): Promise<RegisterCustomerResult> => {
    const firebaseAuth = requireFirebaseAuth();
    const firestore = requireFirestore();

    try {
      const cred = await createUserWithEmailAndPassword(
        firebaseAuth,
        input.email.trim(),
        input.password
      );

      const cleanName = input.fullName.trim();
      await firebaseUpdateProfile(cred.user, { displayName: cleanName });

      const nowIso = new Date().toISOString();
      await setDoc(doc(firestore, 'users', cred.user.uid), {
        fullName: cleanName,
        email: input.email.trim().toLowerCase(),
        phone: input.mobileNumber.trim(),
        role: 'customer',
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      await sendEmailVerification(cred.user, {
        url: `${window.location.origin}/login?verified=1`,
      });

      setUser(cred.user);
      await loadUserMetadata(cred.user);

      return {
        needsEmailVerification: !cred.user.emailVerified,
      };
    } catch (err) {
      throw friendlyFirebaseError(err);
    }
  };

  const signInWithGoogle = async () => {
    if (!isGoogleAuthEnabled || !googleProvider) {
      throw new Error(
        'Google Sign-In is disabled. Enable Google provider in Firebase Console and set VITE_ENABLE_GOOGLE_AUTH=true in .env.local.'
      );
    }

    const firebaseAuth = requireFirebaseAuth();
    try {
      const cred = await signInWithPopup(firebaseAuth, googleProvider);
      setUser(cred.user);
      await loadUserMetadata(cred.user);
    } catch (err) {
      throw friendlyFirebaseError(err);
    }
  };

  const resendVerificationEmail = async () => {
    const firebaseAuth = requireFirebaseAuth();
    const current = firebaseAuth.currentUser;
    if (!current) {
      throw new Error(
        'Please sign in with your registered email and password first to resend the verification email.'
      );
    }
    try {
      await sendEmailVerification(current, {
        url: `${window.location.origin}/login?verified=1`,
      });
    } catch (err) {
      throw friendlyFirebaseError(err);
    }
  };

  const sendPasswordResetEmail = async (email: string) => {
    const firebaseAuth = requireFirebaseAuth();
    try {
      await firebaseSendPasswordResetEmail(firebaseAuth, email.trim(), {
        url: `${window.location.origin}/login`,
      });
    } catch (err) {
      throw friendlyFirebaseError(err);
    }
  };

  const updatePassword = async (newPassword: string, oobCode?: string | null) => {
    const firebaseAuth = requireFirebaseAuth();
    try {
      if (oobCode && oobCode.trim()) {
        await confirmPasswordReset(firebaseAuth, oobCode.trim(), newPassword);
        return;
      }

      if (!firebaseAuth.currentUser) {
        throw new Error(
          'Your password reset session has expired. Please open the link from your email again.'
        );
      }
      await firebaseUpdatePassword(firebaseAuth.currentUser, newPassword);
    } catch (err) {
      throw friendlyFirebaseError(err);
    }
  };

  const updateProfile = async (updates: { fullName: string; phone: string }) => {
    const firebaseAuth = requireFirebaseAuth();
    const firestore = requireFirestore();
    const currentUser = firebaseAuth.currentUser;
    if (!currentUser) {
      throw new Error('You must be signed in to update your profile.');
    }

    const cleanName = updates.fullName.trim();
    const cleanPhone = updates.phone.trim();

    await firebaseUpdateProfile(currentUser, { displayName: cleanName });
    await updateDoc(doc(firestore, 'users', currentUser.uid), {
      fullName: cleanName,
      phone: cleanPhone || null,
      updatedAt: new Date().toISOString(),
    });

    await loadUserMetadata(currentUser);
  };

  const signOut = async () => {
    if (auth) {
      await firebaseSignOut(auth);
    }
    setUser(null);
    setRole(null);
    setProfile(null);
  };

  const isEmailVerified = Boolean(user?.emailVerified);

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        profile,
        isAdmin: role === 'admin',
        isEmailVerified,
        isLoading,
        signInWithPassword,
        signInAdminWithPassword,
        signUpCustomer,
        signInWithGoogle,
        resendVerificationEmail,
        sendPasswordResetEmail,
        updatePassword,
        updateProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
