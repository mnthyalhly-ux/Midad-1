import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let app: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let storageInstance: FirebaseStorage | null = null;

const PROVISIONED_FIRESTORE_DB_ID = 'ai-studio-4459e5f5-bdd7-48d8-85fb-511c70ee56ef';

try {
  app = initializeApp(firebaseConfig);
  const configuredDbId =
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    PROVISIONED_FIRESTORE_DB_ID;
  dbInstance = getFirestore(app, configuredDbId);
  authInstance = getAuth(app);
  storageInstance = getStorage(app);
} catch (err) {
  console.warn('Firebase SDK initialization skipped:', err);
}

export const FIREBASE_PROJECT_ID =
  (firebaseConfig as { projectId?: string }).projectId || '';
export const FIREBASE_API_KEY =
  (firebaseConfig as { apiKey?: string }).apiKey || '';
export const FIREBASE_AUTH_DOMAIN =
  (firebaseConfig as { authDomain?: string }).authDomain || '';
export const firebaseApp = app;
export const db = dbInstance;
export const auth = authInstance;
export const storage = storageInstance;
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');

// Strict in-memory cache ONLY for Google OAuth access tokens (never stored in localStorage/sessionStorage).
let cachedGoogleAccessToken: string | null = null;
let cachedGoogleAccountEmail: string | null = null;
let isGmailPopupInProgress = false;

export function getGmailAccessToken(): string | null {
  return cachedGoogleAccessToken;
}

export function getCachedGmailEmail(): string | null {
  return cachedGoogleAccountEmail;
}

export function setGmailSessionInMemory(token: string | null, email: string | null): void {
  cachedGoogleAccessToken = token;
  cachedGoogleAccountEmail = email;
}

export function clearGmailAccessToken(): void {
  cachedGoogleAccessToken = null;
  cachedGoogleAccountEmail = null;
}

export function isGmailConnectFlowActive(): boolean {
  return isGmailPopupInProgress;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

const tokenResolutionInFlight = new Map<string, Promise<CloudAuthResolution>>();

const firstAuthStatePromise: Promise<User | null> = authInstance
  ? new Promise((resolve) => {
      let settled = false;
      const unsub = authInstance!.onAuthStateChanged(
        (user) => {
          if (!user) {
            tokenResolutionInFlight.clear();
          }
          if (!settled) {
            settled = true;
            resolve(user);
          }
        },
        () => {
          if (!settled) {
            settled = true;
            resolve(authInstance?.currentUser ?? null);
          }
        }
      );
      void unsub;
    })
  : Promise.resolve(null);

export function clearAuthTokenCache(): void {
  tokenResolutionInFlight.clear();
}

export async function waitForAuthReady(): Promise<User | null> {
  if (!auth) return null;
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  await firstAuthStatePromise;
  return auth.currentUser;
}

export type CloudAuthResolution =
  | { ok: true; user: User; token: string }
  | { ok: false; code: string; reason: string };

async function performFreshTokenResolution(expectedUid?: string): Promise<CloudAuthResolution> {
  if (!db || !auth) {
    return {
      ok: false,
      code: 'FIREBASE_NOT_INITIALIZED',
      reason: 'تعذر تهيئة Firebase Auth أو Firestore. يرجى التحقق من إعدادات المشروع.',
    };
  }

  const user = await waitForAuthReady();
  const activeUser = auth.currentUser ?? user;
  if (!activeUser) {
    return {
      ok: false,
      code: 'NOT_SIGNED_IN',
      reason:
        'لا توجد جلسة مستخدم نشطة في Firebase Authentication بعد اكتمال onAuthStateChanged. يرجى تسجيل الدخول أولًا.',
    };
  }

  if (expectedUid && activeUser.uid !== expectedUid) {
    return {
      ok: false,
      code: 'UID_MISMATCH',
      reason: 'الجلسة الحالية في Firebase لا تطابق معرّف المستخدم النشط.',
    };
  }

  if (!activeUser.emailVerified) {
    try {
      await reload(activeUser);
    } catch {
      // ignore reload error and check flag below
    }
  }
  if (!activeUser.emailVerified) {
    return {
      ok: false,
      code: 'EMAIL_NOT_VERIFIED',
      reason: 'يرجى تأكيد بريدك الإلكتروني أولًا قبل الوصول إلى الاشتراكات وقاعدة البيانات.',
    };
  }

  try {
    const token = await activeUser.getIdToken(true);
    const refreshed = await activeUser.getIdTokenResult();
    if (!refreshed.claims.email_verified) {
      return {
        ok: false,
        code: 'EMAIL_CLAIM_NOT_VERIFIED',
        reason:
          'تم تأكيد البريد لكن رمز المصادقة (ID Token) لم يتحدث بعد. يرجى تحديث الصفحة أو إعادة تسجيل الدخول.',
      };
    }
    return { ok: true, user: activeUser, token };
  } catch (err) {
    const errCode = (err as { code?: string })?.code || 'auth/token-refresh-failed';
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: errCode,
      reason: `تعذر تحديث رمز مصادقة Firebase (getIdToken): ${errCode}${errMsg ? ` - ${errMsg}` : ''}`,
    };
  }
}

