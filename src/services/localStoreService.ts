import {
  AppSettings,
  Beneficiaire,
  BeneficiaireSnapshot,
  Decharge,
  DechargeConfig,
  DechargeSnapshot,
  FormTemplate,
  InventoryItem,
  InventoryMovement,
  Operation,
  OperationStock,
  ReusableAsset,
  Transaction,
  TransactionItem,
  TypeMouvementStock,
  UsedDocRef,
} from '../types/domain';
import {
  CreateOperationInput,
  CreateTransactionInput,
  WorkspaceData,
} from './firestoreService';
import { buildDefaultFormTemplate, sanitizeIdSegment } from '../utils/formDefaults';

const STORAGE_KEY = 'registre_provincial_workspace_v1';
const LOCAL_OWNER_ID = 'local_gestionnaire';
const LOCAL_ACTOR_LABEL = 'Gestionnaire local (accès direct)';

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultSettings(): AppSettings {
  const now = new Date().toISOString();
  return {
    id: LOCAL_OWNER_ID,
    ownerId: LOCAL_OWNER_ID,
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
    createdAt: now,
    updatedAt: now,
  };
}

function readStore(): WorkspaceData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WorkspaceData>;
      return {
        settings: parsed.settings || defaultSettings(),
        operations: parsed.operations || [],
        formTemplates: parsed.formTemplates || [],
        stocks: parsed.stocks || [],
        reusableAssets: parsed.reusableAssets || [],
        beneficiaires: parsed.beneficiaires || [],
        inventoryItems: parsed.inventoryItems || [],
        transactions: parsed.transactions || [],
        transactionItems: parsed.transactionItems || [],
        movements: parsed.movements || [],
        decharges: parsed.decharges || [],
        auditLogs: parsed.auditLogs || [],
        usedDocRefs: parsed.usedDocRefs || [],
      };
    }
  } catch {
    // Fallback to clean store
  }
  const initial: WorkspaceData = {
    settings: defaultSettings(),
    operations: [],
    formTemplates: [],
    stocks: [],
    reusableAssets: [],
    beneficiaires: [],
    inventoryItems: [],
    transactions: [],
    transactionItems: [],
    movements: [],
    decharges: [],
    auditLogs: [],
    usedDocRefs: [],
  };
  writeStore(initial);
  return initial;
}

