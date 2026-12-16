import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  Boxes,
  Cloud,
  FileCheck2,
  FolderKanban,
  HardDrive,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AUTHORIZED_MANAGER_EMAIL, auth, googleProvider } from './firebase';
import {
  Decharge,
  MainNavTab,
  Operation,
  StatutOperation,
} from './types/domain';
import {
  WorkspaceData,
  addOperationStockItem,
  addReusableAsset,
  adjustOperationStock,
  cancelTransactionWithReason,
  createBeneficiaire,
  createInventoryItem,
  createOperationWithSetup,
  duplicateOperation,
  executeTransactionAtomic,
  fetchWorkspaceData,
  incrementDechargeReprint,
  updateAppSettings,
  updateBeneficiaire,
  updateFormTemplate,
  updateInventoryItem,
  updateOperationMeta,
} from './services/firestoreService';
import {
  localAddOperationStockItem,
  localAddReusableAsset,
  localAdjustOperationStock,
  localCancelTransactionWithReason,
  localCreateBeneficiaire,
  localCreateInventoryItem,
  localCreateOperationWithSetup,
  localDuplicateOperation,
  localExecuteTransactionAtomic,
  localFetchWorkspaceData,
  localIncrementDechargeReprint,
  localUpdateAppSettings,
  localUpdateBeneficiaire,
  localUpdateFormTemplate,
  localUpdateInventoryItem,
  localUpdateOperationMeta,
} from './services/localStoreService';
import { buildDefaultFormTemplate } from './utils/formDefaults';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView } from './components/DashboardView';
import { OperationsListView } from './components/OperationsListView';
import { NewOperationView } from './components/NewOperationView';
import { OperationDetailView } from './components/OperationDetailView';
import { BeneficiairesView } from './components/BeneficiairesView';
import { ArticlesView } from './components/ArticlesView';
import { GlobalStocksView } from './components/GlobalStocksView';
import { HistoriqueView } from './components/HistoriqueView';
import { DechargesArchiveView } from './components/DechargesArchiveView';
import { ParametresView } from './components/ParametresView';
import { DechargePreviewModal } from './components/DechargePreviewModal';

const STORAGE_MODE_KEY = 'registre_provincial_storage_mode';

const NAV_ITEMS: Array<{ id: MainNavTab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Tableau de bord', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'operations', label: 'Opérations principales', icon: <FolderKanban className="w-4 h-4" /> },
  { id: 'new_operation', label: 'Nouvelle opération', icon: <PlusCircle className="w-4 h-4" /> },
  { id: 'beneficiaires', label: 'Bénéficiaires', icon: <Users className="w-4 h-4" /> },
  { id: 'articles', label: 'Articles et équipements', icon: <Package className="w-4 h-4" /> },
  { id: 'stocks', label: 'Stocks', icon: <Boxes className="w-4 h-4" /> },
  { id: 'historique', label: 'Historique des transactions', icon: <History className="w-4 h-4" /> },
  { id: 'decharges', label: 'Décharges PDF', icon: <FileCheck2 className="w-4 h-4" /> },
  { id: 'parametres', label: 'Paramètres', icon: <Settings className="w-4 h-4" /> },
];

function MainAppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [storageMode, setStorageMode] = useState<'local' | 'cloud'>(() => {
    const saved = localStorage.getItem(STORAGE_MODE_KEY);
    return saved === 'cloud' ? 'cloud' : 'local';
  });

  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [activeNav, setActiveNav] = useState<MainNavTab>('dashboard');
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);
  const [selectedBeneficiaireId, setSelectedBeneficiaireId] = useState<string | null>(null);
  const [previewDecharge, setPreviewDecharge] = useState<Decharge | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isAuthorizedCloudUser = Boolean(
    user &&
      user.email?.toLowerCase() === AUTHORIZED_MANAGER_EMAIL.toLowerCase() &&
      user.emailVerified,
  );

  const effectiveMode: 'local' | 'cloud' =
    storageMode === 'cloud' && isAuthorizedCloudUser ? 'cloud' : 'local';

  const refreshData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      if (effectiveMode === 'cloud' && user) {
        const workspace = await fetchWorkspaceData(user.uid);
        setData(workspace);
      } else {
        const localWorkspace = localFetchWorkspaceData();
        setData(localWorkspace);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Erreur lors du chargement des données.',
      );
      // Graceful fallback to local workspace if cloud fails
      if (effectiveMode === 'cloud') {
        setData(localFetchWorkspaceData());
      }
    } finally {
      setLoading(false);
    }
  }, [effectiveMode, user]);

  useEffect(() => {
    if (authReady || effectiveMode === 'local') {
      refreshData();
    }
  }, [authReady, effectiveMode, refreshData]);

  const enableCloudSync = async () => {
    setLoadError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (
        cred.user.email?.toLowerCase() !== AUTHORIZED_MANAGER_EMAIL.toLowerCase() ||
        !cred.user.emailVerified
      ) {
        await signOut(auth);
        setLoadError(
          `Compte non autorisé (${cred.user.email}). Le mode local reste actif sans interruption.`,
        );
        return;
      }
      localStorage.setItem(STORAGE_MODE_KEY, 'cloud');
      setStorageMode('cloud');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Connexion Google annulée.');
    }
  };

  const switchToLocalMode = async () => {
    localStorage.setItem(STORAGE_MODE_KEY, 'local');
    setStorageMode('local');
    if (user) {
      await signOut(auth).catch(() => {});
    }
  };

  const activeOperation = useMemo(
    () =>
      selectedOperationId && data
        ? data.operations.find((o) => o.id === selectedOperationId) || null
        : null,
    [data, selectedOperationId],
  );

  const navigateTo = (tab: MainNavTab) => {
    setActiveNav(tab);
    setSelectedOperationId(null);
    setMobileMenuOpen(false);
  };

  const openOperation = (opId: string) => {
    setSelectedOperationId(opId);
    setActiveNav('operations');
    setMobileMenuOpen(false);
  };

  const openBeneficiaireProfile = (beneficiaireId: string) => {
    setSelectedBeneficiaireId(beneficiaireId);
    setSelectedOperationId(null);
    setActiveNav('beneficiaires');
    setMobileMenuOpen(false);
  };

  const currentBreadcrumb = activeOperation
    ? `Opérations principales / ${activeOperation.titre}`
    : NAV_ITEMS.find((n) => n.id === activeNav)?.label || 'Tableau de bord';

  const uid = user?.uid || 'local_gestionnaire';

  return (
    <div className="min-h-screen bg-[#F8F9FB] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <img
              src={
                data?.settings.logoDataUrl ||
                '/src/assets/images/institutional_seal_emblem_1797449634635.jpg'
              }
              alt="Emblème"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain rounded border border-slate-200 bg-white p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                Registre Provincial
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {data?.settings.directionProvinciale || 'Direction Provinciale'}
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeOperation !== null
                ? item.id === 'operations'
                : activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-900 truncate">
              {data?.settings.gestionnaireNom || 'Gestionnaire'}
            </div>
            <div className="text-[11px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
              {effectiveMode === 'cloud' ? (
                <>
                  <Cloud className="w-3 h-3 text-[#16A34A] shrink-0" />
                  <span className="truncate">{user?.email}</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-3 h-3 text-[#1E3A5F] shrink-0" />
                  <span>Accès direct (Mode local)</span>
                </>
              )}
            </div>
          </div>

          {effectiveMode === 'cloud' ? (
            <button
              type="button"
              onClick={switchToLocalMode}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              Mode local (sans compte)
            </button>
          ) : (
            <button
              type="button"
              onClick={enableCloudSync}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              <Cloud className="w-3.5 h-3.5" />
              Sync Cloud (optionnel)
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-1.5 text-slate-600 border border-slate-300 rounded-md"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs font-medium text-slate-500 truncate">
              {currentBreadcrumb}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={refreshData}
              disabled={loading}
              title="Actualiser les données"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('new_operation')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap shrink-0"
            >
              + Nouvelle opération
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
          {loadError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#DC2626] flex items-center justify-between gap-4">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => setLoadError('')}
                className="text-red-700 font-medium underline shrink-0"
              >
                Fermer
              </button>
            </div>
          )}

          {!data && loading ? (
            <div className="space-y-4">
              <div className="h-8 w-64 bg-slate-200/70 rounded animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 bg-white border border-slate-200 rounded-md animate-pulse" />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-md animate-pulse" />
            </div>
          ) : data ? (
            activeOperation ? (
              <OperationDetailView
                key={activeOperation.id}
                operation={activeOperation}
                template={
                  data.formTemplates.find((t) => t.operationId === activeOperation.id) || {
                    id: `tpl_${activeOperation.id}`,
                    ownerId: uid,
                    operationId: activeOperation.id,
                    version: activeOperation.formVersion || 1,
                    ...buildDefaultFormTemplate(
                      activeOperation.modeGestion,
                      activeOperation.categorie,
                    ),
                  }
                }
                stocks={data.stocks.filter((s) => s.operationId === activeOperation.id)}
                reusableAssets={data.reusableAssets.filter(
                  (a) => a.operationId === activeOperation.id,
                )}
                transactions={data.transactions.filter(
                  (t) => t.operationId === activeOperation.id,
                )}
                transactionItems={data.transactionItems.filter(
                  (it) => it.operationId === activeOperation.id,
                )}
                movements={data.movements.filter(
                  (m) => m.operationId === activeOperation.id,
                )}
                decharges={data.decharges.filter(
                  (d) => d.operationId === activeOperation.id,
                )}
                auditLogs={data.auditLogs.filter(
                  (l) => l.operationId === activeOperation.id,
                )}
                usedDocRefs={data.usedDocRefs.filter(
                  (r) => r.operationId === activeOperation.id,
                )}
                beneficiaires={data.beneficiaires}
                inventoryItems={data.inventoryItems}
                settings={data.settings}
                onBack={() => setSelectedOperationId(null)}
                onPreviewDecharge={(d) => setPreviewDecharge(d)}
                onSelectBeneficiaireProfile={openBeneficiaireProfile}
                onCreateBeneficiaireInline={async (benData) => {
                  const created =
                    effectiveMode === 'cloud'
                      ? await createBeneficiaire(uid, benData)
                      : localCreateBeneficiaire(benData);
                  await refreshData();
                  return created;
                }}
                onExecuteTransaction={async (txInput) => {
                  const res =
                    effectiveMode === 'cloud'
                      ? await executeTransactionAtomic(uid, txInput)
                      : localExecuteTransactionAtomic(txInput);
                  await refreshData();
                  return res;
                }}
                onCancelTransaction={async (txDoc, motif) => {
                  const items = data.transactionItems.filter(
                    (it) => it.transactionId === txDoc.id,
                  );
                  if (effectiveMode === 'cloud') {
                    await cancelTransactionWithReason(
                      uid,
                      txDoc,
                      items,
                      activeOperation,
                      motif,
                    );
                  } else {
                    localCancelTransactionWithReason(
                      txDoc,
                      items,
                      activeOperation,
                      motif,
                    );
                  }
                  await refreshData();
                }}
                onAddStockItem={async (item) => {
                  if (effectiveMode === 'cloud') {
                    await addOperationStockItem(uid, activeOperation.id, item);
                  } else {
                    localAddOperationStockItem(activeOperation.id, item);
                  }
                  await refreshData();
                }}
                onAdjustStock={async (stock, mode, qty, motif) => {
                  if (effectiveMode === 'cloud') {
                    await adjustOperationStock(uid, stock, mode, qty, motif);
                  } else {
                    localAdjustOperationStock(stock, mode, qty, motif);
                  }
                  await refreshData();
                }}
                onAddReusableAsset={async (assetInput) => {
                  if (effectiveMode === 'cloud') {
                    await addReusableAsset(uid, activeOperation.id, assetInput);
                  } else {
                    localAddReusableAsset(activeOperation.id, assetInput);
                  }
                  await refreshData();
                }}
                onUpdateOperationMeta={async (patch, motif) => {
                  if (effectiveMode === 'cloud') {
                    await updateOperationMeta(uid, activeOperation, patch, motif);
                  } else {
                    localUpdateOperationMeta(activeOperation, patch, motif);
                  }
                  await refreshData();
                }}
                onUpdateFormTemplate={async (fields, columns, dechargeCfg) => {
                  const tpl = data.formTemplates.find(
                    (t) => t.operationId === activeOperation.id,
                  );
                  const tplId = tpl ? tpl.id : `tpl_${activeOperation.id}`;
                  if (effectiveMode === 'cloud') {
                    await updateFormTemplate(
                      uid,
                      activeOperation,
                      tplId,
                      fields,
                      columns,
                      dechargeCfg,
                    );
                  } else {
                    localUpdateFormTemplate(
                      activeOperation,
                      tplId,
                      fields,
                      columns,
                      dechargeCfg,
                    );
                  }
                  await refreshData();
                }}
                onDuplicateOperation={async (newTitre, newDate, stockMode) => {
                  const tpl = data.formTemplates.find(
                    (t) => t.operationId === activeOperation.id,
                  );
                  const opStocks = data.stocks.filter(
                    (s) => s.operationId === activeOperation.id,
                  );
                  const newOpId =
                    effectiveMode === 'cloud'
                      ? await duplicateOperation(
                          uid,
                          activeOperation,
                          tpl,
                          opStocks,
                          newTitre,
                          newDate,
                          stockMode,
                        )
                      : localDuplicateOperation(
                          activeOperation,
                          tpl,
                          opStocks,
                          newTitre,
                          newDate,
                          stockMode,
                        );
                  await refreshData();
                  setSelectedOperationId(newOpId);
                }}
              />
            ) : activeNav === 'dashboard' ? (
              <DashboardView
                operations={data.operations}
                transactions={data.transactions}
                decharges={data.decharges}
                beneficiaires={data.beneficiaires}
                stocks={data.stocks}
                reusableAssets={data.reusableAssets}
                onOpenOperation={openOperation}
                onNavigate={(tab) => navigateTo(tab)}
                onPreviewDecharge={(d) => setPreviewDecharge(d)}
              />
            ) : activeNav === 'operations' ? (
              <OperationsListView
                operations={data.operations}
                stocks={data.stocks}
                templates={data.formTemplates}
                onOpenOperation={openOperation}
                onNewOperation={() => navigateTo('new_operation')}
                onDuplicate={async (srcOp: Operation, newTitre, newDate, stockMode) => {
                  const tpl = data.formTemplates.find((t) => t.operationId === srcOp.id);
                  const opStocks = data.stocks.filter((s) => s.operationId === srcOp.id);
                  const newId =
                    effectiveMode === 'cloud'
                      ? await duplicateOperation(
                          uid,
                          srcOp,
                          tpl,
                          opStocks,
                          newTitre,
                          newDate,
                          stockMode,
                        )
                      : localDuplicateOperation(
                          srcOp,
                          tpl,
                          opStocks,
                          newTitre,
                          newDate,
                          stockMode,
                        );
                  await refreshData();
                  openOperation(newId);
                }}
                onChangeStatus={async (op, statut: StatutOperation) => {
                  if (effectiveMode === 'cloud') {
                    await updateOperationMeta(
                      uid,
                      op,
                      { statut },
                      `Changement de statut vers « ${statut} »`,
                    );
                  } else {
                    localUpdateOperationMeta(
                      op,
                      { statut },
                      `Changement de statut vers « ${statut} »`,
                    );
                  }
                  await refreshData();
                }}
              />
            ) : activeNav === 'new_operation' ? (
              <NewOperationView
                inventoryItems={data.inventoryItems}
                onCancel={() => navigateTo('operations')}
                onCreate={async (input) => {
                  const opId =
                    effectiveMode === 'cloud'
                      ? await createOperationWithSetup(uid, input)
                      : localCreateOperationWithSetup(input);
                  await refreshData();
                  openOperation(opId);
                  return opId;
                }}
              />
            ) : activeNav === 'beneficiaires' ? (
              <BeneficiairesView
                beneficiaires={data.beneficiaires}
                transactions={data.transactions}
                transactionItems={data.transactionItems}
                reusableAssets={data.reusableAssets}
                decharges={data.decharges}
                initialSelectedId={selectedBeneficiaireId}
                onCreate={async (benData) => {
                  const created =
                    effectiveMode === 'cloud'
                      ? await createBeneficiaire(uid, benData)
                      : localCreateBeneficiaire(benData);
                  await refreshData();
                  return created;
                }}
                onUpdate={async (id, benData) => {
                  if (effectiveMode === 'cloud') {
                    await updateBeneficiaire(uid, id, benData);
                  } else {
                    localUpdateBeneficiaire(id, benData);
                  }
                  await refreshData();
                }}
                onOpenOperation={openOperation}
                onPreviewDecharge={(d) => setPreviewDecharge(d)}
              />
            ) : activeNav === 'articles' ? (
              <ArticlesView
                items={data.inventoryItems}
                onCreate={async (itemData) => {
                  const created =
                    effectiveMode === 'cloud'
                      ? await createInventoryItem(uid, itemData)
                      : localCreateInventoryItem(itemData);
                  await refreshData();
                  return created;
                }}
                onUpdate={async (id, itemData) => {
                  if (effectiveMode === 'cloud') {
                    await updateInventoryItem(uid, id, itemData);
                  } else {
                    localUpdateInventoryItem(id, itemData);
                  }
                  await refreshData();
                }}
              />
            ) : activeNav === 'stocks' ? (
              <GlobalStocksView
                operations={data.operations}
                stocks={data.stocks}
                reusableAssets={data.reusableAssets}
                movements={data.movements}
                onOpenOperation={openOperation}
              />
            ) : activeNav === 'historique' ? (
              <HistoriqueView
                transactions={data.transactions}
                transactionItems={data.transactionItems}
                decharges={data.decharges}
                auditLogs={data.auditLogs}
                onOpenOperation={openOperation}
                onPreviewDecharge={(d) => setPreviewDecharge(d)}
              />
            ) : activeNav === 'decharges' ? (
              <DechargesArchiveView
                decharges={data.decharges}
                settings={data.settings}
                onPreview={(d) => setPreviewDecharge(d)}
                onOpenOperation={openOperation}
              />
            ) : (
              <ParametresView
                settings={data.settings}
                workspaceData={data}
                storageMode={effectiveMode}
                userEmail={user?.email}
                onEnableCloud={enableCloudSync}
                onSwitchToLocal={switchToLocalMode}
                onSaveSettings={async (patch) => {
                  if (effectiveMode === 'cloud') {
                    await updateAppSettings(uid, patch);
                  } else {
                    localUpdateAppSettings(patch);
                  }
                  await refreshData();
                }}
              />
            )
          ) : null}
        </main>
      </div>

      {/* Global Decharge PDF Preview Modal */}
      {previewDecharge && data && (
        <DechargePreviewModal
          decharge={previewDecharge}
          settings={data.settings}
          onClose={() => setPreviewDecharge(null)}
          onPrinted={async (d) => {
            if (effectiveMode === 'cloud') {
              await incrementDechargeReprint(d);
            } else {
              localIncrementDechargeReprint(d.id);
            }
            await refreshData();
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainAppShell />
    </ErrorBoundary>
  );
}
