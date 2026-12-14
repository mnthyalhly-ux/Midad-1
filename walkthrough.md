# Security Summary

**Reviewed Files**: 14
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Self-Service Role Switching | `src/components/AppShell.tsx`, `src/context/AppContext.tsx` | 158, 604 | Logged-in users had a sidebar role switcher (`enterDemoAsRole`) that mutated `currentUser.role` in client state between `parent`, `teacher`, `admin`, and `director`. | High | Fixed | Removed `enterDemoAsRole` and all role-switching dropdowns; the shell now displays only the user's server-verified role read-only. |
| Untrusted Role Escalation via `localStorage` | `src/context/AppContext.tsx`, `src/services/dataStore.ts`, `src/components/LoginPage.tsx` | 371, 386, 445 | Registration allowed selecting privileged roles and stored `role` in editable `localStorage`, while `hydrateVerifiedFirebaseUser` fell back to `'director'` if no local profile was present. | High | Fixed | Removed role selection from self-registration, stopped persisting or reading `role` from `localStorage`, defaulted new non-admin users to `'parent'`, and synced the authoritative role strictly from Firestore `/users/{uid}`. |
| Demo Mode & Admin Bypass Flags | `src/context/AppContext.tsx`, `src/utils/subscriptionLogic.ts` | 307, 858, 155 | Initial `authMode` defaulted to `'demo'`, granting `isPlatformAdmin` to any `'director'` user in demo mode, bypassing paid module subscription checks when `subscription` was null, and short-circuiting password resets for seed emails. | High | Fixed | Locked `authMode` to `'firebase'`, required verified Firebase Auth plus admin email allowlist for `isPlatformAdmin`, removed the paywall bypass in `hasPaidModuleAccess`, and routed all password resets through Firebase Authentication. |
| Unchecked Settings Page Access | `src/components/pages/SettingsPage.tsx` | 97 | `SettingsPage` relied solely on sidebar link filtering without verifying user role inside the component itself. | Medium | Fixed | Added an explicit guard rejecting access unless the signed-in user holds `'director'` or platform admin permissions. |
| Unwrapped Subscription Expiry Sync | `src/services/subscriptionStore.ts` | 382 | Background `updateDoc` calls marking expired subscriptions ran directly after `getDocs` instead of going through token-refresh retry logic. | Low | Fixed | Wrapped expiry status updates in `withAuthenticatedCloudRetry` to refresh expired ID tokens automatically before writing. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firebase Project & Auth Parity | `firebase-applet-config.json`, `server.ts`, `src/services/firebase.ts` | Client and server both target the exact same Firebase project (`forward-transmitter-5drm3`) and verify `Authorization: Bearer <ID Token>` tokens via `firebase-admin/auth` (`verifyIdToken`) with `email_verified` enforcement. |
| Auth Synchronization & Token Refresh | `src/services/firebase.ts`, `src/services/subscriptionStore.ts`, `src/services/dataStore.ts` | Every protected HTTP and Firestore request awaits `waitForAuthReady()` (`onAuthStateChanged` / `authStateReady()`), verifies `emailVerified`, refreshes stale tokens with `getIdToken(true)`, and retries `401`/`unauthenticated` errors once after forced refresh. |
| Server-Side Secrets & Webhooks | `server.ts`, `.env.example` | Chargily Pay API and webhook secrets remain strictly server-side (`process.env.CHARGILY_API_KEY` / `CHARGILY_WEBHOOK_SECRET`), and webhook payloads verify HMAC-SHA256 signatures using `crypto.timingSafeEqual`. |
| Firestore Access & Role Immutability | `firestore.rules` | All collections require `isVerified()` (`request.auth != null && request.auth.token.email_verified == true`), isolate user documents (`users`, `subscriptions`, `referrals`, `wallets`, `withdrawals`, `workspaces`) to owner or admin, enforce least-privilege `'parent'` on user creation, and block non-admins from changing `role` (`incoming().role == existing().role`). |
| OAuth Scope Minimization | `src/services/firebase.ts`, `src/services/gmailService.ts` | Google Sign-In requests only `'email'` and `'profile'` scopes via `signInWithPopup`, and session tokens are held strictly in memory without browser storage persistence. |

## PoC Verification

### Unauthenticated API Request Blocked Before Chargily Pay Checkout
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication Token / Unauthenticated API Access |
| Impact | High |
| Affected File | `server.ts:78-137`, `src/services/subscriptionStore.ts:145-174` |
| Test Scenario | `POST /api/chargily/checkout` with `{"plan":"annual"}` and no `Authorization: Bearer` header (or expired/wrong-project token) |

#### How It Was Fixed
Both client checkout helpers wait for `onAuthStateChanged` (`waitForAuthReady()`), force-refresh the Firebase ID token (`getIdToken(true)`), and attach `Authorization: Bearer <token>`, while `server.ts` enforces `requireFirebaseAuth` against project `forward-transmitter-5drm3` on every protected route.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client or caller sends `POST /api/chargily/checkout` without a valid Bearer token | Request enters Express route `/api/chargily/checkout` |
| 2 | `requireFirebaseAuth` (`server.ts:78`) inspects `req.headers.authorization` and verifies token via `adminAuth.verifyIdToken(token)` | Missing header or invalid/unverified token is rejected immediately |
| 3 | Final result (`401` JSON with `AUTH_TOKEN_MISSING` / `403` `EMAIL_NOT_VERIFIED`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - No unauthenticated caller or mismatched-project token can trigger Chargily checkout creation or verification on the backend.

---

### Client-Side Role Escalation & `localStorage` Tampering Blocked
#### Summary
| Field | Value |
|---|---|
| Issue Type | Privilege Escalation via Client Role Switcher & Untrusted Browser Storage |
| Impact | High |
| Affected File | `src/components/AppShell.tsx:147-156`, `src/context/AppContext.tsx:361-430`, `src/services/dataStore.ts:348-416`, `firestore.rules:268-290` |
| Test Scenario | Signed-in standard user attempts to modify `edu_organize_signup_profiles_v1` in `localStorage` with `{"role":"director"}` or locate a sidebar role switcher to elevate privileges |

#### How It Was Fixed
Removed the role-switcher UI and `enterDemoAsRole`, stripped `role` from `localStorage` profile caching, restricted registration to default `'parent'`, and updated `hydrateVerifiedFirebaseUser` to sync the user's authoritative role directly from Firestore `/users/{uid}` backed by `firestore.rules`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Tampered `localStorage` entry sets `"role": "director"` and user reloads app | `onAuthStateChanged` fires and invokes `hydrateVerifiedFirebaseUser` |
| 2 | `hydrateVerifiedFirebaseUser` (`src/context/AppContext.tsx:370`) ignores `localStorage` roles, initializes non-admin users as `'parent'`, and calls `saveCloudUserVerificationStatus` (`src/services/dataStore.ts:392`) | Firestore `/users/{uid}` enforces `incoming().role == existing().role` (`firestore.rules:287`) and returns the stored role `'parent'` |
| 3 | `AppShell.tsx:149` renders the read-only role label and `SettingsPage.tsx:97` / `AdminDashboardPage.tsx:65` deny access | **Handled Safely** |

#### Conclusion
**Fix Verified** - Users cannot elevate their role via UI controls, registration inputs, or `localStorage` manipulation, and Firestore security rules reject client-side role modifications at the database boundary.