function writeStore(data: WorkspaceData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function localFetchWorkspaceData(): WorkspaceData {
  const store = readStore();
  const sortByDateDesc = <
    T extends {
      dateTransaction?: string;
      dateDebut?: string;
      dateEdition?: string;
      dateMouvement?: string;
    },
  >(
    arr: T[],
  ) =>
    [...arr].sort((a, b) => {
      const da = a.dateTransaction || a.dateEdition || a.dateMouvement || a.dateDebut || '';
      const dbStr = b.dateTransaction || b.dateEdition || b.dateMouvement || b.dateDebut || '';
      return dbStr.localeCompare(da);
    });

  return {
    ...store,
    operations: sortByDateDesc(store.operations),
    beneficiaires: [...store.beneficiaires].sort((a, b) =>
      a.nomComplet.localeCompare(b.nomComplet, 'fr'),
    ),
    inventoryItems: [...store.inventoryItems].sort((a, b) =>
      a.designation.localeCompare(b.designation, 'fr'),
    ),
    transactions: sortByDateDesc(store.transactions),
    movements: sortByDateDesc(store.movements),
    decharges: sortByDateDesc(store.decharges),
  };
}

export function localUpdateAppSettings(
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
): void {
  const store = readStore();
  store.settings = {
    ...store.settings,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
}

export function localCreateOperationWithSetup(input: CreateOperationInput): string {
  const store = readStore();
  const opId = genId('op');
  const tplId = `tpl_${opId}`;
  const nowIso = new Date().toISOString();
  const year = (input.dateDebut || nowIso).slice(0, 4);
  const code = `OP-${year}-${Math.floor(1000 + Math.random() * 9000)}`;

  const totalInitQty =
    input.modeGestion === 'stock'
      ? input.initialStocks.reduce(
          (acc, s) => acc + Math.max(0, Number(s.quantiteInitiale) || 0),
          0,
        ) || Math.max(0, Number(input.quantiteInitiale) || 0)
      : input.modeGestion === 'pret_restitution'
        ? input.initialAssets.length
        : Math.max(0, Number(input.quantiteInitiale) || 0);

  const templateDefaults =
    input.customTemplate || buildDefaultFormTemplate(input.modeGestion, input.categorie);

  const newOp: Operation = {
    id: opId,
    ownerId: LOCAL_OWNER_ID,
    code,
    titre: input.titre.trim(),
    description: input.description.trim(),
    categorie: input.categorie,
    modeGestion: input.modeGestion,
    statut: input.statut,
    dateDebut: input.dateDebut,
    dateCloture: '',
    uniteMesure: input.uniteMesure || 'Unité',
    quantiteInitiale: totalInitQty,
    infosComplementaires: input.infosComplementaires || '',
    requireUniqueDocRef: Boolean(input.requireUniqueDocRef),
    formVersion: 1,
    transactionCounter: 0,
    dechargeCounter: 0,
    totalTransactions: 0,
    totalQuantiteDistribuee: 0,
    totalQuantiteRestituee: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.operations.unshift(newOp);
  store.formTemplates.push({
    id: tplId,
    ownerId: LOCAL_OWNER_ID,
    operationId: opId,
    version: 1,
    fields: templateDefaults.fields,
    tableColumns: templateDefaults.tableColumns,
    dechargeConfig: templateDefaults.dechargeConfig,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  if (input.modeGestion === 'stock') {
    for (const s of input.initialStocks) {
      if (!s.designation.trim()) continue;
      const qty = Math.max(0, Number(s.quantiteInitiale) || 0);
      const stockId = genId('stk');
      store.stocks.push({
        id: stockId,
        ownerId: LOCAL_OWNER_ID,
        operationId: opId,
        inventoryItemId: s.inventoryItemId || '',
        designation: s.designation.trim(),
        reference: s.reference.trim(),
        unite: s.unite || input.uniteMesure || 'Unité',
        quantiteInitiale: qty,
        quantiteEntree: 0,
        quantiteDistribuee: 0,
        quantiteRetournee: 0,
        quantiteDisponible: qty,
        seuilAlerte: Math.max(0, Number(s.seuilAlerte) || 5),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      store.movements.unshift({
        id: genId('mov'),
        ownerId: LOCAL_OWNER_ID,
        operationId: opId,
        stockId,
        designation: s.designation.trim(),
        typeMouvement: 'initial',
        quantite: qty,
        stockAvant: 0,
        stockApres: qty,
        motif: "Dotation initiale à l'ouverture de l'opération",
        dateMouvement: nowIso,
        createdAt: nowIso,
      });
    }
  } else if (input.modeGestion === 'pret_restitution') {
    for (const a of input.initialAssets) {
      if (!a.designation.trim()) continue;
      store.reusableAssets.push({
        id: genId('ast'),
        ownerId: LOCAL_OWNER_ID,
        operationId: opId,
        inventoryItemId: a.inventoryItemId || '',
        designation: a.designation.trim(),
        reference: a.reference.trim() || `REF-${Math.floor(100 + Math.random() * 900)}`,
        numeroSerie: a.numeroSerie.trim(),
        statut: 'disponible',
        etatActuel: a.etatActuel || 'Bon état',
        currentBeneficiaireId: '',
        currentBeneficiaireNom: '',
        currentTransactionId: '',
        dateRemise: '',
        dateEcheance: '',
        observations: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  store.auditLogs.unshift({
    id: genId('log'),
    ownerId: LOCAL_OWNER_ID,
    operationId: opId,
    entityType: 'Operation',
    entityId: opId,
    action: 'Création opération',
    motif: `Création de l'opération « ${newOp.titre} » (${newOp.modeGestion})`,
    details: `Code: ${code}`,
    actorEmail: LOCAL_ACTOR_LABEL,
    createdAt: nowIso,
  });

  writeStore(store);
  return opId;
}

export function localDuplicateOperation(
  sourceOp: Operation,
  sourceTemplate: FormTemplate | undefined,
  sourceStocks: OperationStock[],
  newTitre: string,
  newDateDebut: string,
  stockMode: 'zero' | 'initial',
): string {
  const tpl =
    sourceTemplate || buildDefaultFormTemplate(sourceOp.modeGestion, sourceOp.categorie);
  return localCreateOperationWithSetup({
    titre: newTitre,
    description: sourceOp.description || '',
    categorie: sourceOp.categorie,
    modeGestion: sourceOp.modeGestion,
    statut: 'active',
    dateDebut: newDateDebut,
    uniteMesure: sourceOp.uniteMesure,
    quantiteInitiale: stockMode === 'initial' ? sourceOp.quantiteInitiale : 0,
    infosComplementaires: sourceOp.infosComplementaires || '',
    requireUniqueDocRef: sourceOp.requireUniqueDocRef,
    initialStocks:
      sourceOp.modeGestion === 'stock'
        ? sourceStocks.map((s) => ({
            inventoryItemId: s.inventoryItemId || '',
            designation: s.designation,
            reference: s.reference || '',
            unite: s.unite,
            quantiteInitiale: stockMode === 'initial' ? s.quantiteInitiale : 0,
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

export function localUpdateOperationMeta(
  op: Operation,
  patch: Partial<Operation>,
  motif?: string,
): void {
  const store = readStore();
  const nowIso = new Date().toISOString();
  store.operations = store.operations.map((o) => {
    if (o.id !== op.id) return o;
    const next = { ...o, ...patch, updatedAt: nowIso };
    if (patch.statut === 'cloturee' && !patch.dateCloture) {
      next.dateCloture = nowIso.slice(0, 10);
    }
    return next;
  });
  store.auditLogs.unshift({
    id: genId('log'),
    ownerId: LOCAL_OWNER_ID,
    operationId: op.id,
    entityType: 'Operation',
    entityId: op.id,
    action: patch.statut ? `Changement de statut (${patch.statut})` : 'Mise à jour opération',
    motif: motif || `Modification des paramètres de « ${op.titre} »`,
    details: '',
    actorEmail: LOCAL_ACTOR_LABEL,
    createdAt: nowIso,
  });
  writeStore(store);
}

export function localUpdateFormTemplate(
  operation: Operation,
  templateId: string,
  nextFields: FormTemplate['fields'],
  nextColumns: FormTemplate['tableColumns'],
  nextDechargeConfig: DechargeConfig,
): number {
  const store = readStore();
  const nextVersion = (operation.formVersion || 1) + 1;
  const nowIso = new Date().toISOString();

  const existingIdx = store.formTemplates.findIndex((t) => t.id === templateId);
  if (existingIdx >= 0) {
    store.formTemplates[existingIdx] = {
      ...store.formTemplates[existingIdx],
      version: nextVersion,
      fields: nextFields,
      tableColumns: nextColumns,
      dechargeConfig: nextDechargeConfig,
      updatedAt: nowIso,
    };
  } else {
    store.formTemplates.push({
      id: templateId,
      ownerId: LOCAL_OWNER_ID,
      operationId: operation.id,
      version: nextVersion,
      fields: nextFields,
      tableColumns: nextColumns,
      dechargeConfig: nextDechargeConfig,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  store.operations = store.operations.map((o) =>
    o.id === operation.id ? { ...o, formVersion: nextVersion, updatedAt: nowIso } : o,
  );
  store.auditLogs.unshift({
    id: genId('log'),
    ownerId: LOCAL_OWNER_ID,
    operationId: operation.id,
    entityType: 'FormTemplate',
    entityId: templateId,
    action: `Mise à jour formulaire (v${nextVersion})`,
    motif: 'Personnalisation du modèle de formulaire pour les futures transactions',
    details: `${nextFields.length} champ(s), ${nextColumns.length} colonne(s)`,
    actorEmail: LOCAL_ACTOR_LABEL,
    createdAt: nowIso,
  });
  writeStore(store);
  return nextVersion;
}

export function localAddOperationStockItem(
  operationId: string,
  item: {
    inventoryItemId?: string;
    designation: string;
    reference: string;
    unite: string;
    quantiteInitiale: number;
    seuilAlerte?: number;
  },
): string {
  const store = readStore();
  const stockId = genId('stk');
  const qty = Math.max(0, Number(item.quantiteInitiale) || 0);
  const nowIso = new Date().toISOString();
  store.stocks.push({
    id: stockId,
    ownerId: LOCAL_OWNER_ID,
    operationId,
    inventoryItemId: item.inventoryItemId || '',
    designation: item.designation.trim(),
    reference: item.reference.trim(),
    unite: item.unite || 'Unité',
    quantiteInitiale: qty,
    quantiteEntree: 0,
    quantiteDistribuee: 0,
    quantiteRetournee: 0,
    quantiteDisponible: qty,
    seuilAlerte: Math.max(0, Number(item.seuilAlerte) || 5),
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  store.movements.unshift({
    id: genId('mov'),
    ownerId: LOCAL_OWNER_ID,
    operationId,
    stockId,
    designation: item.designation.trim(),
    typeMouvement: 'initial',
    quantite: qty,
    stockAvant: 0,
    stockApres: qty,
    motif: "Ajout d'un nouvel article au stock de l'opération",
    dateMouvement: nowIso,
    createdAt: nowIso,
  });
  writeStore(store);
  return stockId;
}

export function localAdjustOperationStock(
  stock: OperationStock,
  mode: 'entree' | 'correction_plus' | 'correction_minus',
  quantite: number,
  motif: string,
): void {
  const qty = Math.max(0, Number(quantite) || 0);
  if (qty <= 0) throw new Error('La quantité doit être strictement positive.');
  if (!motif.trim()) throw new Error('Le motif est obligatoire.');

  const store = readStore();
  const idx = store.stocks.findIndex((s) => s.id === stock.id);
  if (idx < 0) throw new Error('Ligne de stock introuvable.');
  const cur = store.stocks[idx];

  let nextEntree = cur.quantiteEntree;
  let nextDisp = cur.quantiteDisponible;
  let mvType: TypeMouvementStock = 'entree';

  if (mode === 'entree' || mode === 'correction_plus') {
    nextEntree += qty;
    nextDisp += qty;
    mvType = mode === 'entree' ? 'entree' : 'correction';
  } else {
    if (cur.quantiteDisponible < qty) {
      throw new Error(
        `Impossible de déduire ${qty} ${cur.unite} : stock disponible insuffisant (${cur.quantiteDisponible}).`,
      );
    }
    nextDisp -= qty;
    mvType = 'correction';
  }

  const nowIso = new Date().toISOString();
  store.stocks[idx] = {
    ...cur,
    quantiteEntree: nextEntree,
    quantiteDisponible: nextDisp,
    updatedAt: nowIso,
  };
  store.movements.unshift({
    id: genId('mov'),
    ownerId: LOCAL_OWNER_ID,
    operationId: cur.operationId,
    stockId: stock.id,
    designation: cur.designation,
    typeMouvement: mvType,
    quantite: qty,
    stockAvant: cur.quantiteDisponible,
    stockApres: nextDisp,
    motif: motif.trim(),
    dateMouvement: nowIso,
    createdAt: nowIso,
  });
  store.auditLogs.unshift({
    id: genId('log'),
    ownerId: LOCAL_OWNER_ID,
    operationId: cur.operationId,
    entityType: 'OperationStock',
    entityId: stock.id,
    action: mode === 'entree' ? 'Entrée complémentaire' : 'Correction de stock',
    motif: motif.trim(),
    details: `${cur.designation} : ${cur.quantiteDisponible} → ${nextDisp} ${cur.unite}`,
    actorEmail: LOCAL_ACTOR_LABEL,
    createdAt: nowIso,
  });
  writeStore(store);
}

export function localAddReusableAsset(
  operationId: string,
  input: {
    inventoryItemId?: string;
    designation: string;
    reference: string;
    numeroSerie?: string;
    etatActuel: string;
    observations?: string;
  },
): string {
  const store = readStore();
  const assetId = genId('ast');
  const nowIso = new Date().toISOString();
  store.reusableAssets.push({
    id: assetId,
    ownerId: LOCAL_OWNER_ID,
    operationId,
    inventoryItemId: input.inventoryItemId || '',
    designation: input.designation.trim(),
    reference: input.reference.trim(),
    numeroSerie: (input.numeroSerie || '').trim(),
    statut: 'disponible',
    etatActuel: input.etatActuel || 'Bon état',
    currentBeneficiaireId: '',
    currentBeneficiaireNom: '',
    currentTransactionId: '',
    dateRemise: '',
    dateEcheance: '',
    observations: input.observations || '',
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  writeStore(store);
  return assetId;
}

export function localCreateBeneficiaire(
  input: Omit<Beneficiaire, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Beneficiaire {
  const store = readStore();
  const nowIso = new Date().toISOString();
  const created: Beneficiaire = {
    id: genId('ben'),
    ownerId: LOCAL_OWNER_ID,
    ...input,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.beneficiaires.push(created);
  writeStore(store);
  return created;
}

export function localUpdateBeneficiaire(
  id: string,
  input: Omit<Beneficiaire, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): void {
  const store = readStore();
  const nowIso = new Date().toISOString();
  store.beneficiaires = store.beneficiaires.map((b) =>
    b.id === id ? { ...b, ...input, updatedAt: nowIso } : b,
  );
  writeStore(store);
}

export function localCreateInventoryItem(
  input: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): InventoryItem {
  const store = readStore();
  const nowIso = new Date().toISOString();
  const created: InventoryItem = {
    id: genId('itm'),
    ownerId: LOCAL_OWNER_ID,
    ...input,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.inventoryItems.push(created);
  writeStore(store);
  return created;
}

export function localUpdateInventoryItem(
  id: string,
  input: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): void {
  const store = readStore();
  const nowIso = new Date().toISOString();
  store.inventoryItems = store.inventoryItems.map((it) =>
    it.id === id ? { ...it, ...input, updatedAt: nowIso } : it,
  );
  writeStore(store);
}

export function localExecuteTransactionAtomic(input: CreateTransactionInput): {
  transaction: Transaction;
  decharge: Decharge;
} {
  const { operation, template, settings, typeMouvement, beneficiaire, lines } = input;
  const store = readStore();
  const opIdx = store.operations.findIndex((o) => o.id === operation.id);
  if (opIdx < 0) throw new Error('Opération principale introuvable.');
  const curOp = store.operations[opIdx];
  if (curOp.statut !== 'active') {
    throw new Error(
      `L'opération « ${curOp.titre} » est actuellement « ${curOp.statut} ». Seules les opérations actives acceptent de nouvelles transactions.`,
    );
  }
  if (lines.length === 0) {
    throw new Error('Ajoutez au moins une ligne d’article ou de document.');
  }

  const txId = genId('trx');
  const dechargeId = genId('dch');
  const nowIso = new Date().toISOString();

  // 1. Validate stocks
  const stockAggregates = new Map<string, number>();
  if (curOp.modeGestion === 'stock') {
    for (const l of lines) {
      if (!l.stockId) continue;
      stockAggregates.set(l.stockId, (stockAggregates.get(l.stockId) || 0) + l.quantite);
    }
    for (const [stockId, delta] of stockAggregates.entries()) {
      const s = store.stocks.find((x) => x.id === stockId);
      if (!s) throw new Error('Article de stock introuvable.');
      if ((typeMouvement === 'remise' || typeMouvement === 'echange') && s.quantiteDisponible < delta) {
        throw new Error(
          `Stock insuffisant pour « ${s.designation} » : demandé ${delta} ${s.unite}, disponible ${s.quantiteDisponible} ${s.unite}.`,
        );
      }
    }
  }

  // 2. Validate reusable assets
  if (curOp.modeGestion === 'pret_restitution') {
    const seenAssets = new Set<string>();
    for (const l of lines) {
      if (!l.reusableAssetId) {
        throw new Error(`Sélectionnez un équipement précis pour « ${l.designation} ».`);
      }
      if (seenAssets.has(l.reusableAssetId)) {
        throw new Error(`L'équipement « ${l.designation} » apparaît en double.`);
      }
      seenAssets.add(l.reusableAssetId);
      const ast = store.reusableAssets.find((a) => a.id === l.reusableAssetId);
      if (!ast) throw new Error(`Équipement introuvable : ${l.designation}`);
      if (typeMouvement === 'remise' && ast.statut !== 'disponible') {
        throw new Error(
          `L'équipement « ${ast.designation} (${ast.reference}) » est déjà attribué à ${ast.currentBeneficiaireNom || 'un autre bénéficiaire'}.`,
        );
      }
      if (typeMouvement === 'restitution' && ast.statut !== 'prete') {
        throw new Error(`L'équipement « ${ast.designation} (${ast.reference}) » n'est pas en prêt.`);
      }
    }
  }

  // 3. Validate unique doc refs
  const newUsedRefs: UsedDocRef[] = [];
  if (curOp.requireUniqueDocRef && (typeMouvement === 'remise' || typeMouvement === 'echange')) {
    const seenInTx = new Set<string>();
    for (const l of lines) {
      const refText = (l.reference || '').trim();
      if (!refText) {
        throw new Error(`Une référence unique est obligatoire pour « ${l.designation} ».`);
      }
      const cleanRef = sanitizeIdSegment(refText);
      if (seenInTx.has(cleanRef)) {
        throw new Error(`La référence « ${refText} » est saisie en double dans cette remise.`);
      }
      seenInTx.add(cleanRef);
      const refDocId = `${curOp.id}__${cleanRef}`;
      const existingRef = store.usedDocRefs.find((r) => r.id === refDocId);
      if (existingRef) {
        throw new Error(
          `La référence « ${refText} » a déjà été remise à ${existingRef.beneficiaireNom || 'un autre bénéficiaire'}.`,
        );
      }
      newUsedRefs.push({
        id: refDocId,
        ownerId: LOCAL_OWNER_ID,
        operationId: curOp.id,
        reference: refText,
        transactionId: txId,
        beneficiaireNom: beneficiaire.nomComplet,
        createdAt: nowIso,
      });
    }
  }

  // 4. Apply stock mutations
  if (curOp.modeGestion === 'stock') {
    for (const [stockId, delta] of stockAggregates.entries()) {
      const sIdx = store.stocks.findIndex((x) => x.id === stockId);
      const s = store.stocks[sIdx];
      if (typeMouvement === 'remise' || typeMouvement === 'echange') {
        const nextDisp = s.quantiteDisponible - delta;
        store.stocks[sIdx] = {
          ...s,
          quantiteDistribuee: s.quantiteDistribuee + delta,
          quantiteDisponible: nextDisp,
          updatedAt: nowIso,
        };
        store.movements.unshift({
          id: genId('mov'),
          ownerId: LOCAL_OWNER_ID,
          operationId: curOp.id,
          stockId,
          transactionId: txId,
          designation: s.designation,
          typeMouvement: 'sortie',
          quantite: delta,
          stockAvant: s.quantiteDisponible,
          stockApres: nextDisp,
          motif: `Remise à ${beneficiaire.nomComplet}`,
          dateMouvement: nowIso,
          createdAt: nowIso,
        });
      } else if (typeMouvement === 'restitution') {
        const nextDisp = s.quantiteDisponible + delta;
        store.stocks[sIdx] = {
          ...s,
          quantiteRetournee: s.quantiteRetournee + delta,
          quantiteDisponible: nextDisp,
          updatedAt: nowIso,
        };
        store.movements.unshift({
          id: genId('mov'),
          ownerId: LOCAL_OWNER_ID,
          operationId: curOp.id,
          stockId,
          transactionId: txId,
          designation: s.designation,
          typeMouvement: 'retour',
          quantite: delta,
          stockAvant: s.quantiteDisponible,
          stockApres: nextDisp,
          motif: `Restitution par ${beneficiaire.nomComplet}`,
          dateMouvement: nowIso,
          createdAt: nowIso,
        });
      }
    }
  }

  // 5. Apply reusable asset mutations
  if (curOp.modeGestion === 'pret_restitution') {
    for (const l of lines) {
      if (!l.reusableAssetId) continue;
      const aIdx = store.reusableAssets.findIndex((a) => a.id === l.reusableAssetId);
      const curAsset = store.reusableAssets[aIdx];
      if (typeMouvement === 'remise') {
        store.reusableAssets[aIdx] = {
          ...curAsset,
          statut: 'prete',
          etatActuel: l.etat || 'Bon état',
          currentBeneficiaireId: beneficiaire.id,
          currentBeneficiaireNom: beneficiaire.nomComplet,
          currentTransactionId: txId,
          dateRemise: nowIso,
          dateEcheance: input.dateEcheance || '',
          observations: l.observation || '',
          updatedAt: nowIso,
        };
      } else if (typeMouvement === 'restitution') {
        store.reusableAssets[aIdx] = {
          ...curAsset,
          statut: 'disponible',
          etatActuel: l.etat || 'Bon état',
          currentBeneficiaireId: '',
          currentBeneficiaireNom: '',
          currentTransactionId: '',
          dateRemise: '',
          dateEcheance: '',
          observations: l.observation || '',
          updatedAt: nowIso,
        };
      }
    }
  }

  store.usedDocRefs.push(...newUsedRefs);

  const nextTxCounter = (curOp.transactionCounter || 0) + 1;
  const nextDchCounter = (curOp.dechargeCounter || 0) + 1;
  const totalQty = lines.reduce((sum, l) => sum + Math.max(0, Number(l.quantite) || 0), 0);
  const year = nowIso.slice(0, 4);
  const txNumero = `TRX-${curOp.code.replace(/^OP-/, '')}-${String(nextTxCounter).padStart(4, '0')}`;
  const dechargePrefix = settings.prefixeDecharge || 'DCH';
  const dechargeNumero = `${dechargePrefix}-${year}-${curOp.code.slice(-4)}-${String(nextDchCounter).padStart(4, '0')}`;

  store.operations[opIdx] = {
    ...curOp,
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
    updatedAt: nowIso,
  };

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

  const transaction: Transaction = {
    id: txId,
    ownerId: LOCAL_OWNER_ID,
    operationId: curOp.id,
    operationTitre: curOp.titre,
    operationCategorie: curOp.categorie,
    numero: txNumero,
    typeMouvement,
    statut: 'validee',
    dateTransaction: nowIso,
    beneficiaireId: benefSnapshot.id,
    beneficiaireSnapshot: benefSnapshot,
    customFieldValues: input.customFieldValues,
    formTemplateSnapshot: {
      version: template.version,
      fields: template.fields,
      tableColumns: template.tableColumns,
      dechargeConfig: template.dechargeConfig,
    },
    totalQuantite: totalQty,
    itemCount: lines.length,
    observations: input.observations,
    recuperateurNom: input.recuperateurNom || settings.gestionnaireNom,
    dechargeId,
    dechargeNumero,
    motifAnnulation: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.transactions.unshift(transaction);

  for (const l of lines) {
    store.transactionItems.push({
      id: genId('tmi'),
      ownerId: LOCAL_OWNER_ID,
      operationId: curOp.id,
      transactionId: txId,
      transactionNumero: txNumero,
      beneficiaireId: benefSnapshot.id,
      beneficiaireNom: benefSnapshot.nomComplet,
      stockId: l.stockId || '',
      reusableAssetId: l.reusableAssetId || '',
      designation: l.designation,
      reference: l.reference || '',
      quantite: Math.max(1, Number(l.quantite) || 1),
      etat: l.etat || '',
      observation: l.observation || '',
      customColumns: l.customColumns || {},
      dateTransaction: nowIso,
      createdAt: nowIso,
    });
  }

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
    observations: input.observations,
    recuperateurNom: input.recuperateurNom || settings.gestionnaireNom,
    dechargeConfig: template.dechargeConfig,
  };

  const decharge: Decharge = {
    id: dechargeId,
    ownerId: LOCAL_OWNER_ID,
    operationId: curOp.id,
    transactionId: txId,
    numero: dechargeNumero,
    typeDecharge: typeMouvement,
    operationTitre: curOp.titre,
    dateEdition: nowIso,
    beneficiaireId: benefSnapshot.id,
    beneficiaireNom: benefSnapshot.nomComplet,
    beneficiaireMatricule: benefSnapshot.matricule,
    snapshot: dechargeSnapshot,
    reprintCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.decharges.unshift(decharge);

  store.auditLogs.unshift({
    id: genId('log'),
    ownerId: LOCAL_OWNER_ID,
    operationId: curOp.id,
    entityType: 'Transaction',
    entityId: txId,
    action: `Validation ${typeMouvement} (${txNumero})`,
    motif: `Transaction validée pour ${benefSnapshot.nomComplet} (${lines.length} ligne(s), qté totale ${totalQty})`,
    details: `Décharge ${dechargeNumero}`,
    actorEmail: LOCAL_ACTOR_LABEL,
    createdAt: nowIso,
  });

  writeStore(store);
  return { transaction, decharge };
}

export function localCancelTransactionWithReason(
  txDoc: Transaction,
  items: TransactionItem[],
  operation: Operation,
  motif: string,
): void {
  if (!motif.trim()) throw new Error("Le motif d'annulation est obligatoire.");
  const store = readStore();
  const txIdx = store.transactions.findIndex((t) => t.id === txDoc.id);
  if (txIdx < 0) throw new Error('Transaction introuvable.');
  if (store.transactions[txIdx].statut === 'annulee') throw new Error('Déjà annulée.');
  const nowIso = new Date().toISOString();

  if (operation.modeGestion === 'stock') {
    const byStock = new Map<string, number>();
    for (const it of items) {
      if (!it.stockId) continue;
      byStock.set(it.stockId, (byStock.get(it.stockId) || 0) + it.quantite);
    }
    for (const [stockId, qty] of byStock.entries()) {
      const sIdx = store.stocks.findIndex((s) => s.id === stockId);
      if (sIdx < 0) continue;
      const s = store.stocks[sIdx];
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
      store.stocks[sIdx] = {
        ...s,
        quantiteDisponible: nextDisp,
        quantiteDistribuee: nextDistrib,
        quantiteRetournee: nextRet,
        updatedAt: nowIso,
      };
      store.movements.unshift({
        id: genId('mov'),
        ownerId: LOCAL_OWNER_ID,
        operationId: operation.id,
        stockId,
        transactionId: txDoc.id,
        designation: s.designation,
        typeMouvement: 'correction',
        quantite: qty,
        stockAvant: s.quantiteDisponible,
        stockApres: nextDisp,
        motif: `Annulation ${txDoc.numero} : ${motif}`,
        dateMouvement: nowIso,
        createdAt: nowIso,
      });
    }
  }

  if (operation.modeGestion === 'pret_restitution') {
    for (const it of items) {
      if (!it.reusableAssetId) continue;
      const aIdx = store.reusableAssets.findIndex((a) => a.id === it.reusableAssetId);
      if (aIdx < 0) continue;
      const asset = store.reusableAssets[aIdx];
      if (asset.statut === 'prete' && asset.currentTransactionId === txDoc.id) {
        store.reusableAssets[aIdx] = {
          ...asset,
          statut: 'disponible',
          currentBeneficiaireId: '',
          currentBeneficiaireNom: '',
          currentTransactionId: '',
          dateRemise: '',
          dateEcheance: '',
          observations: `Annulation ${txDoc.numero}`,
          updatedAt: nowIso,
        };
      }
    }
  }

  if (operation.requireUniqueDocRef) {
    store.usedDocRefs = store.usedDocRefs.filter((r) => r.transactionId !== txDoc.id);
  }

  store.transactions[txIdx] = {
    ...store.transactions[txIdx],
    statut: 'annulee',
    motifAnnulation: motif.trim(),
    updatedAt: nowIso,
  };

  store.auditLogs.unshift({
    id: genId('log'),
    ownerId: LOCAL_OWNER_ID,
    operationId: operation.id,
    entityType: 'Transaction',
    entityId: txDoc.id,
    action: `Annulation transaction ${txDoc.numero}`,
    motif: motif.trim(),
    details: `Bénéficiaire : ${txDoc.beneficiaireSnapshot.nomComplet}`,
    actorEmail: LOCAL_ACTOR_LABEL,
    createdAt: nowIso,
  });

  writeStore(store);
}

export function localIncrementDechargeReprint(dechargeId: string): void {
  const store = readStore();
  store.decharges = store.decharges.map((d) =>
    d.id === dechargeId
      ? { ...d, reprintCount: (d.reprintCount || 0) + 1, updatedAt: new Date().toISOString() }
      : d,
  );
  writeStore(store);
}
