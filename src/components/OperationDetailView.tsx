import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Download,
  Eye,
  FilePlus2,
  PackagePlus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import {
  AppSettings,
  AuditLog,
  Beneficiaire,
  Decharge,
  FormTemplate,
  InventoryItem,
  InventoryMovement,
  Operation,
  OperationStock,
  OperationTab,
  ReusableAsset,
  StatutOperation,
  Transaction,
  TransactionItem,
  TypeMouvementTransaction,
  UsedDocRef,
} from '../types/domain';
import {
  AssetStatusLabel,
  OperationStatusLabel,
  TransactionStatusLabel,
  modeGestionShort,
  mouvementLabel,
} from './StatusText';
import { FormCustomizerPanel } from './FormCustomizerPanel';
import {
  OPERATION_CATEGORIES,
  buildDefaultFormTemplate,
  computeDurationDays,
  formatDateFr,
  formatDateTimeFr,
} from '../utils/formDefaults';
import { CreateTransactionInput, TransactionLineDraft } from '../services/firestoreService';
import { downloadDechargePdf } from '../services/pdfService';

interface OperationDetailViewProps {
  operation: Operation;
  template: FormTemplate;
  stocks: OperationStock[];
  reusableAssets: ReusableAsset[];
  transactions: Transaction[];
  transactionItems: TransactionItem[];
  movements: InventoryMovement[];
  decharges: Decharge[];
  auditLogs: AuditLog[];
  usedDocRefs: UsedDocRef[];
  beneficiaires: Beneficiaire[];
  inventoryItems: InventoryItem[];
  settings: AppSettings;
  onBack: () => void;
  onPreviewDecharge: (d: Decharge) => void;
  onSelectBeneficiaireProfile: (beneficiaireId: string) => void;
  onCreateBeneficiaireInline: (
    data: Omit<Beneficiaire, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<Beneficiaire>;
  onExecuteTransaction: (
    input: CreateTransactionInput,
  ) => Promise<{ transaction: Transaction; decharge: Decharge }>;
  onCancelTransaction: (tx: Transaction, motif: string) => Promise<void>;
  onAddStockItem: (item: {
    inventoryItemId?: string;
    designation: string;
    reference: string;
    unite: string;
    quantiteInitiale: number;
    seuilAlerte?: number;
  }) => Promise<void>;
  onAdjustStock: (
    stock: OperationStock,
    mode: 'entree' | 'correction_plus' | 'correction_minus',
    quantite: number,
    motif: string,
  ) => Promise<void>;
  onAddReusableAsset: (input: {
    inventoryItemId?: string;
    designation: string;
    reference: string;
    numeroSerie?: string;
    etatActuel: string;
    observations?: string;
  }) => Promise<void>;
  onUpdateOperationMeta: (
    patch: Partial<Operation>,
    motif?: string,
  ) => Promise<void>;
  onUpdateFormTemplate: (
    fields: FormTemplate['fields'],
    columns: FormTemplate['tableColumns'],
    dechargeConfig: FormTemplate['dechargeConfig'],
  ) => Promise<void>;
  onDuplicateOperation: (
    newTitre: string,
    newDate: string,
    stockMode: 'zero' | 'initial',
  ) => Promise<void>;
}

const OP_TABS: Array<{ id: OperationTab; label: string }> = [
  { id: 'overview', label: "Vue d'ensemble" },
  { id: 'new_transaction', label: 'Nouvelle transaction' },
  { id: 'transactions', label: 'Liste des transactions' },
  { id: 'stocks_assets', label: 'Stocks et quantités' },
  { id: 'beneficiaires', label: 'Bénéficiaires concernés' },
  { id: 'decharges', label: 'Décharges' },
  { id: 'movements', label: 'Historique des mouvements' },
  { id: 'settings', label: "Paramètres de l'opération" },
];

export function OperationDetailView(props: OperationDetailViewProps) {
  const {
    operation,
    template,
    stocks,
    reusableAssets,
    transactions,
    transactionItems,
    movements,
    decharges,
    auditLogs,
    usedDocRefs,
    beneficiaires,
    inventoryItems,
    settings,
  } = props;

  const [activeTab, setActiveTab] = useState<OperationTab>('overview');

  // --- New Transaction State ---
  const [typeMouvement, setTypeMouvement] = useState<TypeMouvementTransaction>('remise');
  const [benefSearch, setBenefSearch] = useState('');
  const [selectedBenefId, setSelectedBenefId] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string | number | boolean>>({});
  const [txObservations, setTxObservations] = useState('');
  const [recuperateurNom, setRecuperateurNom] = useState(settings.gestionnaireNom || '');
  const [dateEcheance, setDateEcheance] = useState('');
  const [lines, setLines] = useState<TransactionLineDraft[]>([
    {
      stockId: '',
      reusableAssetId: '',
      designation: '',
      reference: '',
      quantite: 1,
      etat: 'Neuf',
      observation: '',
      customColumns: {},
    },
  ]);
  const [txSubmitting, setTxSubmitting] = useState(false);
  const [txError, setTxError] = useState('');
  const [txSuccessMsg, setTxSuccessMsg] = useState('');

  // Inline new beneficiary modal
  const [showInlineBenef, setShowInlineBenef] = useState(false);
  const [newBen, setNewBen] = useState({
    nomComplet: '',
    matricule: '',
    cin: '',
    fonction: '',
    service: '',
    agence: '',
    direction: 'Direction Provinciale',
    telephone: '',
    observations: '',
  });
  const [creatingBen, setCreatingBen] = useState(false);

  // Transaction list filter & detail modal
  const [txSearch, setTxSearch] = useState('');
  const [selectedTxDetail, setSelectedTxDetail] = useState<Transaction | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Transaction | null>(null);
  const [cancelMotif, setCancelMotif] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Stock add / adjust modals
  const [showAddStockModal, setShowAddStockModal] = useState(false);
  const [newStockDraft, setNewStockDraft] = useState({
    inventoryItemId: '',
    designation: '',
    reference: '',
    unite: operation.uniteMesure || 'Unité',
    quantiteInitiale: 0,
    seuilAlerte: 5,
  });
  const [adjustModal, setAdjustModal] = useState<{
    stock: OperationStock;
    mode: 'entree' | 'correction_plus' | 'correction_minus';
  } | null>(null);
  const [adjustQty, setAdjustQty] = useState(1);
  const [adjustMotif, setAdjustMotif] = useState('');
  const [adjustError, setAdjustError] = useState('');

  // Reusable asset add modal
  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [newAssetDraft, setNewAssetDraft] = useState({
    inventoryItemId: '',
    designation: '',
    reference: '',
    numeroSerie: '',
    etatActuel: 'Bon état',
    observations: '',
  });

  // Duplicate modal
  const [showDupModal, setShowDupModal] = useState(false);
  const [dupTitre, setDupTitre] = useState(`${operation.titre} (${new Date().getFullYear() + 1})`);
  const [dupDate, setDupDate] = useState(new Date().toISOString().slice(0, 10));
  const [dupStockMode, setDupStockMode] = useState<'zero' | 'initial'>('zero');

  // Operation meta edit state
  const [metaDraft, setMetaDraft] = useState({
    titre: operation.titre,
    description: operation.description || '',
    categorie: operation.categorie,
    dateDebut: operation.dateDebut,
    uniteMesure: operation.uniteMesure,
    infosComplementaires: operation.infosComplementaires || '',
    requireUniqueDocRef: operation.requireUniqueDocRef,
    statut: operation.statut,
  });
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);