export async function resolveAuthenticatedCloudUser(
  expectedUid?: string,
  options?: { forceRefresh?: boolean }
): Promise<CloudAuthResolution> {
  const user = await waitForAuthReady();
  const activeUser = auth?.currentUser ?? user;
  if (!db || !auth) {
    return {
      ok: false,
      code: 'FIREBASE_NOT_INITIALIZED',
      reason: 'تعذر تهيئة Firebase Auth أو Firestore. يرجى التحقق من إعدادات المشروع.',
    };
  }
  if (!activeUser) {
    return {
      ok: false,
      code: 'NOT_SIGNED_IN',
      reason:
        'لا توجد جلسة مستخدم نشطة في Firebase Authentication بعد اكتمال onAuthStateChanged. يرجى تسجيل الدخول أولًا.',
    };
  }

  const uid = activeUser.uid;
  if (!options?.forceRefresh) {
    const inFlight = tokenResolutionInFlight.get(uid);
    if (inFlight) {
      return inFlight;
    }
  }

  const promise = performFreshTokenResolution(expectedUid).finally(() => {
    tokenResolutionInFlight.delete(uid);
  });
  tokenResolutionInFlight.set(uid, promise);
  return promise;
}

export async function ensureVerifiedIdToken(forceRefresh = true): Promise<boolean> {
  const res = await resolveAuthenticatedCloudUser(undefined, { forceRefresh });
  return res.ok;
}

export async function requireAuthenticatedCloudUser(expectedUid?: string): Promise<User | null> {
  const resolved = await resolveAuthenticatedCloudUser(expectedUid, { forceRefresh: true });
  if (!resolved.ok) return null;
  const activeUser = auth?.currentUser;
  if (!activeUser || !activeUser.emailVerified) return null;
  if (expectedUid && activeUser.uid !== expectedUid) return null;
  return activeUser;
}

export function formatCloudAuthOrFirestoreError(error: unknown): string {
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  let extractedMsg = rawMessage;
  let extractedPath = '';

  if (rawMessage.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as Partial<FirestoreErrorInfo>;
      if (parsed.error) extractedMsg = parsed.error;
      if (parsed.path) extractedPath = parsed.path;
    } catch {
      // keep rawMessage
    }
  }

  const lower = extractedMsg.toLowerCase();
  if (lower === 'unauthenticated' || lower.includes('unauthenticated')) {
    return extractedPath
      ? `تعذر إثبات جلسة Firebase أثناء الوصول إلى (${extractedPath}): تأكد من اكتمال تسجيل الدخول وتحديث رمز المصادقة ثم أعد المحاولة.`
      : 'تعذر إثبات جلسة Firebase (رمز المصادقة مفقود أو منتهي الصلاحية). يرجى تحديث الصفحة أو إعادة تسجيل الدخول.';
  }
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return extractedPath
      ? `تم رفض الصلاحية من قواعد Firestore عند (${extractedPath}). تأكد من أن الحساب مفعّل ومؤكد البريد ومطابق لصاحب البيانات.`
      : 'تم رفض الوصول من قواعد Firestore. يرجى التأكد من تأكيد البريد الإلكتروني وصلاحيات الحساب.';
  }
  if (lower.includes('client is offline') || lower.includes('unavailable')) {
    return 'تعذر الاتصال بخدمة Firestore (الشبكة غير متاحة أو إعدادات المشروع غير مكتملة).';
  }
  return extractedMsg || 'حدث خطأ غير متوقع أثناء الاتصال بـ Firebase.';
}

