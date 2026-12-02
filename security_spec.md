# Security Specification — ETS SEMASSA & Fils (RBAC Admin & Lecteur)

## 1. Data Invariants
1. Bootstrapped admin is `edjivoessoun@gmail.com` (verified email required). Additional admins or read-only accounts (`reader`) are stored in `/boutique_members/{memberId}` where `memberId == email.lower().replace('[^a-z0-9]', '_')`.
2. Only verified admins (`isAdmin()`) may create, update, or delete `/boutique_members`, `/shops/main/categories`, `/shops/main/articles`, and `/shops/main/settings`.
3. Verified authorized readers (`isReader()`) may read (`get` / `list`) categories, articles, and shop settings in `/shops/main/...`, and may `get` ONLY their own membership document in `/boutique_members/{ownMemberId}`. Readers cannot list `/boutique_members` (PII isolation).
4. Unauthorized accounts (not bootstrapped admin and not present in `/boutique_members`) receive `PERMISSION_DENIED` on all reads and writes.
5. An `Article` cannot be created or updated with a `categorieId` that does not exist in `/shops/{shopId}/categories/{categorieId}`.
6. `prixAchat` and `prixVente` must be non-negative numbers (`>= 0` and `<= 1000000000`).
7. `createdAt` and `createdBy` are immutable after creation; `createdAt` and `updatedAt` must match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read/write**: `auth == null` on `/shops/main/articles/a1` -> `PERMISSION_DENIED`.
2. **Unverified email**: `auth.token.email == 'edjivoessoun@gmail.com'` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Unauthorized account read**: Random verified Gmail user not in `/boutique_members` reading `/shops/main/articles/a1` -> `PERMISSION_DENIED`.
4. **Reader write escalation (create article)**: Authorized `reader` attempting to create an article -> `PERMISSION_DENIED`.
5. **Reader write escalation (update price)**: Authorized `reader` attempting to update `prixVente` -> `PERMISSION_DENIED`.
6. **Reader self-promotion**: Authorized `reader` updating their own `/boutique_members/{id}` doc to `role: 'admin'` -> `PERMISSION_DENIED`.
7. **Reader PII scraping**: Authorized `reader` attempting `list` on `/boutique_members` -> `PERMISSION_DENIED`.
8. **Shadow / Ghost field injection**: Admin creating an article with an extra field `isVerified: true` -> `PERMISSION_DENIED`.
9. **Orphaned article**: Admin creating an article referencing non-existent `categorieId` -> `PERMISSION_DENIED`.
10. **ID poisoning**: Creating a document with ID > 128 chars or invalid chars `cat$1` -> `PERMISSION_DENIED`.
11. **Negative price**: Admin creating an article with `prixAchat: -10` -> `PERMISSION_DENIED`.
12. **Immutable timestamp tampering**: Admin updating `createdAt` or `createdBy` on an existing article -> `PERMISSION_DENIED`.
