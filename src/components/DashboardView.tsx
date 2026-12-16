import React from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import {
  Beneficiaire,
  Decharge,
  Operation,
  OperationStock,
  ReusableAsset,
  Transaction,
} from '../types/domain';
import {
  OperationStatusLabel,
  TransactionStatusLabel,
  modeGestionShort,
  mouvementLabel,
} from './StatusText';
import { computeDurationDays, formatDateTimeFr } from '../utils/formDefaults';

interface DashboardViewProps {
  operations: Operation[];
  transactions: Transaction[];
  decharges: Decharge[];
  beneficiaires: Beneficiaire[];
  stocks: OperationStock[];
  reusableAssets: ReusableAsset[];
  onOpenOperation: (opId: string) => void;
  onNavigate: (tab: 'operations' | 'new_operation' | 'historique' | 'stocks' | 'decharges') => void;
  onPreviewDecharge: (d: Decharge) => void;
}

export function DashboardView({
  operations,
  transactions,
  decharges,
  beneficiaires,
  stocks,
  reusableAssets,
  onOpenOperation,
  onNavigate,
  onPreviewDecharge,
}: DashboardViewProps) {
  const activeOps = operations.filter((o) => o.statut === 'active');
  const closedOps = operations.filter((o) => o.statut === 'cloturee' || o.statut === 'archivee');
  const totalAvailableStock = stocks.reduce((s, item) => s + (item.quantiteDisponible || 0), 0);
  const loanedAssets = reusableAssets.filter((a) => a.statut === 'prete');
  const uniqueBeneficiairesInTx = new Set(
    transactions.filter((t) => t.statut === 'validee').map((t) => t.beneficiaireId),
  ).size;

  // Chart 1: Operations by management mode
  const stockModeCount = operations.filter((o) => o.modeGestion === 'stock').length;
  const loanModeCount = operations.filter((o) => o.modeGestion === 'pret_restitution').length;
  const simpleModeCount = operations.filter((o) => o.modeGestion === 'remise_simple').length;
  const maxMode = Math.max(1, stockModeCount, loanModeCount, simpleModeCount);

  // Chart 2: Top categories by transaction count
  const catMap = new Map<string, number>();
  for (const tx of transactions.filter((t) => t.statut === 'validee')) {
    const cat = tx.operationCategorie || 'Non classée';
    catMap.set(cat, (catMap.get(cat) || 0) + 1);
  }
  const topCategories = [...catMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxCatTx = Math.max(1, ...topCategories.map((c) => c[1]));

  return (
    <div className="space-y-8">
      {/* Header action strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Tableau de bord général</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Vue consolidée des opérations principales, stocks disponibles, prêts en cours et
            décharges archivées.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new_operation')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Nouvelle opération
        </button>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="text-xs text-slate-500">Opérations actives</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums">
              {activeOps.length}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {closedOps.length} clôturée(s)
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="text-xs text-slate-500">Transactions enregistrées</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums">
              {transactions.length}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {decharges.length} décharge(s) PDF
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="text-xs text-slate-500">Unités disponibles en stock</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-slate-900 tabular-nums">
              {totalAvailableStock}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {stocks.length} ligne(s) d’article
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <div className="text-xs text-slate-500">Équipements prêtés (à restituer)</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-[#D97706] tabular-nums">
              {loanedAssets.length}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {uniqueBeneficiairesInTx} / {beneficiaires.length} bénéficiaires
            </span>
          </div>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Répartition des opérations par mode de gestion
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('operations')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              Voir toutes
            </button>
          </div>
          <div className="space-y-3.5 pt-1">
            {[
              { label: 'Gestion de stock', count: stockModeCount, color: 'bg-[#1E3A5F]' },
              { label: 'Remise et restitution (prêts)', count: loanModeCount, color: 'bg-[#D97706]' },
              { label: 'Remise simple', count: simpleModeCount, color: 'bg-slate-600' },
            ].map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 font-medium">{row.label}</span>
                  <span className="font-mono text-slate-600 tabular-nums">{row.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded overflow-hidden">
                  <div
                    className={`h-full ${row.color} transition-all`}
                    style={{ width: `${Math.round((row.count / maxMode) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Activité par catégorie (transactions validées)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('historique')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              Historique complet
            </button>
          </div>
          {topCategories.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Les statistiques apparaîtront dès la validation de votre première transaction.
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              {topCategories.map(([cat, count]) => (
                <div key={cat} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 font-medium truncate pr-3">{cat}</span>
                    <span className="font-mono text-slate-600 tabular-nums">{count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-[#16A34A]"
                      style={{ width: `${Math.round((count / maxCatTx) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Operations principales actives + Équipements en attente de restitution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Opérations principales récentes
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('operations')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-1"
            >
              Tout afficher <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {operations.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Aucune opération principale n’a encore été créée.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('new_operation')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
              >
                <Plus className="w-3.5 h-3.5" />
                Créer la première opération
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Opération</th>
                    <th className="py-2.5 px-4">Mode</th>
                    <th className="py-2.5 px-4 text-right">Transactions</th>
                    <th className="py-2.5 px-4">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {operations.slice(0, 6).map((op) => (
                    <tr
                      key={op.id}
                      onClick={() => onOpenOperation(op.id)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{op.titre}</div>
                        <div className="text-xs text-slate-500">
                          {op.code} · {op.categorie}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {modeGestionShort(op.modeGestion)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {op.totalTransactions}
                      </td>
                      <td className="py-3 px-4">
                        <OperationStatusLabel statut={op.statut} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Équipements en attente de restitution
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('stocks')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              Suivi complet
            </button>
          </div>
          {loanedAssets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucun équipement réutilisable n’est actuellement prêté.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {loanedAssets.slice(0, 6).map((asset) => (
                <div
                  key={asset.id}
                  onClick={() => onOpenOperation(asset.operationId)}
                  className="px-4 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {asset.designation}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      Réf. {asset.reference} · Détenteur : {asset.currentBeneficiaireNom}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono text-[#D97706] tabular-nums">
                      {computeDurationDays(asset.dateRemise)}
                    </div>
                    <div className="text-[11px] text-slate-400">Durée</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dernières transactions */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Dernières transactions enregistrées
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('decharges')}
            className="text-xs font-medium text-[#1E3A5F] hover:underline"
          >
            Archive des décharges PDF
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aucune transaction enregistrée pour le moment. Ouvrez une opération principale pour
            saisir une remise ou une restitution.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">N° Transaction</th>
                  <th className="py-2.5 px-4">Date & Heure</th>
                  <th className="py-2.5 px-4">Opération principale</th>
                  <th className="py-2.5 px-4">Bénéficiaire</th>
                  <th className="py-2.5 px-4">Mouvement</th>
                  <th className="py-2.5 px-4 text-right">Qté</th>
                  <th className="py-2.5 px-4">Statut</th>
                  <th className="py-2.5 px-4 text-right">Décharge</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {transactions.slice(0, 8).map((tx) => {
                  const dch = decharges.find((d) => d.id === tx.dechargeId);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {tx.numero}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateTimeFr(tx.dateTransaction)}
                      </td>
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenOperation(tx.operationId)}
                          className="text-xs font-medium text-[#1E3A5F] hover:underline text-left"
                        >
                          {tx.operationTitre}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-800">
                        {tx.beneficiaireSnapshot.nomComplet}
                        <span className="text-slate-400 ml-1">
                          ({tx.beneficiaireSnapshot.matricule})
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {mouvementLabel(tx.typeMouvement)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                        {tx.totalQuantite}
                      </td>
                      <td className="py-2.5 px-4">
                        <TransactionStatusLabel statut={tx.statut} />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {dch ? (
                          <button
                            type="button"
                            onClick={() => onPreviewDecharge(dch)}
                            className="text-xs font-mono font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                          >
                            {dch.numero}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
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
  );
}
