import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirebaseClientAuth } from './client';
import type { UserProfile } from '@/lib/types/playkit';

export class FirebaseAuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'FirebaseAuthError';
    this.code = code;
  }
}

export function toUserProfile(user: User): UserProfile {
  return {
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName ?? user.email ?? 'PlayKit Developer',
    photoURL: user.photoURL ?? '',
    lastSeenAt: new Date().toISOString(),
  };
}

export function mapAuthErrorMessage(err: unknown): FirebaseAuthError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : 'auth/unknown';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return new FirebaseAuthError(code, 'Sign-in popup was closed before completing Google authentication.');
    case 'auth/popup-blocked':
      return new FirebaseAuthError(
        code,
        'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.'
      );
    case 'auth/cancelled-popup-request':
      return new FirebaseAuthError(code, 'Another Google sign-in window is already open.');
    case 'auth/unauthorized-domain':
      return new FirebaseAuthError(
        code,
        'This domain is not authorized in Firebase Authentication settings. Add it in your Firebase console.'
      );
    case 'auth/network-request-failed':
      return new FirebaseAuthError(code, 'Network error during Google sign-in. Check your connection and retry.');
    default:
      return new FirebaseAuthError(
        code,
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.'
      );
  }
}

export async function signInWithGoogle(): Promise<UserProfile> {
  const auth = getFirebaseClientAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const credential = await signInWithPopup(auth, provider);
    return toUserProfile(credential.user);
  } catch (error) {
    throw mapAuthErrorMessage(error);
  }
}

export async function signOutGoogle(): Promise<void> {
  const auth = getFirebaseClientAuth();
  await signOut(auth);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  const auth = getFirebaseClientAuth();
  return onAuthStateChanged(auth, callback);
}

export async function getActiveIdToken(forceRefresh = false): Promise<string | null> {
  const auth = getFirebaseClientAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  return currentUser.getIdToken(forceRefresh);
}

export async function verifyServerSession(token: string): Promise<{
  uid: string;
  email: string;
  name: string;
  picture: string;
  verified: boolean;
}> {
  const res = await fetch('/api/auth/session', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to verify server session');
  }
  return res.json();
}
