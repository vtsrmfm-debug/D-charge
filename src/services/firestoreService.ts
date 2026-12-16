import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AUTHORIZED_MANAGER_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AppSettings,
  AuditLog,
  Beneficiaire,
  BeneficiaireSnapshot,
  Decharge,
  DechargeConfig,
  DechargeSnapshot,
  FormTemplate,
  InventoryItem,
  InventoryMovement,
  ModeGestion,
  Operation,
  OperationStock,
  ReusableAsset,
  StatutOperation,
  Transaction,
  TransactionItem,
  TypeMouvementStock,
  TypeMouvementTransaction,
  UsedDocRef,
} from '../types/domain';
import { buildDefaultFormTemplate, sanitizeIdSegment } from '../utils/formDefaults';

export interface WorkspaceData {
  settings: AppSettings;
  operations: Operation[];
  formTemplates: FormTemplate[];
  stocks: OperationStock[];
  reusableAssets: ReusableAsset[];
  beneficiaires: Beneficiaire[];
  inventoryItems: InventoryItem[];
  transactions: Transaction[];
  transactionItems: TransactionItem[];
  movements: InventoryMovement[];
  decharges: Decharge[];
  auditLogs: AuditLog[];
  usedDocRefs: UsedDocRef[];
}

function trunc(val: string | undefined | null, maxLen: number): string {
  if (!val) return '';
  return String(val).trim().slice(0, maxLen);
}

function newId(prefix: string): string {
  const rand = doc(collection(db, 'operations')).id;
  return `${prefix}_${rand}`.slice(0, 120);
}

function isFirestorePermissionOrNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('permission') ||
    msg.includes('insufficient') ||
    msg.includes('missing or insufficient')
  );
}