  const selectedBenef = useMemo(
    () => beneficiaires.find((b) => b.id === selectedBenefId) || null,
    [beneficiaires, selectedBenefId],
  );

  const matchingBenefs = useMemo(() => {
    const q = benefSearch.trim().toLowerCase();
    if (!q) return beneficiaires.slice(0, 12);
    return beneficiaires
      .filter(
        (b) =>
          b.nomComplet.toLowerCase().includes(q) ||
          b.matricule.toLowerCase().includes(q) ||
          b.cin.toLowerCase().includes(q) ||
          b.service.toLowerCase().includes(q),
      )
      .slice(0, 15);
  }, [beneficiaires, benefSearch]);

  const effectiveTemplate = useMemo(
    () =>
      template || {
        id: `tpl_${operation.id}`,
        ownerId: operation.ownerId,
        operationId: operation.id,
        version: operation.formVersion || 1,
        ...buildDefaultFormTemplate(operation.modeGestion, operation.categorie),
      },
    [template, operation],
  );

  const totalStockInitial = stocks.reduce(
    (sum, s) => sum + s.quantiteInitiale + s.quantiteEntree,
    0,
  );
  const totalStockDisponible = stocks.reduce((sum, s) => sum + s.quantiteDisponible, 0);
  const totalStockDistribue = stocks.reduce((sum, s) => sum + s.quantiteDistribuee, 0);
  const loanedAssets = reusableAssets.filter((a) => a.statut === 'prete');
  const availableAssets = reusableAssets.filter((a) => a.statut === 'disponible');

