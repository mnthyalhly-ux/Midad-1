# Security Specification — Edu Organize (منصة تنظيم التعليم)

## 1. Data Invariants
1. Default-deny catch-all at root (`match /{document=**} { allow read, write: if false; }`).
2. Every single-document operation (`get`, `create`, `update`, `delete`) validates document IDs via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
3. All write operations require authenticated, email-verified users (`request.auth != null && request.auth.token.email_verified == true`).
4. Bootstrapped admin (`mnthyalhly9@gmail.com` with `email_verified == true`) or `/admins/{uid}` document grants administrative override.
5. Workspace subcollections (`/workspaces/{workspaceId}/classrooms/{classroomId}` and `/tasks/{taskId}`) enforce Master Gate parent ownership via `get(/databases/$(database)/documents/workspaces/$(workspaceId))`.
6. PII (`email`, `phone`) is strictly isolated in `/users/{userId}/private/{docId}` readable/writable only by owner or verified admin.
7. Terminal state locking: once a task reaches `status == 'done'`, or a referral reaches `rewarded == true`, or a withdrawal reaches `approved`/`rejected`, non-admin clients cannot mutate it further.
8. Strict timestamps (`createdAt == request.time`, `updatedAt == request.time`) and immutable `ownerId`, `userId`, `plan`, `price`, `paymentId`, and `createdAt` fields on updates.
9. Subscriptions enforce exact DZD pricing (`monthly == 500`, `annual == 4000`), currency `DZD`, and only allow owner-initiated transition from `active` to `expired`.
10. Referrals bind document ID to `referredUserId`, forbid self-referrals, and atomically credit `wallets/{referrerId}` (+200 DZD monthly / +700 DZD annual) via `getAfter()`/`existsAfter()`.
11. Withdrawals enforce `amount >= 3000` DZD, atomic wallet deduction via `getAfter()`, and admin-only approval/rejection.

## 2. The Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read** on `/workspaces/ws1`
2. **Unverified email write** (`email_verified: false`) attempting admin spoof with `mnthyalhly9@gmail.com`
3. **Shadow field injection** on `/workspaces/{uid}` adding `isAdmin: true`
4. **Oversized ID poisoning** (`workspaceId` > 128 chars or containing spaces/symbols)
5. **Cross-user PII read** on `/users/otherUid/private/info`
6. **Self-assigned role escalation** on `/users/{uid}` creating `role: "director"` by non-admin
7. **Immutable owner hijack** updating `ownerId` on `/workspaces/{uid}`
8. **Client-forged timestamp** setting `createdAt` in the past instead of `request.time`
9. **Orphaned subcollection write** creating `/workspaces/missingWs/classrooms/c1` without existing parent
10. **Terminal state bypass** modifying a task whose `existing().status == 'done'` as non-admin
11. **Value poisoning** updating task `status` to `"hacked_status"` or 5KB string
12. **Blanket list scraping** attempting `list` on `/workspaces` without `ownerId == request.auth.uid` filter