export async function withAuthenticatedCloudRetry<T>(
  operation: (authedUser: User) => Promise<T>,
  expectedUid?: string
): Promise<T> {
  const status = await resolveAuthenticatedCloudUser(expectedUid, { forceRefresh: true });
  if (!status.ok) {
    const authErr = new Error(status.reason) as Error & { code?: string };
    authErr.code = status.code;
    throw authErr;
  }
  try {
    return await operation(status.user);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    const msg = err instanceof Error ? err.message : String(err);
    if (
      code === 'unauthenticated' ||
      code === 'auth/user-token-expired' ||
      msg.toLowerCase().includes('unauthenticated')
    ) {
      const refreshed = await resolveAuthenticatedCloudUser(expectedUid, { forceRefresh: true });
      if (refreshed.ok) {
        return operation(refreshed.user);
      }
      const refreshErr = new Error(refreshed.reason) as Error & { code?: string };
      refreshErr.code = refreshed.code;
      throw refreshErr;
    }
    throw err;
  }
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (!db) return false;
  if (connectionTested) return true;
  const authedUser = await requireAuthenticatedCloudUser();
  if (!authedUser) return false;
  connectionTested = true;
  try {
    await withAuthenticatedCloudRetry(
      (user) => getDocFromServer(doc(db!, 'users', user.uid)),
      authedUser.uid
    );
    return true;
  } catch (error) {
    connectionTested = false;
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function signInWithGoogleFirebase() {
  if (!auth) throw new Error('Firebase Auth unavailable');
  const result = await signInWithPopup(auth, googleProvider);
  if (result.user.emailVerified) {
    await result.user.getIdToken(true);
  }
  return result;
}

export async function connectGoogleGmailFirebase(): Promise<{
  accessToken: string;
  email: string | null;
}> {
  if (!auth) throw new Error('Firebase Auth unavailable');
  isGmailPopupInProgress = true;
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google OAuth access token');
    }
    cachedGoogleAccessToken = credential.accessToken;
    cachedGoogleAccountEmail = result.user.email ?? null;
    return {
      accessToken: cachedGoogleAccessToken,
      email: cachedGoogleAccountEmail,
    };
  } finally {
    isGmailPopupInProgress = false;
  }
}

export async function signInWithEmailFirebase(email: string, password: string) {
  if (!auth) throw new Error('Firebase Auth unavailable');
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const user = auth.currentUser ?? cred.user;
  await reload(user);
  if (user.emailVerified) {
    await user.getIdToken(true);
  }
  return cred;
}

export async function registerWithEmailFirebase(
  fullName: string,
  email: string,
  password: string,
  languageCode = 'ar'
): Promise<{
  cred: Awaited<ReturnType<typeof createUserWithEmailAndPassword>>;
  verificationSent: boolean;
  verificationErrorCode?: string;
}> {
  if (!auth) throw new Error('Firebase Auth unavailable');
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const currentUser = auth.currentUser ?? cred.user;
  if (fullName.trim()) {
    await updateProfile(currentUser, { displayName: fullName.trim() }).catch(() => {
      // ignore non-fatal displayName update failure
    });
  }
  auth.languageCode = languageCode || 'ar';
  let verificationSent = false;
  let verificationErrorCode: string | undefined;
  try {
    await sendEmailVerification(currentUser);
    verificationSent = true;
  } catch (err) {
    verificationErrorCode = (err as { code?: string })?.code;
  }
  return { cred, verificationSent, verificationErrorCode };
}

export async function resendEmailVerificationFirebase(
  languageCode = 'ar'
): Promise<{ alreadyVerified: boolean }> {
  if (!auth || !auth.currentUser) throw new Error('No pending authenticated user');
  const currentUser = auth.currentUser;
  await reload(currentUser);
  if (currentUser.emailVerified) {
    await currentUser.getIdToken(true);
    return { alreadyVerified: true };
  }
  auth.languageCode = languageCode || 'ar';
  await sendEmailVerification(currentUser);
  return { alreadyVerified: false };
}

export async function reloadCurrentUserFirebase() {
  const user = await waitForAuthReady();
  if (!user) return null;
  await reload(user);
  if (user.emailVerified) {
    await user.getIdToken(true);
  }
  return auth?.currentUser ?? user;
}

export async function sendResetEmailFirebase(email: string) {
  if (!auth) throw new Error('Firebase Auth unavailable');
  return sendPasswordResetEmail(auth, email);
}

export async function signOutFirebase() {
  clearGmailAccessToken();
  clearAuthTokenCache();
  connectionTested = false;
  if (!auth) return;
  await signOut(auth);
}