async function safeGetCollection<T>(
  uid: string,
  colName: string,
  maxDocs = 400,
): Promise<T[]> {
  try {
    const q = query(
      collection(db, colName),
      where('ownerId', '==', uid),
      limit(maxDocs),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function ensureDefaultSettings(uid: string): Promise<AppSettings> {
  const ref = doc(db, 'appSettings', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as AppSettings;
    }
    const defaults: Omit<AppSettings, 'id'> = {
      ownerId: uid,
      nomSociete: 'Administration & Services Provinciaux',
      directionProvinciale: 'Direction Provinciale',
      gestionnaireNom: 'Gestionnaire Responsable',
      gestionnaireQualite: 'Chef de Service Logistique & Dotations',
      adresse: 'Siège de la Direction Provinciale',
      prefixeDecharge: 'DCH',
      mentionStandard:
        'Document officiel généré et archivé par le système de gestion des remises et dotations.',
      logoDataUrl: '',
      globalDechargeSeq: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, defaults);
    return { id: uid, ...defaults };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `appSettings/${uid}`);
  }
}

export async function updateAppSettings(
  uid: string,
  patch: Partial<
    Pick<
      AppSettings,
      | 'nomSociete'
      | 'directionProvinciale'
      | 'gestionnaireNom'
      | 'gestionnaireQualite'
      | 'adresse'
      | 'prefixeDecharge'
      | 'mentionStandard'
      | 'logoDataUrl'
    >
  >,
): Promise<void> {
  const ref = doc(db, 'appSettings', uid);
  try {
    await updateDoc(ref, {
      ...(patch.nomSociete !== undefined
        ? { nomSociete: trunc(patch.nomSociete, 160) || 'Administration' }
        : {}),
      ...(patch.directionProvinciale !== undefined
        ? { directionProvinciale: trunc(patch.directionProvinciale, 160) || 'Direction Provinciale' }
        : {}),
      ...(patch.gestionnaireNom !== undefined
        ? { gestionnaireNom: trunc(patch.gestionnaireNom, 120) || 'Gestionnaire' }
        : {}),
      ...(patch.gestionnaireQualite !== undefined
        ? { gestionnaireQualite: trunc(patch.gestionnaireQualite, 120) || 'Responsable' }
        : {}),
      ...(patch.adresse !== undefined ? { adresse: trunc(patch.adresse, 300) } : {}),
      ...(patch.prefixeDecharge !== undefined
        ? { prefixeDecharge: trunc(patch.prefixeDecharge, 20) || 'DCH' }
        : {}),
      ...(patch.mentionStandard !== undefined
        ? { mentionStandard: trunc(patch.mentionStandard, 1000) }
        : {}),
      ...(patch.logoDataUrl !== undefined
        ? { logoDataUrl: trunc(patch.logoDataUrl, 120000) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appSettings/${uid}`);
  }
}

export async function fetchWorkspaceData(uid: string): Promise<WorkspaceData> {
  const settings = await ensureDefaultSettings(uid);
  const [
    operations,
    formTemplates,
    stocks,
    reusableAssets,
    beneficiaires,
    inventoryItems,
    transactions,
    transactionItems,
    movements,
    decharges,
    auditLogs,
    usedDocRefs,
  ] = await Promise.all([
    safeGetCollection<Operation>(uid, 'operations', 300),
    safeGetCollection<FormTemplate>(uid, 'formTemplates', 300),
    safeGetCollection<OperationStock>(uid, 'operationStocks', 500),
    safeGetCollection<ReusableAsset>(uid, 'reusableAssets', 500),
    safeGetCollection<Beneficiaire>(uid, 'beneficiaires', 500),
    safeGetCollection<InventoryItem>(uid, 'inventoryItems', 500),
    safeGetCollection<Transaction>(uid, 'transactions', 600),
    safeGetCollection<TransactionItem>(uid, 'transactionItems', 1200),
    safeGetCollection<InventoryMovement>(uid, 'inventoryMovements', 800),
    safeGetCollection<Decharge>(uid, 'decharges', 600),
    safeGetCollection<AuditLog>(uid, 'auditLogs', 600),
    safeGetCollection<UsedDocRef>(uid, 'usedDocRefs', 800),
  ]);

  const sortByDateDesc = <T extends { dateTransaction?: string; dateDebut?: string; dateEdition?: string; dateMouvement?: string }>(
    arr: T[],
  ) =>
    [...arr].sort((a, b) => {
      const da = a.dateTransaction || a.dateEdition || a.dateMouvement || a.dateDebut || '';
      const dbStr = b.dateTransaction || b.dateEdition || b.dateMouvement || b.dateDebut || '';
      return dbStr.localeCompare(da);
    });

  return {
    settings,
    operations: sortByDateDesc(operations),
    formTemplates,
    stocks,
    reusableAssets,
    beneficiaires: [...beneficiaires].sort((a, b) =>
      a.nomComplet.localeCompare(b.nomComplet, 'fr'),
    ),
    inventoryItems: [...inventoryItems].sort((a, b) =>
      a.designation.localeCompare(b.designation, 'fr'),
    ),
    transactions: sortByDateDesc(transactions),
    transactionItems,
    movements: sortByDateDesc(movements),
    decharges: sortByDateDesc(decharges),
    auditLogs: [...auditLogs].reverse(),
    usedDocRefs,
  };
}

export interface CreateOperationInput {
  titre: string;
  description: string;
  categorie: string;
  modeGestion: ModeGestion;
  statut: StatutOperation;
  dateDebut: string;
  uniteMesure: string;
  quantiteInitiale: number;
  infosComplementaires: string;
  requireUniqueDocRef: boolean;
  initialStocks: Array<{
    inventoryItemId?: string;
    designation: string;
    reference: string;
    unite: string;
    quantiteInitiale: number;
    seuilAlerte?: number;
  }>;
  initialAssets: Array<{
    inventoryItemId?: string;
    designation: string;
    reference: string;
    numeroSerie: string;
    etatActuel: string;
  }>;
  customTemplate?: {
    fields: FormTemplate['fields'];
    tableColumns: FormTemplate['tableColumns'];
    dechargeConfig: DechargeConfig;
  };
}

export async function createOperationWithSetup(
  uid: string,
  input: CreateOperationInput,
): Promise<string> {
  const opId = newId('op');
  const tplId = `tpl_${opId}`;
  const nowIso = new Date().toISOString();
  const year = (input.dateDebut || nowIso).slice(0, 4);
  const code = `OP-${year}-${Math.floor(1000 + Math.random() * 9000)}`;

  const totalInitQty =
    input.modeGestion === 'stock'
      ? input.initialStocks.reduce((acc, s) => acc + Math.max(0, Number(s.quantiteInitiale) || 0), 0) ||
        Math.max(0, Number(input.quantiteInitiale) || 0)
      : input.modeGestion === 'pret_restitution'
        ? input.initialAssets.length
        : Math.max(0, Number(input.quantiteInitiale) || 0);

  const templateDefaults =
    input.customTemplate || buildDefaultFormTemplate(input.modeGestion, input.categorie);

  const batch = writeBatch(db);

  batch.set(doc(db, 'operations', opId), {
    ownerId: uid,
    code: trunc(code, 40),
    titre: trunc(input.titre, 200),
    description: trunc(input.description, 2000),
    categorie: trunc(input.categorie, 80),
    modeGestion: input.modeGestion,
    statut: input.statut,
    dateDebut: trunc(input.dateDebut, 32),
    dateCloture: '',
    uniteMesure: trunc(input.uniteMesure || 'Unité', 40),
    quantiteInitiale: totalInitQty,
    infosComplementaires: trunc(input.infosComplementaires, 2000),
    requireUniqueDocRef: Boolean(input.requireUniqueDocRef),
    formVersion: 1,
    transactionCounter: 0,
    dechargeCounter: 0,
    totalTransactions: 0,
    totalQuantiteDistribuee: 0,
    totalQuantiteRestituee: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'formTemplates', tplId), {
    ownerId: uid,
    operationId: opId,
    version: 1,
    fields: templateDefaults.fields.slice(0, 60),
    tableColumns: templateDefaults.tableColumns.slice(0, 20),
    dechargeConfig: templateDefaults.dechargeConfig,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (input.modeGestion === 'stock') {
    for (const s of input.initialStocks) {
      if (!s.designation.trim()) continue;
      const qty = Math.max(0, Number(s.quantiteInitiale) || 0);
      const stockId = newId('stk');
      batch.set(doc(db, 'operationStocks', stockId), {
        ownerId: uid,
        operationId: opId,
        inventoryItemId: trunc(s.inventoryItemId, 128),
        designation: trunc(s.designation, 200),
        reference: trunc(s.reference, 100),
        unite: trunc(s.unite || input.uniteMesure || 'Unité', 40),
        quantiteInitiale: qty,
        quantiteEntree: 0,
        quantiteDistribuee: 0,
        quantiteRetournee: 0,
        quantiteDisponible: qty,
        seuilAlerte: Math.max(0, Number(s.seuilAlerte) || 5),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const mvId = newId('mov');
      batch.set(doc(db, 'inventoryMovements', mvId), {
        ownerId: uid,
        operationId: opId,
        stockId,
        designation: trunc(s.designation, 200),
        typeMouvement: 'initial',
        quantite: qty,
        stockAvant: 0,
        stockApres: qty,
        motif: "Dotation initiale à l'ouverture de l'opération",
        dateMouvement: nowIso,
        createdAt: serverTimestamp(),
      });
    }
  } else if (input.modeGestion === 'pret_restitution') {
    for (const a of input.initialAssets) {
      if (!a.designation.trim()) continue;
      const assetId = newId('ast');
      batch.set(doc(db, 'reusableAssets', assetId), {
        ownerId: uid,
        operationId: opId,
        inventoryItemId: trunc(a.inventoryItemId, 128),
        designation: trunc(a.designation, 200),
        reference: trunc(a.reference || `REF-${Math.floor(100 + Math.random() * 900)}`, 100),
        numeroSerie: trunc(a.numeroSerie, 100),
        statut: 'disponible',
        etatActuel: trunc(a.etatActuel || 'Bon état', 120),
        currentBeneficiaireId: '',
        currentBeneficiaireNom: '',
        currentTransactionId: '',
        dateRemise: '',
        dateEcheance: '',
        observations: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.set(doc(db, 'auditLogs', newId('log')), {
    ownerId: uid,
    operationId: opId,
    entityType: 'Operation',
    entityId: opId,
    action: 'Création opération',
    motif: `Création de l'opération « ${trunc(input.titre, 160)} » (${input.modeGestion})`,
    details: `Code: ${code}`,
    actorEmail: AUTHORIZED_MANAGER_EMAIL,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return opId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `operations/${opId}`);
  }
}

export async function duplicateOperation(
  uid: string,
  sourceOp: Operation,
  sourceTemplate: FormTemplate | undefined,
  sourceStocks: OperationStock[],
  newTitre: string,
  newDateDebut: string,
  copyStockStructureWithZeroOrInitial: 'zero' | 'initial',
): Promise<string> {
  const tpl =
    sourceTemplate || buildDefaultFormTemplate(sourceOp.modeGestion, sourceOp.categorie);
  return createOperationWithSetup(uid, {
    titre: newTitre,
    description: sourceOp.description || '',
    categorie: sourceOp.categorie,
    modeGestion: sourceOp.modeGestion,
    statut: 'active',
    dateDebut: newDateDebut,
    uniteMesure: sourceOp.uniteMesure,
    quantiteInitiale:
      copyStockStructureWithZeroOrInitial === 'initial' ? sourceOp.quantiteInitiale : 0,
    infosComplementaires: sourceOp.infosComplementaires || '',
    requireUniqueDocRef: sourceOp.requireUniqueDocRef,
    initialStocks:
      sourceOp.modeGestion === 'stock'
        ? sourceStocks.map((s) => ({
            inventoryItemId: s.inventoryItemId || '',
            designation: s.designation,
            reference: s.reference || '',
            unite: s.unite,
            quantiteInitiale:
              copyStockStructureWithZeroOrInitial === 'initial' ? s.quantiteInitiale : 0,
            seuilAlerte: s.seuilAlerte ?? 5,
          }))
        : [],
    initialAssets: [],
    customTemplate: {
      fields: tpl.fields,
      tableColumns: tpl.tableColumns,
      dechargeConfig: tpl.dechargeConfig,
    },
  });
}

export async function updateOperationMeta(
  uid: string,
  op: Operation,
  patch: Partial<
    Pick<
      Operation,
      | 'titre'
      | 'description'
      | 'categorie'
      | 'dateDebut'
      | 'dateCloture'
      | 'uniteMesure'
      | 'infosComplementaires'
      | 'requireUniqueDocRef'
      | 'statut'
    >
  >,
  motif?: string,
): Promise<void> {
  const batch = writeBatch(db);
  const opRef = doc(db, 'operations', op.id);
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.titre !== undefined) updates.titre = trunc(patch.titre, 200);
  if (patch.description !== undefined) updates.description = trunc(patch.description, 2000);
  if (patch.categorie !== undefined) updates.categorie = trunc(patch.categorie, 80);
  if (patch.dateDebut !== undefined) updates.dateDebut = trunc(patch.dateDebut, 32);
  if (patch.dateCloture !== undefined) updates.dateCloture = trunc(patch.dateCloture, 32);
  if (patch.uniteMesure !== undefined) updates.uniteMesure = trunc(patch.uniteMesure, 40);
  if (patch.infosComplementaires !== undefined)
    updates.infosComplementaires = trunc(patch.infosComplementaires, 2000);
  if (patch.requireUniqueDocRef !== undefined)
    updates.requireUniqueDocRef = Boolean(patch.requireUniqueDocRef);
  if (patch.statut !== undefined) {
    updates.statut = patch.statut;
    if (patch.statut === 'cloturee' && !patch.dateCloture) {
      updates.dateCloture = new Date().toISOString().slice(0, 10);
    }
  }
  batch.update(opRef, updates);

  batch.set(doc(db, 'auditLogs', newId('log')), {
    ownerId: uid,
    operationId: op.id,
    entityType: 'Operation',
    entityId: op.id,
    action: patch.statut ? `Changement de statut (${patch.statut})` : 'Mise à jour opération',
    motif: trunc(motif || `Modification des paramètres de « ${op.titre} »`, 1000),
    details: '',
    actorEmail: AUTHORIZED_MANAGER_EMAIL,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `operations/${op.id}`);
  }
}

export async function updateFormTemplate(
  uid: string,
  operation: Operation,
  templateId: string,
  nextFields: FormTemplate['fields'],
  nextColumns: FormTemplate['tableColumns'],
  nextDechargeConfig: DechargeConfig,
): Promise<number> {
  const nextVersion = (operation.formVersion || 1) + 1;
  const batch = writeBatch(db);
  batch.update(doc(db, 'formTemplates', templateId), {
    version: nextVersion,
    fields: nextFields.slice(0, 60),
    tableColumns: nextColumns.slice(0, 20),
    dechargeConfig: nextDechargeConfig,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'operations', operation.id), {
    formVersion: nextVersion,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'auditLogs', newId('log')), {
    ownerId: uid,
    operationId: operation.id,
    entityType: 'FormTemplate',
    entityId: templateId,
    action: `Mise à jour formulaire (v${nextVersion})`,
    motif: 'Personnalisation du modèle de formulaire pour les futures transactions',
    details: `${nextFields.length} champ(s), ${nextColumns.length} colonne(s)`,
    actorEmail: AUTHORIZED_MANAGER_EMAIL,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return nextVersion;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `formTemplates/${templateId}`);
  }
}

export async function addOperationStockItem(
  uid: string,
  operationId: string,
  item: {
    inventoryItemId?: string;
    designation: string;
    reference: string;
    unite: string;
    quantiteInitiale: number;
    seuilAlerte?: number;
  },
): Promise<string> {
  const stockId = newId('stk');
  const qty = Math.max(0, Number(item.quantiteInitiale) || 0);
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);
  batch.set(doc(db, 'operationStocks', stockId), {
    ownerId: uid,
    operationId,
    inventoryItemId: trunc(item.inventoryItemId, 128),
    designation: trunc(item.designation, 200),
    reference: trunc(item.reference, 100),
    unite: trunc(item.unite || 'Unité', 40),
    quantiteInitiale: qty,
    quantiteEntree: 0,
    quantiteDistribuee: 0,
    quantiteRetournee: 0,
    quantiteDisponible: qty,
    seuilAlerte: Math.max(0, Number(item.seuilAlerte) || 5),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'inventoryMovements', newId('mov')), {
    ownerId: uid,
    operationId,
    stockId,
    designation: trunc(item.designation, 200),
    typeMouvement: 'initial',
    quantite: qty,
    stockAvant: 0,
    stockApres: qty,
    motif: "Ajout d'un nouvel article au stock de l'opération",
    dateMouvement: nowIso,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return stockId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `operationStocks/${stockId}`);
  }
}

export async function adjustOperationStock(
  uid: string,
  stock: OperationStock,
  mode: 'entree' | 'correction_plus' | 'correction_minus',
  quantite: number,
  motif: string,
): Promise<void> {
  const qty = Math.max(0, Number(quantite) || 0);
  if (qty <= 0) throw new Error('La quantité doit être strictement positive.');
  if (!motif.trim()) throw new Error('Le motif est obligatoire.');

  try {
    await runTransaction(db, async (tx) => {
      const stockRef = doc(db, 'operationStocks', stock.id);
      const snap = await tx.get(stockRef);
      if (!snap.exists()) throw new Error('Ligne de stock introuvable.');
      const cur = snap.data() as OperationStock;

      let nextEntree = cur.quantiteEntree;
      let nextDisp = cur.quantiteDisponible;
      let mvType: TypeMouvementStock = 'entree';

      if (mode === 'entree') {
        nextEntree += qty;
        nextDisp += qty;
        mvType = 'entree';
      } else if (mode === 'correction_plus') {
        nextEntree += qty;
        nextDisp += qty;
        mvType = 'correction';
      } else {
        if (cur.quantiteDisponible < qty) {
          throw new Error(
            `Impossible de déduire ${qty} ${cur.unite} : stock disponible insuffisant (${cur.quantiteDisponible}).`,
          );
        }
        nextDisp -= qty;
        mvType = 'correction';
      }

      tx.update(stockRef, {
        quantiteEntree: nextEntree,
        quantiteDisponible: nextDisp,
        updatedAt: serverTimestamp(),
      });

      const nowIso = new Date().toISOString();
      tx.set(doc(db, 'inventoryMovements', newId('mov')), {
        ownerId: uid,
        operationId: cur.operationId,
        stockId: stock.id,
        designation: cur.designation,
        typeMouvement: mvType,
        quantite: qty,
        stockAvant: cur.quantiteDisponible,
        stockApres: nextDisp,
        motif: trunc(motif, 500),
        dateMouvement: nowIso,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'auditLogs', newId('log')), {
        ownerId: uid,
        operationId: cur.operationId,
        entityType: 'OperationStock',
        entityId: stock.id,
        action: mode === 'entree' ? 'Entrée complémentaire' : 'Correction de stock',
        motif: trunc(motif, 1000),
        details: `${cur.designation} : ${cur.quantiteDisponible} → ${nextDisp} ${cur.unite}`,
        actorEmail: AUTHORIZED_MANAGER_EMAIL,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (isFirestorePermissionOrNetworkError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, `operationStocks/${stock.id}`);
    }
    throw error;
  }
}

export async function addReusableAsset(
  uid: string,
  operationId: string,
  input: {
    inventoryItemId?: string;
    designation: string;
    reference: string;
    numeroSerie?: string;
    etatActuel: string;
    observations?: string;
  },
): Promise<string> {
  const assetId = newId('ast');
  try {
    await setDoc(doc(db, 'reusableAssets', assetId), {
      ownerId: uid,
      operationId,
      inventoryItemId: trunc(input.inventoryItemId, 128),
      designation: trunc(input.designation, 200),
      reference: trunc(input.reference, 100),
      numeroSerie: trunc(input.numeroSerie, 100),
      statut: 'disponible',
      etatActuel: trunc(input.etatActuel || 'Bon état', 120),
      currentBeneficiaireId: '',
      currentBeneficiaireNom: '',
      currentTransactionId: '',
      dateRemise: '',
      dateEcheance: '',
      observations: trunc(input.observations, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return assetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reusableAssets/${assetId}`);
  }
}

export async function createBeneficiaire(
  uid: string,
  input: Omit<Beneficiaire, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<Beneficiaire> {
  const id = newId('ben');
  const payload = {
    ownerId: uid,
    nomComplet: trunc(input.nomComplet, 160),
    matricule: trunc(input.matricule, 60),
    cin: trunc(input.cin, 40),
    fonction: trunc(input.fonction, 120),
    service: trunc(input.service, 120),
    agence: trunc(input.agence, 120),
    direction: trunc(input.direction, 140),
    telephone: trunc(input.telephone, 40),
    observations: trunc(input.observations, 1000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'beneficiaires', id), payload);
    return { id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `beneficiaires/${id}`);
  }
}

export async function updateBeneficiaire(
  uid: string,
  id: string,
  input: Omit<Beneficiaire, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'beneficiaires', id), {
      nomComplet: trunc(input.nomComplet, 160),
      matricule: trunc(input.matricule, 60),
      cin: trunc(input.cin, 40),
      fonction: trunc(input.fonction, 120),
      service: trunc(input.service, 120),
      agence: trunc(input.agence, 120),
      direction: trunc(input.direction, 140),
      telephone: trunc(input.telephone, 40),
      observations: trunc(input.observations, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `beneficiaires/${id}`);
  }
}

export async function createInventoryItem(
  uid: string,
  input: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<InventoryItem> {
  const id = newId('itm');
  const payload = {
    ownerId: uid,
    designation: trunc(input.designation, 200),
    reference: trunc(input.reference, 100),
    categorie: trunc(input.categorie, 80),
    description: trunc(input.description, 1000),
    uniteMesure: trunc(input.uniteMesure || 'Unité', 40),
    typeArticle: input.typeArticle,
    infosComplementaires: trunc(input.infosComplementaires, 1000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'inventoryItems', id), payload);
    return { id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inventoryItems/${id}`);
  }
}

export async function updateInventoryItem(
  uid: string,
  id: string,
  input: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'inventoryItems', id), {
      designation: trunc(input.designation, 200),
      reference: trunc(input.reference, 100),
      categorie: trunc(input.categorie, 80),
      description: trunc(input.description, 1000),
      uniteMesure: trunc(input.uniteMesure || 'Unité', 40),
      typeArticle: input.typeArticle,
      infosComplementaires: trunc(input.infosComplementaires, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inventoryItems/${id}`);
  }
}

export interface TransactionLineDraft {
  stockId?: string;
  reusableAssetId?: string;
  designation: string;
  reference: string;
  quantite: number;
  etat: string;
  observation: string;
  customColumns: Record<string, string | number>;
}

export interface CreateTransactionInput {
  operation: Operation;
  template: FormTemplate;
  settings: AppSettings;
  typeMouvement: TypeMouvementTransaction;
  beneficiaire: Beneficiaire;
  customFieldValues: Record<string, string | number | boolean>;
  lines: TransactionLineDraft[];
  observations: string;
  recuperateurNom?: string;
  dateEcheance?: string;
}

export async function executeTransactionAtomic(
  uid: string,
  input: CreateTransactionInput,
): Promise<{ transaction: Transaction; decharge: Decharge }> {
  const { operation, template, settings, typeMouvement, beneficiaire, lines } = input;
  if (operation.statut !== 'active') {
    throw new Error(
      `L'opération « ${operation.titre} » est actuellement « ${operation.statut} ». Seules les opérations actives acceptent de nouvelles transactions.`,
    );
  }
  if (lines.length === 0) {
    throw new Error('Ajoutez au moins une ligne d’article ou de document.');
  }

  const txId = newId('trx');
  const dechargeId = newId('dch');
  const nowIso = new Date().toISOString();

  const benefSnapshot: BeneficiaireSnapshot = {
    id: beneficiaire.id,
    nomComplet: beneficiaire.nomComplet,
    matricule: beneficiaire.matricule,
    cin: beneficiaire.cin,
    fonction: beneficiaire.fonction,
    service: beneficiaire.service,
    agence: beneficiaire.agence || '',
    direction: beneficiaire.direction,
    telephone: beneficiaire.telephone || '',
  };

  let createdTx!: Transaction;
  let createdDecharge!: Decharge;
  const pendingMovements: Array<Omit<InventoryMovement, 'id' | 'createdAt'> & { id: string }> = [];

  try {
    await runTransaction(db, async (tx) => {
      const opRef = doc(db, 'operations', operation.id);
      const opSnap = await tx.get(opRef);
      if (!opSnap.exists()) throw new Error('Opération principale introuvable.');
      const curOp = { id: opSnap.id, ...opSnap.data() } as Operation;
      if (curOp.statut !== 'active') {
        throw new Error('Cette opération n’est plus active.');
      }

      // 1. Validate & read stocks if modeGestion === 'stock'
      const stockAggregates = new Map<string, { stock: OperationStock; deltaQty: number }>();
      if (curOp.modeGestion === 'stock') {
        for (const line of lines) {
          if (!line.stockId) continue;
          const existingEntry = stockAggregates.get(line.stockId);
          if (existingEntry) {
            existingEntry.deltaQty += line.quantite;
          } else {
            const sSnap = await tx.get(doc(db, 'operationStocks', line.stockId));
            if (!sSnap.exists()) {
              throw new Error(`Article de stock introuvable pour « ${line.designation} ».`);
            }
            stockAggregates.set(line.stockId, {
              stock: { id: sSnap.id, ...sSnap.data() } as OperationStock,
              deltaQty: line.quantite,
            });
          }
        }
      }

      // 2. Validate & read reusable assets if modeGestion === 'pret_restitution'
      const assetSnaps = new Map<string, ReusableAsset>();
      if (curOp.modeGestion === 'pret_restitution') {
        for (const line of lines) {
          if (!line.reusableAssetId) {
            throw new Error(
              `Veuillez sélectionner un équipement précis du registre pour « ${line.designation} ».`,
            );
          }
          if (assetSnaps.has(line.reusableAssetId)) {
            throw new Error(
              `L'équipement « ${line.designation} » apparaît en double dans la même transaction.`,
            );
          }
          const aSnap = await tx.get(doc(db, 'reusableAssets', line.reusableAssetId));
          if (!aSnap.exists()) {
            throw new Error(`Équipement introuvable : ${line.designation}`);
          }
          const asset = { id: aSnap.id, ...aSnap.data() } as ReusableAsset;
          if (typeMouvement === 'remise' && asset.statut !== 'disponible') {
            throw new Error(
              `L'équipement « ${asset.designation} (${asset.reference}) » est déjà attribué à ${asset.currentBeneficiaireNom || 'un autre bénéficiaire'}. Impossible de l'attribuer simultanément.`,
            );
          }
          if (typeMouvement === 'restitution' && asset.statut !== 'prete') {
            throw new Error(
              `L'équipement « ${asset.designation} (${asset.reference}) » n'est pas actuellement en prêt.`,
            );
          }
          assetSnaps.set(line.reusableAssetId, asset);
        }
      }

      // 3. Validate unique document references if required
      const uniqueRefChecks: Array<{ refDocId: string; reference: string }> = [];
      if (curOp.requireUniqueDocRef && (typeMouvement === 'remise' || typeMouvement === 'echange')) {
        const seenInTx = new Set<string>();
        for (const line of lines) {
          const refText = (line.reference || '').trim();
          if (!refText) {
            throw new Error(
              `Une référence de document unique est obligatoire pour « ${line.designation} ».`,
            );
          }
          const cleanRef = sanitizeIdSegment(refText);
          if (seenInTx.has(cleanRef)) {
            throw new Error(`La référence « ${refText} » est saisie en double dans cette remise.`);
          }
          seenInTx.add(cleanRef);
          const refDocId = `${curOp.id}__${cleanRef}`.slice(0, 128);
          const refSnap = await tx.get(doc(db, 'usedDocRefs', refDocId));
          if (refSnap.exists()) {
            const existingRef = refSnap.data() as UsedDocRef;
            throw new Error(
              `La référence « ${refText} » a déjà été remise à ${existingRef.beneficiaireNom || 'un autre bénéficiaire'}. Remise en double interdite.`,
            );
          }
          uniqueRefChecks.push({ refDocId, reference: refText });
        }
      }

      // 4. Perform stock updates
      if (curOp.modeGestion === 'stock') {
        for (const [stockId, { stock, deltaQty }] of stockAggregates.entries()) {
          if (typeMouvement === 'remise' || typeMouvement === 'echange') {
            if (stock.quantiteDisponible < deltaQty) {
              throw new Error(
                `Stock insuffisant pour « ${stock.designation} » : demandé ${deltaQty} ${stock.unite}, disponible ${stock.quantiteDisponible} ${stock.unite}.`,
              );
            }
            const nextDisp = stock.quantiteDisponible - deltaQty;
            tx.update(doc(db, 'operationStocks', stockId), {
              quantiteDistribuee: stock.quantiteDistribuee + deltaQty,
              quantiteDisponible: nextDisp,
              updatedAt: serverTimestamp(),
            });
            pendingMovements.push({
              id: newId('mov'),
              ownerId: uid,
              operationId: curOp.id,
              stockId,
              transactionId: txId,
              designation: stock.designation,
              typeMouvement: 'sortie',
              quantite: deltaQty,
              stockAvant: stock.quantiteDisponible,
              stockApres: nextDisp,
              motif: `Remise à ${benefSnapshot.nomComplet}`,
              dateMouvement: nowIso,
            });
          } else if (typeMouvement === 'restitution') {
            const nextDisp = stock.quantiteDisponible + deltaQty;
            tx.update(doc(db, 'operationStocks', stockId), {
              quantiteRetournee: stock.quantiteRetournee + deltaQty,
              quantiteDisponible: nextDisp,
              updatedAt: serverTimestamp(),
            });
            pendingMovements.push({
              id: newId('mov'),
              ownerId: uid,
              operationId: curOp.id,
              stockId,
              transactionId: txId,
              designation: stock.designation,
              typeMouvement: 'retour',
              quantite: deltaQty,
              stockAvant: stock.quantiteDisponible,
              stockApres: nextDisp,
              motif: `Restitution par ${benefSnapshot.nomComplet}`,
              dateMouvement: nowIso,
            });
          } else if (typeMouvement === 'dotation_complementaire') {
            const nextDisp = stock.quantiteDisponible + deltaQty;
            tx.update(doc(db, 'operationStocks', stockId), {
              quantiteEntree: stock.quantiteEntree + deltaQty,
              quantiteDisponible: nextDisp,
              updatedAt: serverTimestamp(),
            });
            pendingMovements.push({
              id: newId('mov'),
              ownerId: uid,
              operationId: curOp.id,
              stockId,
              transactionId: txId,
              designation: stock.designation,
              typeMouvement: 'entree',
              quantite: deltaQty,
              stockAvant: stock.quantiteDisponible,
              stockApres: nextDisp,
              motif: `Entrée complémentaire (${benefSnapshot.nomComplet})`,
              dateMouvement: nowIso,
            });
          }
        }
      }

      // 5. Perform reusable asset transitions
      if (curOp.modeGestion === 'pret_restitution') {
        for (const line of lines) {
          if (!line.reusableAssetId) continue;
          const assetRef = doc(db, 'reusableAssets', line.reusableAssetId);
          if (typeMouvement === 'remise') {
            tx.update(assetRef, {
              statut: 'prete',
              etatActuel: trunc(line.etat || 'Bon état', 120),
              currentBeneficiaireId: benefSnapshot.id,
              currentBeneficiaireNom: benefSnapshot.nomComplet,
              currentTransactionId: txId,
              dateRemise: nowIso,
              dateEcheance: trunc(input.dateEcheance || '', 40),
              observations: trunc(line.observation, 500),
              updatedAt: serverTimestamp(),
            });
          } else if (typeMouvement === 'restitution') {
            tx.update(assetRef, {
              statut: 'disponible',
              etatActuel: trunc(line.etat || 'Bon état', 120),
              currentBeneficiaireId: '',
              currentBeneficiaireNom: '',
              currentTransactionId: '',
              dateRemise: '',
              dateEcheance: '',
              observations: trunc(line.observation, 500),
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      // 6. Write unique doc ref locks
      for (const u of uniqueRefChecks) {
        tx.set(doc(db, 'usedDocRefs', u.refDocId), {
          ownerId: uid,
          operationId: curOp.id,
          reference: trunc(u.reference, 120),
          transactionId: txId,
          beneficiaireNom: trunc(benefSnapshot.nomComplet, 160),
          createdAt: serverTimestamp(),
        });
      }

      // 7. Counters & numbers
      const nextTxCounter = (curOp.transactionCounter || 0) + 1;
      const nextDchCounter = (curOp.dechargeCounter || 0) + 1;
      const totalQty = lines.reduce((sum, l) => sum + Math.max(0, Number(l.quantite) || 0), 0);
      const year = nowIso.slice(0, 4);
      const txNumero = `TRX-${curOp.code.replace(/^OP-/, '')}-${String(nextTxCounter).padStart(4, '0')}`;
      const dechargePrefix = settings.prefixeDecharge || 'DCH';
      const dechargeNumero = `${dechargePrefix}-${year}-${curOp.code.slice(-4)}-${String(nextDchCounter).padStart(4, '0')}`;

      tx.update(opRef, {
        transactionCounter: nextTxCounter,
        dechargeCounter: nextDchCounter,
        totalTransactions: (curOp.totalTransactions || 0) + 1,
        totalQuantiteDistribuee:
          typeMouvement === 'restitution'
            ? curOp.totalQuantiteDistribuee
            : (curOp.totalQuantiteDistribuee || 0) + totalQty,
        totalQuantiteRestituee:
          typeMouvement === 'restitution'
            ? (curOp.totalQuantiteRestituee || 0) + totalQty
            : curOp.totalQuantiteRestituee,
        updatedAt: serverTimestamp(),
      });

      const formTemplateSnapshot = {
        version: template.version,
        fields: template.fields,
        tableColumns: template.tableColumns,
        dechargeConfig: template.dechargeConfig,
      };

      const txPayload: Omit<Transaction, 'id'> = {
        ownerId: uid,
        operationId: curOp.id,
        operationTitre: trunc(curOp.titre, 200),
        operationCategorie: trunc(curOp.categorie, 80),
        numero: trunc(txNumero, 60),
        typeMouvement,
        statut: 'validee',
        dateTransaction: nowIso,
        beneficiaireId: benefSnapshot.id,
        beneficiaireSnapshot: benefSnapshot,
        customFieldValues: input.customFieldValues,
        formTemplateSnapshot,
        totalQuantite: totalQty,
        itemCount: lines.length,
        observations: trunc(input.observations, 2000),
        recuperateurNom: trunc(input.recuperateurNom || settings.gestionnaireNom, 160),
        dechargeId,
        dechargeNumero: trunc(dechargeNumero, 60),
        motifAnnulation: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(doc(db, 'transactions', txId), txPayload);

      const customFieldsForPdf = template.fields
        .filter((f) => f.showInDecharge)
        .map((f) => {
          const rawVal = input.customFieldValues[f.id];
          let formatted = '—';
          if (typeof rawVal === 'boolean') formatted = rawVal ? 'Oui' : 'Non';
          else if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
            formatted = String(rawVal);
          }
          return { label: f.label, value: formatted };
        });

      const dechargeSnapshot: DechargeSnapshot = {
        numero: dechargeNumero,
        typeDecharge: typeMouvement,
        operationCode: curOp.code,
        operationTitre: curOp.titre,
        operationCategorie: curOp.categorie,
        modeGestion: curOp.modeGestion,
        dateEdition: nowIso,
        transactionNumero: txNumero,
        beneficiaire: benefSnapshot,
        customFields: customFieldsForPdf,
        tableColumns: template.tableColumns,
        items: lines.map((l) => ({
          designation: l.designation,
          reference: l.reference || '',
          quantite: l.quantite,
          etat: l.etat || '',
          observation: l.observation || '',
          customColumns: l.customColumns || {},
        })),
        observations: trunc(input.observations, 2000),
        recuperateurNom: trunc(input.recuperateurNom || settings.gestionnaireNom, 160),
        dechargeConfig: template.dechargeConfig,
      };

      const dechargePayload: Omit<Decharge, 'id'> = {
        ownerId: uid,
        operationId: curOp.id,
        transactionId: txId,
        numero: trunc(dechargeNumero, 60),
        typeDecharge: typeMouvement,
        operationTitre: trunc(curOp.titre, 200),
        dateEdition: nowIso,
        beneficiaireId: benefSnapshot.id,
        beneficiaireNom: trunc(benefSnapshot.nomComplet, 160),
        beneficiaireMatricule: trunc(benefSnapshot.matricule, 60),
        snapshot: dechargeSnapshot,
        reprintCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(doc(db, 'decharges', dechargeId), dechargePayload);

      tx.set(doc(db, 'auditLogs', newId('log')), {
        ownerId: uid,
        operationId: curOp.id,
        entityType: 'Transaction',
        entityId: txId,
        action: `Validation ${typeMouvement} (${txNumero})`,
        motif: `Transaction validée pour ${benefSnapshot.nomComplet} (${lines.length} ligne(s), qté totale ${totalQty})`,
        details: `Décharge ${dechargeNumero}`,
        actorEmail: AUTHORIZED_MANAGER_EMAIL,
        createdAt: serverTimestamp(),
      });

      createdTx = { id: txId, ...txPayload };
      createdDecharge = { id: dechargeId, ...dechargePayload };
    });

    // Write transactionItems and inventoryMovements in chunked batches (<= 10 docs each)
    const allFollowUpDocs: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];
    for (const line of lines) {
      allFollowUpDocs.push({
        col: 'transactionItems',
        id: newId('tmi'),
        data: {
          ownerId: uid,
          operationId: operation.id,
          transactionId: txId,
          transactionNumero: trunc(createdTx.numero, 60),
          beneficiaireId: trunc(benefSnapshot.id, 128),
          beneficiaireNom: trunc(benefSnapshot.nomComplet, 160),
          stockId: trunc(line.stockId, 128),
          reusableAssetId: trunc(line.reusableAssetId, 128),
          designation: trunc(line.designation, 200),
          reference: trunc(line.reference, 120),
          quantite: Math.max(1, Number(line.quantite) || 1),
          etat: trunc(line.etat, 100),
          observation: trunc(line.observation, 500),
          customColumns: line.customColumns || {},
          dateTransaction: nowIso,
          createdAt: serverTimestamp(),
        },
      });
    }
    for (const mv of pendingMovements) {
      allFollowUpDocs.push({
        col: 'inventoryMovements',
        id: mv.id,
        data: {
          ownerId: mv.ownerId,
          operationId: mv.operationId,
          stockId: mv.stockId,
          transactionId: mv.transactionId || '',
          designation: trunc(mv.designation, 200),
          typeMouvement: mv.typeMouvement,
          quantite: mv.quantite,
          stockAvant: mv.stockAvant,
          stockApres: mv.stockApres,
          motif: trunc(mv.motif, 500),
          dateMouvement: mv.dateMouvement,
          createdAt: serverTimestamp(),
        },
      });
    }

    for (let i = 0; i < allFollowUpDocs.length; i += 10) {
      const chunk = allFollowUpDocs.slice(i, i + 10);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.set(doc(db, item.col, item.id), item.data);
      }
      await batch.commit();
    }

    return { transaction: createdTx, decharge: createdDecharge };
  } catch (error) {
    if (isFirestorePermissionOrNetworkError(error)) {
      handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
    }
    throw error;
  }
}

export async function cancelTransactionWithReason(
  uid: string,
  txDoc: Transaction,
  items: TransactionItem[],
  operation: Operation,
  motif: string,
): Promise<void> {
  if (!motif.trim()) throw new Error("Le motif d'annulation est obligatoire.");
  if (txDoc.statut === 'annulee') throw new Error('Cette transaction est déjà annulée.');

  const nowIso = new Date().toISOString();
  const pendingMovements: Array<Record<string, unknown>> = [];

  try {
    await runTransaction(db, async (tx) => {
      const txRef = doc(db, 'transactions', txDoc.id);
      const snap = await tx.get(txRef);
      if (!snap.exists()) throw new Error('Transaction introuvable.');
      const cur = snap.data() as Transaction;
      if (cur.statut === 'annulee') throw new Error('Déjà annulée.');

      // Restore stocks if stock mode
      if (operation.modeGestion === 'stock') {
        const byStock = new Map<string, number>();
        for (const it of items) {
          if (!it.stockId) continue;
          byStock.set(it.stockId, (byStock.get(it.stockId) || 0) + it.quantite);
        }
        for (const [stockId, qty] of byStock.entries()) {
          const sRef = doc(db, 'operationStocks', stockId);
          const sSnap = await tx.get(sRef);
          if (!sSnap.exists()) continue;
          const s = sSnap.data() as OperationStock;
          let nextDisp = s.quantiteDisponible;
          let nextDistrib = s.quantiteDistribuee;
          let nextRet = s.quantiteRetournee;
          if (txDoc.typeMouvement === 'remise' || txDoc.typeMouvement === 'echange') {
            nextDisp += qty;
            nextDistrib = Math.max(0, nextDistrib - qty);
          } else if (txDoc.typeMouvement === 'restitution') {
            nextDisp = Math.max(0, nextDisp - qty);
            nextRet = Math.max(0, nextRet - qty);
          }
          tx.update(sRef, {
            quantiteDisponible: nextDisp,
            quantiteDistribuee: nextDistrib,
            quantiteRetournee: nextRet,
            updatedAt: serverTimestamp(),
          });
          pendingMovements.push({
            id: newId('mov'),
            ownerId: uid,
            operationId: operation.id,
            stockId,
            transactionId: txDoc.id,
            designation: s.designation,
            typeMouvement: 'correction',
            quantite: qty,
            stockAvant: s.quantiteDisponible,
            stockApres: nextDisp,
            motif: trunc(`Annulation ${txDoc.numero} : ${motif}`, 500),
            dateMouvement: nowIso,
            createdAt: serverTimestamp(),
          });
        }
      }

      // Restore reusable assets if currently tied to this transaction
      if (operation.modeGestion === 'pret_restitution') {
        for (const it of items) {
          if (!it.reusableAssetId) continue;
          const aRef = doc(db, 'reusableAssets', it.reusableAssetId);
          const aSnap = await tx.get(aRef);
          if (!aSnap.exists()) continue;
          const asset = aSnap.data() as ReusableAsset;
          if (asset.statut === 'prete' && asset.currentTransactionId === txDoc.id) {
            tx.update(aRef, {
              statut: 'disponible',
              currentBeneficiaireId: '',
              currentBeneficiaireNom: '',
              currentTransactionId: '',
              dateRemise: '',
              dateEcheance: '',
              observations: trunc(`Annulation ${txDoc.numero}`, 500),
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      // Release unique document refs tied to this transaction
      if (operation.requireUniqueDocRef) {
        for (const it of items) {
          if (!it.reference) continue;
          const refDocId = `${operation.id}__${sanitizeIdSegment(it.reference)}`.slice(0, 128);
          const refDoc = await tx.get(doc(db, 'usedDocRefs', refDocId));
          if (refDoc.exists() && (refDoc.data() as UsedDocRef).transactionId === txDoc.id) {
            tx.delete(doc(db, 'usedDocRefs', refDocId));
          }
        }
      }

      tx.update(txRef, {
        statut: 'annulee',
        motifAnnulation: trunc(motif, 500),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'auditLogs', newId('log')), {
        ownerId: uid,
        operationId: operation.id,
        entityType: 'Transaction',
        entityId: txDoc.id,
        action: `Annulation transaction ${txDoc.numero}`,
        motif: trunc(motif, 1000),
        details: `Bénéficiaire : ${txDoc.beneficiaireSnapshot.nomComplet}`,
        actorEmail: AUTHORIZED_MANAGER_EMAIL,
        createdAt: serverTimestamp(),
      });
    });

    for (let i = 0; i < pendingMovements.length; i += 10) {
      const chunk = pendingMovements.slice(i, i + 10);
      const batch = writeBatch(db);
      for (const mv of chunk) {
        const { id, ...data } = mv;
        batch.set(doc(db, 'inventoryMovements', String(id)), data);
      }
      await batch.commit();
    }
  } catch (error) {
    if (isFirestorePermissionOrNetworkError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, `transactions/${txDoc.id}`);
    }
    throw error;
  }
}

export async function incrementDechargeReprint(decharge: Decharge): Promise<void> {
  try {
    await updateDoc(doc(db, 'decharges', decharge.id), {
      reprintCount: (decharge.reprintCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `decharges/${decharge.id}`);
  }
}