  const operationBenefSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        beneficiaire: Transaction['beneficiaireSnapshot'];
        txCount: number;
        totalRemis: number;
        totalRestitue: number;
        lastDate: string;
      }
    >();
    for (const tx of transactions) {
      if (tx.statut === 'annulee') continue;
      const cur = map.get(tx.beneficiaireId) || {
        beneficiaire: tx.beneficiaireSnapshot,
        txCount: 0,
        totalRemis: 0,
        totalRestitue: 0,
        lastDate: tx.dateTransaction,
      };
      cur.txCount += 1;
      if (tx.typeMouvement === 'restitution') cur.totalRestitue += tx.totalQuantite;
      else cur.totalRemis += tx.totalQuantite;
      if (tx.dateTransaction > cur.lastDate) cur.lastDate = tx.dateTransaction;
      map.set(tx.beneficiaireId, cur);
    }
    return [...map.values()];
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (tx) =>
        tx.numero.toLowerCase().includes(q) ||
        tx.beneficiaireSnapshot.nomComplet.toLowerCase().includes(q) ||
        tx.beneficiaireSnapshot.matricule.toLowerCase().includes(q) ||
        (tx.dechargeNumero || '').toLowerCase().includes(q) ||
        (tx.observations || '').toLowerCase().includes(q),
    );
  }, [transactions, txSearch]);

  // --- Handlers for Transaction Builder ---
  const addTxLine = () => {
    setLines((prev) => [
      ...prev,
      {
        stockId: '',
        reusableAssetId: '',
        designation: '',
        reference: '',
        quantite: 1,
        etat: 'Neuf',
        observation: '',
        customColumns: {},
      },
    ]);
  };

  const removeTxLine = (idx: number) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSelectStockOnLine = (idx: number, stockId: string) => {
    const st = stocks.find((s) => s.id === stockId);
    if (!st) return;
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              stockId: st.id,
              designation: st.designation,
              reference: st.reference || l.reference,
            }
          : l,
      ),
    );
  };

  const handleSelectAssetOnLine = (idx: number, assetId: string) => {
    const ast = reusableAssets.find((a) => a.id === assetId);
    if (!ast) return;
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              reusableAssetId: ast.id,
              designation: ast.designation,
              reference: ast.reference,
              quantite: 1,
              etat: ast.etatActuel || 'Bon état',
            }
          : l,
      ),
    );
  };

  const handleSelectCatalogOnLine = (idx: number, itemId: string) => {
    const it = inventoryItems.find((x) => x.id === itemId);
    if (!it) return;
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? {
              ...l,
              designation: it.designation,
              reference: l.reference || it.reference,
            }
          : l,
      ),
    );
  };

  const handleCreateInlineBenef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBen.nomComplet.trim() || !newBen.matricule.trim()) return;
    setCreatingBen(true);
    try {
      const created = await props.onCreateBeneficiaireInline(newBen);
      setSelectedBenefId(created.id);
      setBenefSearch(created.nomComplet);
      setShowInlineBenef(false);
      setNewBen({
        nomComplet: '',
        matricule: '',
        cin: '',
        fonction: '',
        service: '',
        agence: '',
        direction: 'Direction Provinciale',
        telephone: '',
        observations: '',
      });
    } finally {
      setCreatingBen(false);
    }
  };

  const handleSubmitTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxError('');
    setTxSuccessMsg('');

    if (!selectedBenef) {
      setTxError('Veuillez sélectionner un bénéficiaire (ou en créer un nouveau).');
      return;
    }

    // Validate required custom fields
    for (const fld of effectiveTemplate.fields) {
      if (fld.required) {
        const val = customValues[fld.id];
        if (val === undefined || val === null || String(val).trim() === '') {
          setTxError(`Le champ personnalisé « ${fld.label} » est obligatoire.`);
          return;
        }
      }
    }

    const cleanedLines = lines.filter((l) => l.designation.trim() !== '');
    if (cleanedLines.length === 0) {
      setTxError('Veuillez renseigner au moins une ligne d’article ou de document.');
      return;
    }

    if (operation.modeGestion === 'stock') {
      for (const l of cleanedLines) {
        if (!l.stockId) {
          setTxError(`Sélectionnez un article de stock pour « ${l.designation} ».`);
          return;
        }
        if (l.quantite <= 0) {
          setTxError(`La quantité pour « ${l.designation} » doit être supérieure à 0.`);
          return;
        }
      }
    }

    setTxSubmitting(true);
    try {
      const { transaction, decharge } = await props.onExecuteTransaction({
        operation,
        template: effectiveTemplate,
        settings,
        typeMouvement,
        beneficiaire: selectedBenef,
        customFieldValues: customValues,
        lines: cleanedLines,
        observations: txObservations.trim(),
        recuperateurNom: recuperateurNom.trim(),
        dateEcheance,
      });

      setTxSuccessMsg(
        `Transaction ${transaction.numero} validée et décharge ${decharge.numero} générée.`,
      );
      setLines([
        {
          stockId: '',
          reusableAssetId: '',
          designation: '',
          reference: '',
          quantite: 1,
          etat: 'Neuf',
          observation: '',
          customColumns: {},
        },
      ]);
      setCustomValues({});
      setTxObservations('');
      props.onPreviewDecharge(decharge);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'Erreur lors de la validation.');
    } finally {
      setTxSubmitting(false);
    }
  };

  const startReturnFromAsset = (asset: ReusableAsset) => {
    setTypeMouvement('restitution');
    if (asset.currentBeneficiaireId) {
      setSelectedBenefId(asset.currentBeneficiaireId);
      setBenefSearch(asset.currentBeneficiaireNom || '');
    }
    setLines([
      {
        reusableAssetId: asset.id,
        designation: asset.designation,
        reference: asset.reference,
        quantite: 1,
        etat: asset.etatActuel || 'Bon état',
        observation: '',
        customColumns: {},
      },
    ]);
    setActiveTab('new_transaction');
  };

  return (
    <div className="space-y-6">
      {/* Top Operation Header */}
      <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={props.onBack}
              className="p-2 text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50 shrink-0 mt-0.5"
              title="Retour aux opérations"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-semibold text-slate-900">{operation.titre}</h1>
                <OperationStatusLabel statut={operation.statut} />
              </div>
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-1">
                <span className="font-mono text-slate-700">{operation.code}</span>
                <span aria-hidden="true">·</span>
                <span>{operation.categorie}</span>
                <span aria-hidden="true">·</span>
                <span>{modeGestionShort(operation.modeGestion)}</span>
                <span aria-hidden="true">·</span>
                <span>Début : {formatDateFr(operation.dateDebut)}</span>
                <span aria-hidden="true">·</span>
                <span>Formulaire v{operation.formVersion}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {operation.statut === 'active' && (
              <button
                type="button"
                onClick={() => setActiveTab('new_transaction')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                Nouvelle transaction
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowDupModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              Dupliquer
            </button>
          </div>
        </div>

        {/* 8 Operation Tabs */}
        <div className="border-t border-slate-200 pt-3 flex items-center gap-1 overflow-x-auto">
          {OP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: VUE D'ENSEMBLE */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {operation.description && (
            <div className="bg-white border border-slate-200 rounded-md p-4 text-sm text-slate-700">
              {operation.description}
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-md p-4">
              <div className="text-xs text-slate-500">Transactions validées</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
                {transactions.filter((t) => t.statut === 'validee').length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-4">
              <div className="text-xs text-slate-500">
                {operation.modeGestion === 'stock'
                  ? 'Quantité disponible'
                  : operation.modeGestion === 'pret_restitution'
                    ? 'Équipements disponibles'
                    : 'Total remis'}
              </div>
              <div className="mt-1 text-2xl font-semibold text-[#16A34A] tabular-nums">
                {operation.modeGestion === 'stock'
                  ? totalStockDisponible
                  : operation.modeGestion === 'pret_restitution'
                    ? availableAssets.length
                    : operation.totalQuantiteDistribuee}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-4">
              <div className="text-xs text-slate-500">
                {operation.modeGestion === 'pret_restitution'
                  ? 'Actuellement prêtés'
                  : 'Quantités distribuées'}
              </div>
              <div className="mt-1 text-2xl font-semibold text-[#D97706] tabular-nums">
                {operation.modeGestion === 'pret_restitution'
                  ? loanedAssets.length
                  : operation.modeGestion === 'stock'
                    ? totalStockDistribue
                    : operation.totalQuantiteDistribuee}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-md p-4">
              <div className="text-xs text-slate-500">Bénéficiaires · Décharges</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
                {operationBenefSummary.length}{' '}
                <span className="text-sm font-normal text-slate-500">
                  · {decharges.length} PDF
                </span>
              </div>
            </div>
          </div>

          {operation.modeGestion === 'stock' && stocks.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Situation globale des stocks par article
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('stocks_assets')}
                  className="text-xs font-medium text-[#1E3A5F] hover:underline"
                >
                  Gérer les stocks
                </button>
              </div>
              <div className="space-y-3">
                {stocks.map((st) => {
                  const totalSupply = Math.max(
                    1,
                    st.quantiteInitiale + st.quantiteEntree + st.quantiteRetournee,
                  );
                  const pctDisp = Math.min(100, Math.round((st.quantiteDisponible / totalSupply) * 100));
                  return (
                    <div key={st.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800">
                          {st.designation}{' '}
                          {st.reference && (
                            <span className="text-slate-400 font-mono">({st.reference})</span>
                          )}
                        </span>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {st.quantiteDisponible} disponible(s) / {st.quantiteDistribuee}{' '}
                          distribué(s) · Initial {st.quantiteInitiale + st.quantiteEntree}{' '}
                          {st.unite}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded overflow-hidden">
                        <div
                          className={`h-full ${
                            st.quantiteDisponible <= (st.seuilAlerte || 5)
                              ? 'bg-[#D97706]'
                              : 'bg-[#1E3A5F]'
                          }`}
                          style={{ width: `${pctDisp}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {operation.modeGestion === 'pret_restitution' && (
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Biens actuellement non restitués ({loanedAssets.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('stocks_assets')}
                  className="text-xs font-medium text-[#1E3A5F] hover:underline"
                >
                  Registre complet des équipements
                </button>
              </div>
              {loanedAssets.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Tous les équipements réutilisables sont actuellement disponibles.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {loanedAssets.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {a.designation} ({a.reference})
                        </div>
                        <div className="text-xs text-slate-500">
                          Détenu par {a.currentBeneficiaireNom} depuis le{' '}
                          {formatDateTimeFr(a.dateRemise)} ({computeDurationDays(a.dateRemise)})
                        </div>
                      </div>
                      {operation.statut === 'active' && (
                        <button
                          type="button"
                          onClick={() => startReturnFromAsset(a)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restituer
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Recent transactions in overview */}
          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Dernières transactions de l’opération
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('transactions')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                Voir toutes ({transactions.length})
              </button>
            </div>
            {transactions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aucune transaction enregistrée dans cette opération.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2 px-4">N°</th>
                      <th className="py-2 px-4">Date</th>
                      <th className="py-2 px-4">Bénéficiaire</th>
                      <th className="py-2 px-4">Type</th>
                      <th className="py-2 px-4 text-right">Qté</th>
                      <th className="py-2 px-4 text-right">Décharge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {transactions.slice(0, 5).map((tx) => {
                      const dch = decharges.find((d) => d.id === tx.dechargeId);
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 font-mono text-slate-800">{tx.numero}</td>
                          <td className="py-2.5 px-4 text-slate-500 tabular-nums">
                            {formatDateTimeFr(tx.dateTransaction)}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            {tx.beneficiaireSnapshot.nomComplet}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">
                            {mouvementLabel(tx.typeMouvement)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            {tx.totalQuantite}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {dch && (
                              <button
                                type="button"
                                onClick={() => props.onPreviewDecharge(dch)}
                                className="font-mono text-[#1E3A5F] hover:underline"
                              >
                                {dch.numero}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: NOUVELLE TRANSACTION */}
      {activeTab === 'new_transaction' && (
        <form onSubmit={handleSubmitTransaction} className="space-y-6">
          {operation.statut !== 'active' && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-md text-xs text-[#D97706]">
              Cette opération est au statut « {operation.statut} ». Passez-la au statut « Active »
              dans les paramètres pour enregistrer de nouvelles transactions.
            </div>
          )}

          {txError && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-sm text-[#DC2626]">
              {txError}
            </div>
          )}
          {txSuccessMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-sm text-[#16A34A]">
              {txSuccessMsg}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Movement & Beneficiary */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">
                1. Mouvement & Bénéficiaire
              </h2>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Type de mouvement
                </label>
                <select
                  value={typeMouvement}
                  onChange={(e) => {
                    const nextType = e.target.value as TypeMouvementTransaction;
                    setTypeMouvement(nextType);
                    setLines([
                      {
                        stockId: '',
                        reusableAssetId: '',
                        designation: '',
                        reference: '',
                        quantite: 1,
                        etat: 'Bon état',
                        observation: '',
                        customColumns: {},
                      },
                    ]);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="remise">Remise / Distribution</option>
                  {operation.modeGestion !== 'remise_simple' && (
                    <option value="restitution">Restitution / Retour</option>
                  )}
                  <option value="echange">Échange</option>
                </select>
              </div>

              {operation.modeGestion === 'pret_restitution' && typeMouvement === 'remise' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Échéance de restitution prévue (facultatif)
                  </label>
                  <input
                    type="date"
                    value={dateEcheance}
                    onChange={(e) => setDateEcheance(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              )}

              {typeMouvement === 'restitution' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Personne ayant récupéré l’équipement
                  </label>
                  <input
                    type="text"
                    value={recuperateurNom}
                    onChange={(e) => setRecuperateurNom(e.target.value)}
                    placeholder="Nom du réceptionnaire…"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">
                    Bénéficiaire *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowInlineBenef(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Nouveau bénéficiaire
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={benefSearch}
                    onChange={(e) => setBenefSearch(e.target.value)}
                    placeholder="Rechercher par nom, matricule ou CIN…"
                    className="w-full pl-8 pr-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>

                <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-md divide-y divide-slate-100">
                  {matchingBenefs.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 text-center">
                      Aucun bénéficiaire trouvé. Cliquez sur « Nouveau bénéficiaire ».
                    </div>
                  ) : (
                    matchingBenefs.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBenefId(b.id)}
                        className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                          selectedBenefId === b.id
                            ? 'bg-[#1E3A5F] text-white'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="font-medium">{b.nomComplet}</div>
                        <div
                          className={`text-[11px] ${
                            selectedBenefId === b.id ? 'text-slate-200' : 'text-slate-500'
                          }`}
                        >
                          Mat. {b.matricule} · {b.fonction || b.service}
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {selectedBenef && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs space-y-1">
                    <div className="font-semibold text-slate-900">
                      {selectedBenef.nomComplet}
                    </div>
                    <div className="text-slate-600">
                      Matricule : <span className="font-mono">{selectedBenef.matricule}</span> ·
                      CIN : <span className="font-mono">{selectedBenef.cin || '—'}</span>
                    </div>
                    <div className="text-slate-600">
                      {selectedBenef.fonction || '—'} · {selectedBenef.service || '—'}{' '}
                      {selectedBenef.agence ? `(${selectedBenef.agence})` : ''}
                    </div>
                    <div className="text-slate-500">
                      {selectedBenef.direction}{' '}
                      {selectedBenef.telephone ? `· Tél : ${selectedBenef.telephone}` : ''}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Custom fields + Observations */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  2. Formulaire personnalisé de l’opération (v{effectiveTemplate.version})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="text-xs text-[#1E3A5F] hover:underline"
                >
                  Modifier les champs
                </button>
              </div>

              {effectiveTemplate.fields.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Aucun champ complémentaire défini pour cette opération.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {effectiveTemplate.fields.map((fld) => {
                    const val = customValues[fld.id] ?? '';
                    return (
                      <div
                        key={fld.id}
                        className={fld.type === 'texte_long' || fld.type === 'observation' ? 'md:col-span-2' : ''}
                      >
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {fld.label} {fld.required && <span className="text-[#DC2626]">*</span>}
                        </label>
                        {fld.type === 'texte_long' || fld.type === 'observation' ? (
                          <textarea
                            rows={2}
                            required={fld.required}
                            value={String(val)}
                            placeholder={fld.placeholder}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                          />
                        ) : fld.type === 'liste_deroulante' ? (
                          <select
                            required={fld.required}
                            value={String(val)}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            <option value="">Sélectionner…</option>
                            {(fld.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : fld.type === 'case_a_cocher' ? (
                          <label className="inline-flex items-center gap-2 text-sm text-slate-700 pt-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) =>
                                setCustomValues((prev) => ({
                                  ...prev,
                                  [fld.id]: e.target.checked,
                                }))
                              }
                            />
                            Oui / Confirmé
                          </label>
                        ) : fld.type === 'oui_non' ? (
                          <select
                            required={fld.required}
                            value={String(val)}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            <option value="">Sélectionner…</option>
                            <option value="Oui">Oui</option>
                            <option value="Non">Non</option>
                          </select>
                        ) : fld.type === 'selection_beneficiaire' ? (
                          <select
                            required={fld.required}
                            value={String(val)}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                          >
                            <option value="">Sélectionner un agent…</option>
                            {beneficiaires.map((b) => (
                              <option key={b.id} value={`${b.nomComplet} (${b.matricule})`}>
                                {b.nomComplet} ({b.matricule})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={
                              fld.type === 'nombre' || fld.type === 'quantite'
                                ? 'number'
                                : fld.type === 'date'
                                  ? 'date'
                                  : 'text'
                            }
                            required={fld.required}
                            value={String(val)}
                            placeholder={
                              fld.placeholder ||
                              (fld.type === 'piece_jointe'
                                ? 'Nom ou référence du fichier joint…'
                                : '')
                            }
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Observations générales de la transaction
                </label>
                <textarea
                  rows={2}
                  value={txObservations}
                  onChange={(e) => setTxObservations(e.target.value)}
                  placeholder="Remarques figurant sur la transaction et la décharge…"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Dynamic Multi-Line Table */}
          <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  3. Articles et éléments concernés
                </h2>
                <p className="text-xs text-slate-500">
                  Ajoutez autant de lignes que nécessaire. Les stocks ou disponibilités sont
                  vérifiés lors de la validation.
                </p>
              </div>
              <button
                type="button"
                onClick={addTxLine}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                + Ajouter une ligne
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-3 w-10">#</th>
                    {effectiveTemplate.tableColumns.map((col) => (
                      <th key={col.id} className="py-2.5 px-3 whitespace-nowrap">
                        {col.label}
                        {col.required && <span className="text-[#DC2626] ml-0.5">*</span>}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {lines.map((line, idx) => (
                    <tr key={idx} className="align-top">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-500 pt-4">
                        {idx + 1}
                      </td>
                      {effectiveTemplate.tableColumns.map((col) => {
                        if (col.id === 'col_designation') {
                          if (operation.modeGestion === 'stock') {
                            return (
                              <td key={col.id} className="py-2 px-3 min-w-[220px]">
                                <select
                                  required
                                  value={line.stockId || ''}
                                  onChange={(e) => handleSelectStockOnLine(idx, e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                                >
                                  <option value="">Choisir un article en stock…</option>
                                  {stocks.map((st) => (
                                    <option key={st.id} value={st.id}>
                                      {st.designation} (Disp. : {st.quantiteDisponible} {st.unite})
                                    </option>
                                  ))}
                                </select>
                              </td>
                            );
                          }
                          if (operation.modeGestion === 'pret_restitution') {
                            const pool =
                              typeMouvement === 'restitution'
                                ? reusableAssets.filter((a) => a.statut === 'prete')
                                : availableAssets;
                            return (
                              <td key={col.id} className="py-2 px-3 min-w-[230px]">
                                <select
                                  required
                                  value={line.reusableAssetId || ''}
                                  onChange={(e) => handleSelectAssetOnLine(idx, e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                                >
                                  <option value="">
                                    {typeMouvement === 'restitution'
                                      ? 'Choisir équipement à restituer…'
                                      : 'Choisir équipement disponible…'}
                                  </option>
                                  {pool.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.designation} ({a.reference})
                                      {a.statut === 'prete' && a.currentBeneficiaireNom
                                        ? ` — ${a.currentBeneficiaireNom}`
                                        : ''}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            );
                          }
                          // remise_simple: free text + optional catalog helper
                          return (
                            <td key={col.id} className="py-2 px-3 min-w-[220px] space-y-1">
                              <input
                                type="text"
                                required
                                value={line.designation}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((l, i) =>
                                      i === idx ? { ...l, designation: e.target.value } : l,
                                    ),
                                  )
                                }
                                placeholder="Désignation de l’élément…"
                                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded"
                              />
                              {inventoryItems.length > 0 && (
                                <select
                                  value=""
                                  onChange={(e) => handleSelectCatalogOnLine(idx, e.target.value)}
                                  className="w-full px-2 py-1 text-[11px] text-slate-600 border border-slate-200 rounded bg-slate-50"
                                >
                                  <option value="">Ou choisir depuis le catalogue…</option>
                                  {inventoryItems.map((it) => (
                                    <option key={it.id} value={it.id}>
                                      {it.designation} ({it.reference || 'sans réf'})
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>
                          );
                        }

                        if (col.id === 'col_reference') {
                          return (
                            <td key={col.id} className="py-2 px-3 min-w-[140px]">
                              <input
                                type="text"
                                required={col.required || operation.requireUniqueDocRef}
                                value={line.reference}
                                readOnly={operation.modeGestion === 'pret_restitution'}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((l, i) =>
                                      i === idx ? { ...l, reference: e.target.value } : l,
                                    ),
                                  )
                                }
                                placeholder="Réf. / N° doc"
                                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded read-only:bg-slate-50 font-mono"
                              />
                            </td>
                          );
                        }

                        if (col.id === 'col_quantite') {
                          return (
                            <td key={col.id} className="py-2 px-3 w-28">
                              <input
                                type="number"
                                min={1}
                                required
                                disabled={operation.modeGestion === 'pret_restitution'}
                                value={line.quantite}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((l, i) =>
                                      i === idx
                                        ? { ...l, quantite: Math.max(1, Number(e.target.value)) }
                                        : l,
                                    ),
                                  )
                                }
                                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded font-mono disabled:bg-slate-50"
                              />
                            </td>
                          );
                        }

                        if (col.id === 'col_etat') {
                          return (
                            <td key={col.id} className="py-2 px-3 min-w-[130px]">
                              {col.type === 'liste' && (col.options || []).length > 0 ? (
                                <select
                                  value={line.etat}
                                  onChange={(e) =>
                                    setLines((prev) =>
                                      prev.map((l, i) =>
                                        i === idx ? { ...l, etat: e.target.value } : l,
                                      ),
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                                >
                                  {(col.options || []).map((o) => (
                                    <option key={o} value={o}>
                                      {o}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  value={line.etat}
                                  onChange={(e) =>
                                    setLines((prev) =>
                                      prev.map((l, i) =>
                                        i === idx ? { ...l, etat: e.target.value } : l,
                                      ),
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded"
                                />
                              )}
                            </td>
                          );
                        }

                        if (col.id === 'col_observation') {
                          return (
                            <td key={col.id} className="py-2 px-3 min-w-[160px]">
                              <input
                                type="text"
                                value={line.observation}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((l, i) =>
                                      i === idx ? { ...l, observation: e.target.value } : l,
                                    ),
                                  )
                                }
                                placeholder="Observation…"
                                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded"
                              />
                            </td>
                          );
                        }

                        // Custom table column
                        const customVal = line.customColumns?.[col.id] ?? '';
                        return (
                          <td key={col.id} className="py-2 px-3 min-w-[140px]">
                            {col.type === 'liste' ? (
                              <select
                                required={col.required}
                                value={String(customVal)}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((l, i) =>
                                      i === idx
                                        ? {
                                            ...l,
                                            customColumns: {
                                              ...l.customColumns,
                                              [col.id]: e.target.value,
                                            },
                                          }
                                        : l,
                                    ),
                                  )
                                }
                                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                              >
                                <option value="">Choisir…</option>
                                {(col.options || []).map((o) => (
                                  <option key={o} value={o}>
                                    {o}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={
                                  col.type === 'nombre'
                                    ? 'number'
                                    : col.type === 'date'
                                      ? 'date'
                                      : 'text'
                                }
                                required={col.required}
                                value={String(customVal)}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((l, i) =>
                                      i === idx
                                        ? {
                                            ...l,
                                            customColumns: {
                                              ...l.customColumns,
                                              [col.id]: e.target.value,
                                            },
                                          }
                                        : l,
                                    ),
                                  )
                                }
                                className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded"
                              />
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2 px-3 text-right pt-3">
                        <button
                          type="button"
                          onClick={() => removeTxLine(idx)}
                          disabled={lines.length <= 1}
                          className="p-1.5 text-slate-400 hover:text-[#DC2626] disabled:opacity-30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={txSubmitting || operation.statut !== 'active'}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
              >
                {txSubmitting
                  ? 'Validation & génération de la décharge…'
                  : 'Valider la transaction et générer la décharge PDF'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: LISTE DES TRANSACTIONS */}
      {activeTab === 'transactions' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Rechercher par N°, bénéficiaire, matricule, décharge…"
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('new_transaction')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle transaction
            </button>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucune transaction enregistrée dans cette opération.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">N° Transaction</th>
                    <th className="py-2.5 px-4">Date & Heure</th>
                    <th className="py-2.5 px-4">Bénéficiaire</th>
                    <th className="py-2.5 px-4">Mouvement</th>
                    <th className="py-2.5 px-4 text-right">Lignes</th>
                    <th className="py-2.5 px-4 text-right">Qté totale</th>
                    <th className="py-2.5 px-4">Statut</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTransactions.map((tx) => {
                    const dch = decharges.find((d) => d.id === tx.dechargeId);
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                          {tx.numero}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {formatDateTimeFr(tx.dateTransaction)}
                        </td>
                        <td className="py-2.5 px-4 text-xs">
                          <div className="font-medium text-slate-900">
                            {tx.beneficiaireSnapshot.nomComplet}
                          </div>
                          <div className="text-slate-500">
                            Mat. {tx.beneficiaireSnapshot.matricule}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {mouvementLabel(tx.typeMouvement)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {tx.itemCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {tx.totalQuantite}
                        </td>
                        <td className="py-2.5 px-4">
                          <TransactionStatusLabel statut={tx.statut} />
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedTxDetail(tx)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Détails
                            </button>
                            {dch && (
                              <button
                                type="button"
                                onClick={() => props.onPreviewDecharge(dch)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-50"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                PDF
                              </button>
                            )}
                            {tx.statut === 'validee' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelTarget(tx);
                                  setCancelMotif('');
                                }}
                                title="Annuler avec motif"
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#DC2626] bg-white border border-slate-300 rounded hover:bg-red-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Annuler
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: STOCKS ET QUANTITÉS (ou BIENS RÉUTILISABLES / RÉFÉRENCES) */}
      {activeTab === 'stocks_assets' && (
        <div className="space-y-6">
          {operation.modeGestion === 'stock' && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    État des stocks de l’opération
                  </h2>
                  <p className="text-xs text-slate-500">
                    Formule : Disponible = Initial + Entrées − Sorties + Retours (jamais négatif).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddStockModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Ajouter un article
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Désignation</th>
                      <th className="py-2.5 px-4">Référence</th>
                      <th className="py-2.5 px-4 text-right">Initial</th>
                      <th className="py-2.5 px-4 text-right">Entrées</th>
                      <th className="py-2.5 px-4 text-right">Distribué</th>
                      <th className="py-2.5 px-4 text-right">Retourné</th>
                      <th className="py-2.5 px-4 text-right">Disponible</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {stocks.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-medium text-slate-900">{st.designation}</td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">
                          {st.reference || '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {st.quantiteInitiale}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#16A34A] tabular-nums">
                          +{st.quantiteEntree}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {st.quantiteDistribuee}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {st.quantiteRetournee}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-[#1E3A5F] tabular-nums">
                          {st.quantiteDisponible} {st.unite}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustModal({ stock: st, mode: 'entree' });
                                setAdjustQty(10);
                                setAdjustMotif('Réapprovisionnement / nouveau lot');
                                setAdjustError('');
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-[#16A34A] bg-white border border-slate-300 rounded hover:bg-emerald-50 whitespace-nowrap"
                            >
                              + Entrée lot
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAdjustModal({ stock: st, mode: 'correction_minus' });
                                setAdjustQty(1);
                                setAdjustMotif('');
                                setAdjustError('');
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                            >
                              Corriger
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {operation.modeGestion === 'pret_restitution' && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Registre des équipements réutilisables ({reusableAssets.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Un équipement prêté ne peut pas être remis simultanément à deux bénéficiaires.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddAssetModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter un équipement
                </button>
              </div>
              {reusableAssets.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Aucun équipement réutilisable enregistré pour cette opération.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Désignation</th>
                        <th className="py-2.5 px-4">Référence / Série</th>
                        <th className="py-2.5 px-4">État</th>
                        <th className="py-2.5 px-4">Statut</th>
                        <th className="py-2.5 px-4">Détenteur actuel</th>
                        <th className="py-2.5 px-4">Durée</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {reusableAssets.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-medium text-slate-900">{a.designation}</td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600">
                            {a.reference}
                            {a.numeroSerie ? ` · S/N ${a.numeroSerie}` : ''}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{a.etatActuel}</td>
                          <td className="py-3 px-4">
                            <AssetStatusLabel statut={a.statut} />
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-800">
                            {a.statut === 'prete' ? a.currentBeneficiaireNom : '—'}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                            {a.statut === 'prete' ? computeDurationDays(a.dateRemise) : '—'}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {a.statut === 'prete' && operation.statut === 'active' && (
                              <button
                                type="button"
                                onClick={() => startReturnFromAsset(a)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-50"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Restituer
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {operation.modeGestion === 'remise_simple' && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Suivi des remises simples & références de documents
                </h2>
                <p className="text-xs text-slate-500">
                  {operation.requireUniqueDocRef
                    ? 'Le contrôle anti-doublon des références de documents est actif sur cette opération.'
                    : 'Mode remise simple sans décompte de stock.'}
                </p>
              </div>
              {usedDocRefs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Aucune référence documentaire verrouillée pour le moment.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Référence document</th>
                        <th className="py-2.5 px-4">Bénéficiaire</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {usedDocRefs.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-4 font-mono text-slate-900">{r.reference}</td>
                          <td className="py-2.5 px-4 text-slate-600">{r.beneficiaireNom || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: BÉNÉFICIAIRES CONCERNÉS */}
      {activeTab === 'beneficiaires' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Bénéficiaires ayant participé à cette opération ({operationBenefSummary.length})
            </h2>
          </div>
          {operationBenefSummary.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucun bénéficiaire n’a encore reçu d’élément dans cette opération.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Nom & Prénom</th>
                    <th className="py-2.5 px-4">Matricule</th>
                    <th className="py-2.5 px-4">Service / Direction</th>
                    <th className="py-2.5 px-4 text-right">Transactions</th>
                    <th className="py-2.5 px-4 text-right">Total remis</th>
                    <th className="py-2.5 px-4 text-right">Total restitué</th>
                    <th className="py-2.5 px-4 text-right">Fiche globale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {operationBenefSummary.map((row) => (
                    <tr key={row.beneficiaire.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {row.beneficiaire.nomComplet}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">
                        {row.beneficiaire.matricule}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {row.beneficiaire.service || '—'} · {row.beneficiaire.direction || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {row.txCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {row.totalRemis}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {row.totalRestitue}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => props.onSelectBeneficiaireProfile(row.beneficiaire.id)}
                          className="text-xs font-medium text-[#1E3A5F] hover:underline"
                        >
                          Consulter fiche
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: DÉCHARGES */}
      {activeTab === 'decharges' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Décharges PDF de l’opération ({decharges.length})
            </h2>
          </div>
          {decharges.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucune décharge générée pour cette opération.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">N° Décharge</th>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Bénéficiaire</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {decharges.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900">{d.numero}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {mouvementLabel(d.typeDecharge)}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">
                        {formatDateTimeFr(d.dateEdition)}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-slate-800">
                        {d.beneficiaireNom}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => props.onPreviewDecharge(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Aperçu / Imprimer
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadDechargePdf(d, settings)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: HISTORIQUE DES MOUVEMENTS */}
      {activeTab === 'movements' && (
        <div className="space-y-6">
          {movements.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Mouvements de stock ({movements.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2 px-4">Date</th>
                      <th className="py-2 px-4">Article</th>
                      <th className="py-2 px-4">Mouvement</th>
                      <th className="py-2 px-4 text-right">Qté</th>
                      <th className="py-2 px-4 text-right">Avant → Après</th>
                      <th className="py-2 px-4">Motif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {movements.map((mv) => (
                      <tr key={mv.id}>
                        <td className="py-2.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateTimeFr(mv.dateMouvement)}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {mv.designation}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 capitalize">
                          {mv.typeMouvement}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {mv.quantite}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {mv.stockAvant} → {mv.stockApres}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{mv.motif}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Journal d’audit et de traçabilité ({auditLogs.length})
              </h2>
            </div>
            {auditLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Aucune écriture d’audit pour le moment.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3 flex items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-slate-900">{log.action}</div>
                      <div className="text-slate-600 mt-0.5">{log.motif}</div>
                      {log.details && (
                        <div className="text-slate-400 mt-0.5">{log.details}</div>
                      )}
                    </div>
                    <div className="text-slate-400 font-mono shrink-0">{log.actorEmail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: PARAMÈTRES DE L'OPÉRATION & PERSONNALISATION FORMULAIRE */}
      {activeTab === 'settings' && (
        <div className="space-y-8">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingMeta(true);
              try {
                await props.onUpdateOperationMeta(metaDraft);
              } finally {
                setSavingMeta(false);
              }
            }}
            className="bg-white border border-slate-200 rounded-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Paramètres généraux et statut de l’opération
              </h2>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60"
              >
                {savingMeta ? 'Enregistrement…' : 'Enregistrer les paramètres'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Titre</label>
                <input
                  type="text"
                  required
                  value={metaDraft.titre}
                  onChange={(e) => setMetaDraft((d) => ({ ...d, titre: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catégorie</label>
                <select
                  value={metaDraft.categorie}
                  onChange={(e) => setMetaDraft((d) => ({ ...d, categorie: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {OPERATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Statut</label>
                <select
                  value={metaDraft.statut}
                  onChange={(e) =>
                    setMetaDraft((d) => ({ ...d, statut: e.target.value as StatutOperation }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="brouillon">Brouillon</option>
                  <option value="active">Active</option>
                  <option value="suspendue">Suspendue</option>
                  <option value="cloturee">Clôturée</option>
                  <option value="archivee">Archivée</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={metaDraft.description}
                  onChange={(e) =>
                    setMetaDraft((d) => ({ ...d, description: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="md:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={metaDraft.requireUniqueDocRef}
                    onChange={(e) =>
                      setMetaDraft((d) => ({ ...d, requireUniqueDocRef: e.target.checked }))
                    }
                  />
                  Empêcher la remise en double d’un même document identifié par une référence unique
                </label>
              </div>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-md p-5">
            <FormCustomizerPanel
              version={effectiveTemplate.version}
              fields={effectiveTemplate.fields}
              tableColumns={effectiveTemplate.tableColumns}
              dechargeConfig={effectiveTemplate.dechargeConfig}
              saving={savingTemplate}
              onSave={async (f, c, d) => {
                setSavingTemplate(true);
                try {
                  await props.onUpdateFormTemplate(f, c, d);
                } finally {
                  setSavingTemplate(false);
                }
              }}
            />
          </div>
        </div>
      )}

      {/* MODAL: INLINE NEW BENEFICIAIRE */}
      {showInlineBenef && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateInlineBenef}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Nouveau bénéficiaire (base centralisée)
              </h3>
              <button
                type="button"
                onClick={() => setShowInlineBenef(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nom et prénom *
                </label>
                <input
                  type="text"
                  required
                  value={newBen.nomComplet}
                  onChange={(e) => setNewBen((b) => ({ ...b, nomComplet: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Matricule *
                </label>
                <input
                  type="text"
                  required
                  value={newBen.matricule}
                  onChange={(e) => setNewBen((b) => ({ ...b, matricule: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">CIN</label>
                <input
                  type="text"
                  value={newBen.cin}
                  onChange={(e) => setNewBen((b) => ({ ...b, cin: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Fonction</label>
                <input
                  type="text"
                  value={newBen.fonction}
                  onChange={(e) => setNewBen((b) => ({ ...b, fonction: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Service</label>
                <input
                  type="text"
                  value={newBen.service}
                  onChange={(e) => setNewBen((b) => ({ ...b, service: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Agence</label>
                <input
                  type="text"
                  value={newBen.agence}
                  onChange={(e) => setNewBen((b) => ({ ...b, agence: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Téléphone</label>
                <input
                  type="text"
                  value={newBen.telephone}
                  onChange={(e) => setNewBen((b) => ({ ...b, telephone: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInlineBenef(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={creatingBen}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md"
              >
                {creatingBen ? 'Enregistrement…' : 'Enregistrer et sélectionner'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: TRANSACTION DETAIL (FROZEN SNAPSHOT) */}
      {selectedTxDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Transaction {selectedTxDetail.numero} (Instantané v
                  {selectedTxDetail.formTemplateSnapshot.version})
                </h3>
                <p className="text-xs text-slate-500">
                  {formatDateTimeFr(selectedTxDetail.dateTransaction)} ·{' '}
                  {mouvementLabel(selectedTxDetail.typeMouvement)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxDetail(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-1">
                <div className="font-semibold text-slate-900">
                  {selectedTxDetail.beneficiaireSnapshot.nomComplet}
                </div>
                <div className="text-slate-600">
                  Matricule : {selectedTxDetail.beneficiaireSnapshot.matricule} · CIN :{' '}
                  {selectedTxDetail.beneficiaireSnapshot.cin || '—'} ·{' '}
                  {selectedTxDetail.beneficiaireSnapshot.fonction || '—'}
                </div>
              </div>

              {selectedTxDetail.formTemplateSnapshot.fields.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-800">
                    Champs enregistrés lors de la validation :
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedTxDetail.formTemplateSnapshot.fields.map((f) => (
                      <div key={f.id} className="p-2 border border-slate-200 rounded">
                        <div className="text-slate-500">{f.label}</div>
                        <div className="font-medium text-slate-900 mt-0.5">
                          {String(selectedTxDetail.customFieldValues[f.id] ?? '—')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-800">Éléments de la transaction :</div>
                <table className="w-full text-left border border-slate-200">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3">Désignation</th>
                      <th className="py-2 px-3">Référence</th>
                      <th className="py-2 px-3 text-right">Qté</th>
                      <th className="py-2 px-3">État</th>
                      <th className="py-2 px-3">Observation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactionItems
                      .filter((it) => it.transactionId === selectedTxDetail.id)
                      .map((it) => (
                        <tr key={it.id}>
                          <td className="py-2 px-3 font-medium text-slate-900">
                            {it.designation}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-600">
                            {it.reference || '—'}
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{it.quantite}</td>
                          <td className="py-2 px-3">{it.etat || '—'}</td>
                          <td className="py-2 px-3 text-slate-600">{it.observation || '—'}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {selectedTxDetail.statut === 'annulee' && (
                <div className="p-3 bg-red-50 border border-red-200 rounded text-[#DC2626]">
                  <strong>Annulée :</strong> {selectedTxDetail.motifAnnulation}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CANCEL TRANSACTION */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cancelMotif.trim()) return;
              setCancelling(true);
              try {
                await props.onCancelTransaction(cancelTarget, cancelMotif.trim());
                setCancelTarget(null);
              } finally {
                setCancelling(false);
              }
            }}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Annuler la transaction {cancelTarget.numero}
            </h3>
            <p className="text-xs text-slate-600">
              Une transaction validée n’est jamais effacée silencieusement. L’annulation rétablira
              les stocks ou disponibilités et sera inscrite dans le journal d’audit.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Motif d’annulation obligatoire *
              </label>
              <textarea
                rows={2}
                required
                value={cancelMotif}
                onChange={(e) => setCancelMotif(e.target.value)}
                placeholder="Ex. Erreur de saisie sur le bénéficiaire…"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="px-4 py-2 text-xs font-medium text-white bg-[#DC2626] rounded-md"
              >
                {cancelling ? 'Annulation…' : 'Confirmer l’annulation'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD STOCK ITEM */}
      {showAddStockModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await props.onAddStockItem(newStockDraft);
              setShowAddStockModal(false);
              setNewStockDraft({
                inventoryItemId: '',
                designation: '',
                reference: '',
                unite: operation.uniteMesure || 'Unité',
                quantiteInitiale: 0,
                seuilAlerte: 5,
              });
            }}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Ajouter un article au stock de l’opération
            </h3>
            {inventoryItems.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Depuis le catalogue (facultatif)
                </label>
                <select
                  value={newStockDraft.inventoryItemId}
                  onChange={(e) => {
                    const it = inventoryItems.find((x) => x.id === e.target.value);
                    if (it) {
                      setNewStockDraft((d) => ({
                        ...d,
                        inventoryItemId: it.id,
                        designation: it.designation,
                        reference: it.reference,
                        unite: it.uniteMesure,
                      }));
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="">Saisie libre…</option>
                  {inventoryItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.designation} ({it.reference || 'sans réf'})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Désignation *
              </label>
              <input
                type="text"
                required
                value={newStockDraft.designation}
                onChange={(e) =>
                  setNewStockDraft((d) => ({ ...d, designation: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Référence</label>
                <input
                  type="text"
                  value={newStockDraft.reference}
                  onChange={(e) =>
                    setNewStockDraft((d) => ({ ...d, reference: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantité initiale *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newStockDraft.quantiteInitiale}
                  onChange={(e) =>
                    setNewStockDraft((d) => ({
                      ...d,
                      quantiteInitiale: Math.max(0, Number(e.target.value)),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddStockModal(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md"
              >
                Ajouter
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADJUST / REPLENISH STOCK */}
      {adjustModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAdjustError('');
              try {
                await props.onAdjustStock(
                  adjustModal.stock,
                  adjustModal.mode,
                  adjustQty,
                  adjustMotif,
                );
                setAdjustModal(null);
              } catch (err) {
                setAdjustError(err instanceof Error ? err.message : 'Erreur.');
              }
            }}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              {adjustModal.mode === 'entree'
                ? 'Entrée complémentaire de stock'
                : 'Correction manuelle du stock'}
            </h3>
            <p className="text-xs text-slate-600">
              Article : <strong>{adjustModal.stock.designation}</strong> (Disponible actuel :{' '}
              {adjustModal.stock.quantiteDisponible} {adjustModal.stock.unite})
            </p>
            {adjustError && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded text-xs text-[#DC2626]">
                {adjustError}
              </div>
            )}
            {adjustModal.mode !== 'entree' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sens de la correction
                </label>
                <select
                  value={adjustModal.mode}
                  onChange={(e) =>
                    setAdjustModal((m) =>
                      m ? { ...m, mode: e.target.value as 'correction_plus' | 'correction_minus' } : null,
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="correction_plus">Ajouter au stock (+)</option>
                  <option value="correction_minus">Déduire du stock (-)</option>
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quantité *</label>
              <input
                type="number"
                min={1}
                required
                value={adjustQty}
                onChange={(e) => setAdjustQty(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Motif obligatoire (conservé dans l’historique) *
              </label>
              <input
                type="text"
                required
                value={adjustMotif}
                onChange={(e) => setAdjustMotif(e.target.value)}
                placeholder="Ex. Réception bon de livraison N°42 / Inventaire physique…"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustModal(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md"
              >
                Valider
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD REUSABLE ASSET */}
      {showAddAssetModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await props.onAddReusableAsset(newAssetDraft);
              setShowAddAssetModal(false);
              setNewAssetDraft({
                inventoryItemId: '',
                designation: '',
                reference: '',
                numeroSerie: '',
                etatActuel: 'Bon état',
                observations: '',
              });
            }}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Ajouter un équipement réutilisable
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Désignation *
              </label>
              <input
                type="text"
                required
                value={newAssetDraft.designation}
                onChange={(e) =>
                  setNewAssetDraft((d) => ({ ...d, designation: e.target.value }))
                }
                placeholder="Ex. Clé véhicule Dacia 1234-A-1"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Référence unique *
                </label>
                <input
                  type="text"
                  required
                  value={newAssetDraft.reference}
                  onChange={(e) =>
                    setNewAssetDraft((d) => ({ ...d, reference: e.target.value }))
                  }
                  placeholder="Ex. CLE-V01"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">N° Série</label>
                <input
                  type="text"
                  value={newAssetDraft.numeroSerie}
                  onChange={(e) =>
                    setNewAssetDraft((d) => ({ ...d, numeroSerie: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">État initial</label>
              <input
                type="text"
                value={newAssetDraft.etatActuel}
                onChange={(e) =>
                  setNewAssetDraft((d) => ({ ...d, etatActuel: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddAssetModal(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: DUPLICATE OPERATION */}
      {showDupModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await props.onDuplicateOperation(dupTitre, dupDate, dupStockMode);
              setShowDupModal(false);
            }}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">Dupliquer l’opération</h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Titre de la nouvelle opération *
              </label>
              <input
                type="text"
                required
                value={dupTitre}
                onChange={(e) => setDupTitre(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date de début
              </label>
              <input
                type="date"
                required
                value={dupDate}
                onChange={(e) => setDupDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            {operation.modeGestion === 'stock' && (
              <div className="space-y-1.5 text-xs text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={dupStockMode === 'zero'}
                    onChange={() => setDupStockMode('zero')}
                  />
                  Nouveaux stocks à zéro (recommandé)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={dupStockMode === 'initial'}
                    onChange={() => setDupStockMode('initial')}
                  />
                  Reprendre les quantités initiales
                </label>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDupModal(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md"
              >
                Dupliquer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
