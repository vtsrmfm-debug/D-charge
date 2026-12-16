import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Printer, Search, UserCheck, X } from 'lucide-react';
import {
  Beneficiaire,
  Decharge,
  ReusableAsset,
  Transaction,
  TransactionItem,
} from '../types/domain';
import { TransactionStatusLabel, mouvementLabel } from './StatusText';
import { computeDurationDays, formatDateTimeFr } from '../utils/formDefaults';

interface BeneficiairesViewProps {
  beneficiaires: Beneficiaire[];
  transactions: Transaction[];
  transactionItems: TransactionItem[];
  reusableAssets: ReusableAsset[];
  decharges: Decharge[];
  initialSelectedId?: string | null;
  onCreate: (
    data: Omit<Beneficiaire, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<Beneficiaire>;
  onUpdate: (
    id: string,
    data: Omit<Beneficiaire, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onOpenOperation: (opId: string) => void;
  onPreviewDecharge: (d: Decharge) => void;
}

const EMPTY_FORM = {
  nomComplet: '',
  matricule: '',
  cin: '',
  fonction: '',
  service: '',
  agence: '',
  direction: 'Direction Provinciale',
  telephone: '',
  observations: '',
};

export function BeneficiairesView({
  beneficiaires,
  transactions,
  transactionItems,
  reusableAssets,
  decharges,
  initialSelectedId,
  onCreate,
  onUpdate,
  onOpenOperation,
  onPreviewDecharge,
}: BeneficiairesViewProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId || null);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return beneficiaires;
    return beneficiaires.filter(
      (b) =>
        b.nomComplet.toLowerCase().includes(q) ||
        b.matricule.toLowerCase().includes(q) ||
        b.cin.toLowerCase().includes(q) ||
        b.service.toLowerCase().includes(q) ||
        (b.agence || '').toLowerCase().includes(q),
    );
  }, [beneficiaires, search]);

  const selectedBenef = useMemo(
    () => beneficiaires.find((b) => b.id === selectedId) || null,
    [beneficiaires, selectedId],
  );

  const selectedTransactions = useMemo(
    () =>
      selectedBenef
        ? transactions.filter((t) => t.beneficiaireId === selectedBenef.id)
        : [],
    [transactions, selectedBenef],
  );

  const selectedHeldAssets = useMemo(
    () =>
      selectedBenef
        ? reusableAssets.filter(
            (a) => a.statut === 'prete' && a.currentBeneficiaireId === selectedBenef.id,
          )
        : [],
    [reusableAssets, selectedBenef],
  );

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setModalMode('create');
  };

  const openEdit = (b: Beneficiaire) => {
    setForm({
      nomComplet: b.nomComplet,
      matricule: b.matricule,
      cin: b.cin,
      fonction: b.fonction,
      service: b.service,
      agence: b.agence || '',
      direction: b.direction,
      telephone: b.telephone || '',
      observations: b.observations || '',
    });
    setEditingId(b.id);
    setModalMode('edit');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'create') {
        const created = await onCreate(form);
        setSelectedId(created.id);
      } else if (modalMode === 'edit' && editingId) {
        await onUpdate(editingId, form);
      }
      setModalMode(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Bénéficiaires</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Base centralisée des agents et bénéficiaires commune à toutes les opérations
            principales.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Ajouter un bénéficiaire
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Directory list */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
          <div className="p-3.5 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher nom, matricule, CIN ou service…"
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {beneficiaires.length === 0
                ? 'Aucun bénéficiaire enregistré pour le moment.'
                : 'Aucun résultat pour cette recherche.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filtered.map((b) => {
                const txCount = transactions.filter((t) => t.beneficiaireId === b.id).length;
                const activeLoans = reusableAssets.filter(
                  (a) => a.statut === 'prete' && a.currentBeneficiaireId === b.id,
                ).length;
                const isSelected = selectedId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedId(b.id)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-3 ${
                      isSelected ? 'bg-[#1E3A5F]/8' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {b.nomComplet}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        Mat. <span className="font-mono">{b.matricule}</span>
                        {b.fonction ? ` · ${b.fonction}` : ''}
                        {b.service ? ` · ${b.service}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono text-slate-700 tabular-nums">
                        {txCount} op.
                      </div>
                      {activeLoans > 0 && (
                        <div className="text-[11px] font-medium text-[#D97706] tabular-nums">
                          {activeLoans} prêt(s)
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Beneficiary dossier & history */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-md p-5">
          {!selectedBenef ? (
            <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center p-6 space-y-2">
              <UserCheck className="w-8 h-8 text-slate-300" />
              <p className="text-sm text-slate-600">
                Sélectionnez un bénéficiaire pour consulter sa fiche complète et son historique
                d’opérations.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {selectedBenef.nomComplet}
                  </h2>
                  <div className="text-xs text-slate-500 mt-1 space-y-0.5">
                    <div>
                      Matricule : <span className="font-mono text-slate-800">{selectedBenef.matricule}</span>
                      {' · '}CIN : <span className="font-mono text-slate-800">{selectedBenef.cin || '—'}</span>
                    </div>
                    <div>
                      {selectedBenef.fonction || 'Fonction non précisée'} ·{' '}
                      {selectedBenef.service || 'Service non précisé'}
                      {selectedBenef.agence ? ` · Agence : ${selectedBenef.agence}` : ''}
                    </div>
                    <div>
                      {selectedBenef.direction}
                      {selectedBenef.telephone ? ` · Tél : ${selectedBenef.telephone}` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(selectedBenef)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Modifier
                </button>
              </div>

              {selectedHeldAssets.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#D97706]">
                    Équipements actuellement détenus ({selectedHeldAssets.length})
                  </h3>
                  <div className="border border-amber-200 bg-amber-50/50 rounded-md divide-y divide-amber-100">
                    {selectedHeldAssets.map((a) => (
                      <div
                        key={a.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="font-medium text-slate-900">{a.designation}</span>{' '}
                          <span className="font-mono text-slate-500">({a.reference})</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-[#D97706]">
                            {computeDurationDays(a.dateRemise)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenOperation(a.operationId)}
                            className="text-[#1E3A5F] font-medium hover:underline"
                          >
                            Ouvrir opération
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Historique complet des transactions ({selectedTransactions.length})
                </h3>
                {selectedTransactions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Ce bénéficiaire n’a encore participé à aucune transaction.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-md divide-y divide-slate-200">
                    {selectedTransactions.map((tx) => {
                      const items = transactionItems.filter((it) => it.transactionId === tx.id);
                      const dch = decharges.find((d) => d.id === tx.dechargeId);
                      return (
                        <div key={tx.id} className="p-3.5 space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-slate-900">
                                {tx.numero}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-600">
                                {mouvementLabel(tx.typeMouvement)}
                              </span>
                              <span className="text-slate-400">·</span>
                              <TransactionStatusLabel statut={tx.statut} />
                            </div>
                            <span className="text-slate-500 tabular-nums">
                              {formatDateTimeFr(tx.dateTransaction)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenOperation(tx.operationId)}
                              className="font-medium text-[#1E3A5F] hover:underline text-left"
                            >
                              {tx.operationTitre}
                            </button>
                            {dch && (
                              <button
                                type="button"
                                onClick={() => onPreviewDecharge(dch)}
                                className="inline-flex items-center gap-1 text-[#1E3A5F] font-mono hover:underline"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                {dch.numero}
                              </button>
                            )}
                          </div>

                          {items.length > 0 && (
                            <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
                              {items.map((it) => (
                                <span key={it.id}>
                                  • {it.designation} ×{' '}
                                  <span className="font-mono">{it.quantite}</span>
                                  {it.reference ? ` (${it.reference})` : ''}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Beneficiaire Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {modalMode === 'create'
                  ? 'Ajouter un bénéficiaire'
                  : 'Modifier la fiche du bénéficiaire'}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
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
                  value={form.nomComplet}
                  onChange={(e) => setForm((f) => ({ ...f, nomComplet: e.target.value }))}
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
                  value={form.matricule}
                  onChange={(e) => setForm((f) => ({ ...f, matricule: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">CIN</label>
                <input
                  type="text"
                  value={form.cin}
                  onChange={(e) => setForm((f) => ({ ...f, cin: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Fonction</label>
                <input
                  type="text"
                  value={form.fonction}
                  onChange={(e) => setForm((f) => ({ ...f, fonction: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Service</label>
                <input
                  type="text"
                  value={form.service}
                  onChange={(e) => setForm((f) => ({ ...f, service: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Agence</label>
                <input
                  type="text"
                  value={form.agence}
                  onChange={(e) => setForm((f) => ({ ...f, agence: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Direction</label>
                <input
                  type="text"
                  value={form.direction}
                  onChange={(e) => setForm((f) => ({ ...f, direction: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  value={form.telephone}
                  onChange={(e) => setForm((f) => ({ ...f, telephone: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Observations
                </label>
                <textarea
                  rows={2}
                  value={form.observations}
                  onChange={(e) => setForm((f) => ({ ...f, observations: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md"
              >
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
