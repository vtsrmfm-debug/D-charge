import React, { useMemo, useState } from 'react';
import { Copy, FolderOpen, Plus, Search, X } from 'lucide-react';
import {
  FormTemplate,
  ModeGestion,
  Operation,
  OperationStock,
  StatutOperation,
} from '../types/domain';
import { OperationStatusLabel, modeGestionShort } from './StatusText';
import { formatDateFr } from '../utils/formDefaults';

interface OperationsListViewProps {
  operations: Operation[];
  stocks: OperationStock[];
  templates: FormTemplate[];
  onOpenOperation: (opId: string) => void;
  onNewOperation: () => void;
  onDuplicate: (
    sourceOp: Operation,
    newTitre: string,
    newDateDebut: string,
    stockMode: 'zero' | 'initial',
  ) => Promise<void>;
  onChangeStatus: (op: Operation, statut: StatutOperation) => Promise<void>;
}

export function OperationsListView({
  operations,
  stocks,
  onOpenOperation,
  onNewOperation,
  onDuplicate,
  onChangeStatus,
}: OperationsListViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');

  const [dupTarget, setDupTarget] = useState<Operation | null>(null);
  const [dupTitre, setDupTitre] = useState('');
  const [dupDate, setDupDate] = useState(new Date().toISOString().slice(0, 10));
  const [dupStockMode, setDupStockMode] = useState<'zero' | 'initial'>('zero');
  const [duplicating, setDuplicating] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return operations.filter((op) => {
      if (statusFilter !== 'all' && op.statut !== statusFilter) return false;
      if (modeFilter !== 'all' && op.modeGestion !== modeFilter) return false;
      if (!q) return true;
      return (
        op.titre.toLowerCase().includes(q) ||
        op.code.toLowerCase().includes(q) ||
        op.categorie.toLowerCase().includes(q) ||
        (op.description || '').toLowerCase().includes(q)
      );
    });
  }, [operations, search, statusFilter, modeFilter]);

  const openDuplicateModal = (op: Operation) => {
    setDupTarget(op);
    setDupTitre(`${op.titre} (Copie ${new Date().getFullYear()})`);
    setDupDate(new Date().toISOString().slice(0, 10));
    setDupStockMode('zero');
  };

  const confirmDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dupTarget || !dupTitre.trim()) return;
    setDuplicating(true);
    try {
      await onDuplicate(dupTarget, dupTitre.trim(), dupDate, dupStockMode);
      setDupTarget(null);
    } finally {
      setDuplicating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Opérations principales</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chaque opération regroupe ses propres transactions, bénéficiaires, stocks ou
            restitutions et décharges PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewOperation}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Nouvelle opération
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par titre, code ou catégorie…"
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(
              [
                ['all', 'Toutes'],
                ['active', 'Actives'],
                ['brouillon', 'Brouillons'],
                ['suspendue', 'Suspendues'],
                ['cloturee', 'Clôturées'],
                ['archivee', 'Archivées'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as ModeGestion | 'all')}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A5F]"
          >
            <option value="all">Tous les modes</option>
            <option value="stock">Gestion de stock</option>
            <option value="pret_restitution">Remise et restitution</option>
            <option value="remise_simple">Remise simple</option>
          </select>
        </div>
      </div>

      {/* Operations Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {operations.length === 0
                ? 'Aucune opération principale enregistrée.'
                : 'Aucune opération ne correspond aux critères de recherche.'}
            </p>
            {operations.length === 0 && (
              <button
                type="button"
                onClick={onNewOperation}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
              >
                <Plus className="w-3.5 h-3.5" />
                Créer une opération principale
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Code & Titre</th>
                  <th className="py-2.5 px-4">Catégorie</th>
                  <th className="py-2.5 px-4">Mode</th>
                  <th className="py-2.5 px-4">Début</th>
                  <th className="py-2.5 px-4 text-right">Transactions</th>
                  <th className="py-2.5 px-4 text-right">Stock / Restant</th>
                  <th className="py-2.5 px-4">Statut</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((op) => {
                  const opStocks = stocks.filter((s) => s.operationId === op.id);
                  const totalDisp = opStocks.reduce((acc, s) => acc + s.quantiteDisponible, 0);
                  return (
                    <tr key={op.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenOperation(op.id)}
                          className="text-left group"
                        >
                          <div className="font-medium text-slate-900 group-hover:text-[#1E3A5F] group-hover:underline">
                            {op.titre}
                          </div>
                          <div className="text-xs font-mono text-slate-500 mt-0.5">{op.code}</div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{op.categorie}</td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {modeGestionShort(op.modeGestion)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateFr(op.dateDebut)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums">
                        {op.totalTransactions}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {op.modeGestion === 'stock'
                          ? `${totalDisp} ${op.uniteMesure}`
                          : op.modeGestion === 'pret_restitution'
                            ? `${op.totalQuantiteDistribuee} prêt(s)`
                            : `${op.totalQuantiteDistribuee} remis`}
                      </td>
                      <td className="py-3 px-4">
                        <OperationStatusLabel statut={op.statut} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenOperation(op.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            Ouvrir
                          </button>
                          <button
                            type="button"
                            onClick={() => openDuplicateModal(op)}
                            title="Dupliquer l'opération"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Dupliquer
                          </button>
                          {op.statut !== 'archivee' && (
                            <select
                              aria-label={`Changer statut de ${op.titre}`}
                              value={op.statut}
                              onChange={(e) =>
                                onChangeStatus(op, e.target.value as StatutOperation)
                              }
                              className="px-2 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-700"
                            >
                              <option value="brouillon">Brouillon</option>
                              <option value="active">Active</option>
                              <option value="suspendue">Suspendue</option>
                              <option value="cloturee">Clôturée</option>
                              <option value="archivee">Archivée</option>
                            </select>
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

      {/* Modal Duplication */}
      {dupTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={confirmDuplicate}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Dupliquer l’opération principale
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Reprend les champs personnalisés, colonnes, paramètres, catégories et le modèle de
                  décharge sans copier les anciennes transactions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDupTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Titre de la nouvelle opération
                </label>
                <input
                  type="text"
                  required
                  value={dupTitre}
                  onChange={(e) => setDupTitre(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              {dupTarget.modeGestion === 'stock' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Initialisation des lignes d’articles
                  </label>
                  <div className="space-y-2 text-xs text-slate-700">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={dupStockMode === 'zero'}
                        onChange={() => setDupStockMode('zero')}
                      />
                      Reprendre la liste des articles avec un stock à 0 (à approvisionner ensuite)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={dupStockMode === 'initial'}
                        onChange={() => setDupStockMode('initial')}
                      />
                      Reprendre les mêmes quantités initiales que l’opération source
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDupTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={duplicating}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60"
              >
                {duplicating ? 'Duplication…' : 'Créer la nouvelle opération'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
