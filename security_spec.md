# Spécification de Sécurité Firestore — Registre Provincial

## 1. Invariants de Données & Modèle de Confiance
1. **Utilisateur unique autorisé** : Seul le gestionnaire authentifié via Google avec adresse e-mail vérifiée (`request.auth.token.email_verified == true && request.auth.token.email == 'vt.srmfm@gmail.com'`) peut accéder ou modifier les collections.
2. **Isolation par propriétaire (`ownerId`)** : Chaque document stocke `ownerId == request.auth.uid`. Toutes les requêtes `list` vérifient `resource.data.ownerId == request.auth.uid`.
3. **Intégrité référentielle** :
   - Aucune `Transaction`, `TransactionItem`, `OperationStock`, `ReusableAsset`, `UsedDocRef`, `InventoryMovement`, `FormTemplate`, ni `Decharge` ne peut exister sans un `operationId` existant dans `/operations/{operationId}` appartenant au gestionnaire.
4. **Intégrité des stocks et prêts** :
   - `quantiteDisponible >= 0` et `quantiteInitiale >= 0`, `quantiteEntree >= 0`, `quantiteDistribuee >= 0`, `quantiteRetournee >= 0`.
   - Un `ReusableAsset` prêté (`statut == 'prete'`) possède obligatoirement un `currentBeneficiaireId` non vide.
5. **Immutabilité de l'audit et des instants de validation** :
   - `auditLogs` sont strictement en création seule (`allow update, delete: if false`).
   - `transactions` validées ne peuvent jamais être modifiées silencieusement (seule l'annulation motivée ou le rattachement d'un `dechargeId` initial est autorisé) et ne peuvent jamais être supprimées.
   - `decharges` ne peuvent être ni modifiées dans leur `snapshot`, ni supprimées (seul `reprintCount` et `updatedAt` sont modifiables).
6. **Bornes volumétriques & Horodatage serveur** :
   - `createdAt == request.time` à la création, immutable à la mise à jour.
   - `updatedAt == request.time` à la création et à la mise à jour.
   - Tous les identifiants de chemin respectent `^[a-zA-Z0-9_\\-]+$` et `size() <= 128`.
   - Toutes les chaînes et listes ont des bornes `.size()` strictes.

## 2. Les 12 Payloads Adverses (« Dirty Dozen »)
1. **Usurpation d'email non vérifié** : Utilisateur avec `email: "vt.srmfm@gmail.com"` mais `email_verified: false` tentant de lire `/operations` -> `PERMISSION_DENIED`.
2. **Utilisateur tiers vérifié** : Compte Google `autre@gmail.com` (`email_verified: true`) tentant de créer un document dans `/beneficiaires` -> `PERMISSION_DENIED`.
3. **Injection de champ fantôme (Shadow Write)** : Création d'une opération avec champ supplémentaire `isSuperAdmin: true` -> `PERMISSION_DENIED` (bloqué par `keys().hasOnly(...)`).
4. **Empoisonnement d'ID de document** : Création à `/operations/../../admin_hack` ou ID > 128 caractères -> `PERMISSION_DENIED` (bloqué par `isValidId()`).
5. **Stock négatif** : Mise à jour de `/operationStocks/{id}` avec `quantiteDisponible: -5` -> `PERMISSION_DENIED`.
6. **Transaction orpheline** : Création d'une transaction pointant vers `operationId: "inexistant"` -> `PERMISSION_DENIED` (bloqué par `exists(/databases/$(database)/documents/operations/...)`).
7. **Falsification de timestamp** : Création d'une transaction avec `createdAt` antidaté côté client -> `PERMISSION_DENIED` (`createdAt == request.time`).
8. **Altération silencieuse d'une transaction** : Mise à jour de `totalQuantite` ou `beneficiaireSnapshot` sur une transaction existante -> `PERMISSION_DENIED` (bloqué par `affectedKeys().hasOnly(...)`).
9. **Suppression d'un journal d'audit** : `delete` sur `/auditLogs/{id}` -> `PERMISSION_DENIED`.
10. **Modification d'une décharge archivée** : Mise à jour du `snapshot` d'une décharge existante -> `PERMISSION_DENIED`.
11. **Requête `list` sans filtre propriétaire** : Lecture de `/beneficiaires` par un tiers ou sans correspondance `ownerId` -> `PERMISSION_DENIED`.
12. **Dépassement de taille (Denial of Wallet)** : Champ `observations` de 500 KB dans une transaction -> `PERMISSION_DENIED` (`.size() <= 2000`).
