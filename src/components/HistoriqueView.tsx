import React, { useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import {
  AuditLog,
  Decharge,
  Transaction,
  TransactionItem,
} from '../types/domain';
import { TransactionStatusLabel, mouvementLabel } from './StatusText';
import { OPERATION_CATEGORIES, formatDateTimeFr } from '../utils/formDefaults';

interface HistoriqueViewProps {
  transactions: Transaction[];
  transactionItems: TransactionItem[];
  decharges: Decharge[];
  auditLogs: AuditLog[];
  onOpenOperation: (opId: string) => void;
  onPreviewDecharge: (d: Decharge) => void;
}

export function HistoriqueView({
  transactions,
  transactionItems,
  decharges,
  auditLogs,
  onOpenOperation,
  onPreviewDecharge,
}: HistoriqueViewProps) {
  const [subTab, setSubTab] = useState<'transactions' | 'audit'>('transactions');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [benefFilter, setBenefFilter] = useState('');
  const [matriculeFilter, setMatriculeFilter] = useState('');
  const [designationFilter, setDesignationFilter] = useState('');
  const [refFilter, setRefFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [movementFilter, setMovementFilter] = useState('all');

  const itemsByTx = useMemo(() => {
    const map = new Map<string, TransactionItem[]>();
    for (const it of transactionItems) {
      const arr = map.get(it.transactionId) || [];
      arr.push(it);
      map.set(it.transactionId, arr);
    }
    return map;
  }, [transactionItems]);

  const filtered = useMemo(() => {
    const bQ = benefFilter.trim().toLowerCase();
    const mQ = matriculeFilter.trim().toLowerCase();
    const dQ = designationFilter.trim().toLowerCase();
    const rQ = refFilter.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (dateFrom && tx.dateTransaction.slice(0, 10) < dateFrom) return false;
      if (dateTo && tx.dateTransaction.slice(0, 10) > dateTo) return false;
      if (categoryFilter !== 'all' && tx.operationCategorie !== categoryFilter) return false;
      if (movementFilter !== 'all' && tx.typeMouvement !== movementFilter) return false;
      if (bQ && !tx.beneficiaireSnapshot.nomComplet.toLowerCase().includes(bQ)) return false;
      if (mQ && !tx.beneficiaireSnapshot.matricule.toLowerCase().includes(mQ)) return false;

      const items = itemsByTx.get(tx.id) || [];
      if (dQ && !items.some((it) => it.designation.toLowerCase().includes(dQ))) return false;
      if (rQ && !items.some((it) => (it.reference || '').toLowerCase().includes(rQ))) return false;
      return true;
    });
  }, [
    transactions,
    itemsByTx,
    dateFrom,
    dateTo,
    benefFilter,
    matriculeFilter,
    designationFilter,
    refFilter,
    categoryFilter,
    movementFilter,
  ]);

  const resetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setBenefFilter('');
    setMatriculeFilter('');
    setDesignationFilter('');
    setRefFilter('');
    setCategoryFilter('all');
    setMovementFilter('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Historique des transactions & traçabilité
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Recherche multicritères sur l’ensemble des remises, restitutions, références et
            corrections auditées.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
          <button
            type="button"
            onClick={() => setSubTab('transactions')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              subTab === 'transactions'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Transactions ({transactions.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              subTab === 'audit'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Journal des corrections ({auditLogs.length})
          </button>
        </div>
      </div>

      {subTab === 'transactions' && (
        <>
          {/* Multi-criteria Filter Grid */}
          <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Date début</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Date fin</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Bénéficiaire</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={benefFilter}
                    onChange={(e) => setBenefFilter(e.target.value)}
                    placeholder="Nom ou prénom…"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Matricule</label>
                <input
                  type="text"
                  value={matriculeFilter}
                  onChange={(e) => setMatriculeFilter(e.target.value)}
                  placeholder="N° matricule…"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Désignation article
                </label>
                <input
                  type="text"
                  value={designationFilter}
                  onChange={(e) => setDesignationFilter(e.target.value)}
                  placeholder="Casque, clé, attestation…"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Référence</label>
                <input
                  type="text"
                  value={refFilter}
                  onChange={(e) => setRefFilter(e.target.value)}
                  placeholder="N° document ou réf…"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Catégorie</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                >
                  <option value="all">Toutes catégories</option>
                  {OPERATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Type de mouvement
                </label>
                <select
                  value={movementFilter}
                  onChange={(e) => setMovementFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                >
                  <option value="all">Tous mouvements</option>
                  <option value="remise">Remise</option>
                  <option value="restitution">Restitution</option>
                  <option value="echange">Échange</option>
                  <option value="dotation_complementaire">Dotation complémentaire</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <span>{filtered.length} transaction(s) affichée(s)</span>
              <button
                type="button"
                onClick={resetFilters}
                className="text-[#1E3A5F] font-medium hover:underline"
              >
                Réinitialiser les filtres
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aucune transaction ne correspond aux critères sélectionnés.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">N° & Date</th>
                      <th className="py-2.5 px-4">Opération principale</th>
                      <th className="py-2.5 px-4">Bénéficiaire</th>
                      <th className="py-2.5 px-4">Éléments remis / restitués</th>
                      <th className="py-2.5 px-4">Mouvement</th>
                      <th className="py-2.5 px-4">Statut</th>
                      <th className="py-2.5 px-4 text-right">Décharge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filtered.map((tx) => {
                      const items = itemsByTx.get(tx.id) || [];
                      const dch = decharges.find((d) => d.id === tx.dechargeId);
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50 align-top">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-mono font-medium text-slate-900">
                              {tx.numero}
                            </div>
                            <div className="text-slate-500 tabular-nums mt-0.5">
                              {formatDateTimeFr(tx.dateTransaction)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => onOpenOperation(tx.operationId)}
                              className="font-medium text-[#1E3A5F] hover:underline text-left"
                            >
                              {tx.operationTitre}
                            </button>
                            <div className="text-slate-400 mt-0.5">{tx.operationCategorie}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">
                              {tx.beneficiaireSnapshot.nomComplet}
                            </div>
                            <div className="font-mono text-slate-500">
                              {tx.beneficiaireSnapshot.matricule}
                            </div>
                          </td>
                          <td className="py-3 px-4 space-y-0.5">
                            {items.map((it) => (
                              <div key={it.id} className="text-slate-700">
                                {it.designation} ×{' '}
                                <span className="font-mono font-medium">{it.quantite}</span>
                                {it.reference ? (
                                  <span className="text-slate-400 font-mono ml-1">
                                    [{it.reference}]
                                  </span>
                                ) : null}
                              </div>
                            ))}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                            {mouvementLabel(tx.typeMouvement)}
                          </td>
                          <td className="py-3 px-4">
                            <TransactionStatusLabel statut={tx.statut} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {dch && (
                              <button
                                type="button"
                                onClick={() => onPreviewDecharge(dch)}
                                className="inline-flex items-center gap-1 font-mono text-[#1E3A5F] hover:underline"
                              >
                                <Printer className="w-3.5 h-3.5" />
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
        </>
      )}

      {subTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucune entrée dans le journal d’audit.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="px-4 py-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {log.action}{' '}
                      <span className="font-normal text-slate-400">· {log.entityType}</span>
                    </div>
                    <div className="text-slate-700 mt-0.5">{log.motif}</div>
                    {log.details && <div className="text-slate-400 mt-0.5">{log.details}</div>}
                  </div>
                  <div className="font-mono text-slate-400 shrink-0">{log.actorEmail}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
