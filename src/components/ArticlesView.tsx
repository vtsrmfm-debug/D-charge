import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, X } from 'lucide-react';
import { InventoryItem, TypeArticleCatalogue } from '../types/domain';
import { OPERATION_CATEGORIES } from '../utils/formDefaults';

interface ArticlesViewProps {
  items: InventoryItem[];
  onCreate: (
    data: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<InventoryItem>;
  onUpdate: (
    id: string,
    data: Omit<InventoryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
}

const EMPTY_ITEM = {
  designation: '',
  reference: '',
  categorie: OPERATION_CATEGORIES[0],
  description: '',
  uniteMesure: 'Unité',
  typeArticle: 'consommable' as TypeArticleCatalogue,
  infosComplementaires: '',
};

export function ArticlesView({ items, onCreate, onUpdate }: ArticlesViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_ITEM);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (typeFilter !== 'all' && it.typeArticle !== typeFilter) return false;
      if (!q) return true;
      return (
        it.designation.toLowerCase().includes(q) ||
        it.reference.toLowerCase().includes(q) ||
        it.categorie.toLowerCase().includes(q)
      );
    });
  }, [items, search, typeFilter]);

  const openCreate = () => {
    setForm(EMPTY_ITEM);
    setEditingId(null);
    setModalMode('create');
  };

  const openEdit = (it: InventoryItem) => {
    setForm({
      designation: it.designation,
      reference: it.reference,
      categorie: it.categorie,
      description: it.description || '',
      uniteMesure: it.uniteMesure,
      typeArticle: it.typeArticle,
      infosComplementaires: it.infosComplementaires || '',
    });
    setEditingId(it.id);
    setModalMode('edit');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'create') {
        await onCreate(form);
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
          <h1 className="text-xl font-semibold text-slate-900">Articles et équipements</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Catalogue centralisé facultatif des articles, équipements et documents réutilisables
            dans vos opérations.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Nouvel article
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par désignation, référence ou catégorie…"
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {(
            [
              ['all', 'Tous'],
              ['consommable', 'Consommables'],
              ['reutilisable', 'Réutilisables'],
              ['document', 'Documents'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                typeFilter === val
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aucun article dans le catalogue. Vous pouvez créer des articles ici ou directement
            depuis vos opérations.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Désignation</th>
                  <th className="py-2.5 px-4">Référence</th>
                  <th className="py-2.5 px-4">Catégorie</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Unité</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{it.designation}</div>
                      {it.description && (
                        <div className="text-xs text-slate-500 truncate max-w-md">
                          {it.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {it.reference || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{it.categorie}</td>
                    <td className="py-3 px-4 text-xs text-slate-700 capitalize">
                      {it.typeArticle === 'reutilisable' ? 'Réutilisable' : it.typeArticle}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{it.uniteMesure}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(it)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Modifier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {modalMode === 'create' ? 'Nouvel article au catalogue' : 'Modifier l’article'}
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
                  Désignation *
                </label>
                <input
                  type="text"
                  required
                  value={form.designation}
                  onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Référence</label>
                <input
                  type="text"
                  value={form.reference}
                  onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Unité de mesure
                </label>
                <input
                  type="text"
                  required
                  value={form.uniteMesure}
                  onChange={(e) => setForm((f) => ({ ...f, uniteMesure: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catégorie</label>
                <select
                  value={form.categorie}
                  onChange={(e) => setForm((f) => ({ ...f, categorie: e.target.value }))}
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded bg-white"
                >
                  {OPERATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Type d’article
                </label>
                <select
                  value={form.typeArticle}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, typeArticle: e.target.value as TypeArticleCatalogue }))
                  }
                  className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded bg-white"
                >
                  <option value="consommable">Consommable / Stock</option>
                  <option value="reutilisable">Réutilisable (prêt & restitution)</option>
                  <option value="document">Document / Attestation</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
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
