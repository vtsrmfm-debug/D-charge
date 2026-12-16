import React, { useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import {
  CustomFieldDef,
  DechargeConfig,
  InventoryItem,
  ModeGestion,
  StatutOperation,
  TableColumnDef,
} from '../types/domain';
import {
  OPERATION_CATEGORIES,
  buildDefaultFormTemplate,
} from '../utils/formDefaults';
import { CreateOperationInput } from '../services/firestoreService';
import { FormCustomizerPanel } from './FormCustomizerPanel';

interface NewOperationViewProps {
  inventoryItems: InventoryItem[];
  onCreate: (input: CreateOperationInput) => Promise<string>;
  onCancel: () => void;
}

export function NewOperationView({
  inventoryItems,
  onCreate,
  onCancel,
}: NewOperationViewProps) {
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [categorie, setCategorie] = useState(OPERATION_CATEGORIES[0]);
  const [modeGestion, setModeGestion] = useState<ModeGestion>('stock');
  const [statut, setStatut] = useState<StatutOperation>('active');
  const [dateDebut, setDateDebut] = useState(new Date().toISOString().slice(0, 10));
  const [uniteMesure, setUniteMesure] = useState('Unité');
  const [quantiteInitiale, setQuantiteInitiale] = useState(0);
  const [infosComplementaires, setInfosComplementaires] = useState('');
  const [requireUniqueDocRef, setRequireUniqueDocRef] = useState(false);

  const [initialStocks, setInitialStocks] = useState<
    CreateOperationInput['initialStocks']
  >([
    {
      inventoryItemId: '',
      designation: '',
      reference: '',
      unite: 'Unité',
      quantiteInitiale: 0,
      seuilAlerte: 5,
    },
  ]);

  const [initialAssets, setInitialAssets] = useState<
    CreateOperationInput['initialAssets']
  >([
    {
      inventoryItemId: '',
      designation: '',
      reference: '',
      numeroSerie: '',
      etatActuel: 'Bon état',
    },
  ]);

  const [showCustomFormStep, setShowCustomFormStep] = useState(false);
  const [customTemplate, setCustomTemplate] = useState<{
    fields: CustomFieldDef[];
    tableColumns: TableColumnDef[];
    dechargeConfig: DechargeConfig;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleModeChange = (nextMode: ModeGestion) => {
    setModeGestion(nextMode);
    setCustomTemplate(null);
    if (nextMode === 'remise_simple' && categorie.toLowerCase().includes('attestation')) {
      setRequireUniqueDocRef(true);
    }
  };

  const addStockLine = () => {
    setInitialStocks((prev) => [
      ...prev,
      {
        inventoryItemId: '',
        designation: '',
        reference: '',
        unite: uniteMesure || 'Unité',
        quantiteInitiale: 0,
        seuilAlerte: 5,
      },
    ]);
  };

  const addAssetLine = () => {
    setInitialAssets((prev) => [
      ...prev,
      {
        inventoryItemId: '',
        designation: '',
        reference: '',
        numeroSerie: '',
        etatActuel: 'Bon état',
      },
    ]);
  };

  const pickCatalogForStock = (idx: number, itemId: string) => {
    const found = inventoryItems.find((i) => i.id === itemId);
    if (!found) return;
    setInitialStocks((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              inventoryItemId: found.id,
              designation: found.designation,
              reference: found.reference,
              unite: found.uniteMesure,
            }
          : row,
      ),
    );
  };

  const pickCatalogForAsset = (idx: number, itemId: string) => {
    const found = inventoryItems.find((i) => i.id === itemId);
    if (!found) return;
    setInitialAssets((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              inventoryItemId: found.id,
              designation: found.designation,
              reference: found.reference || `REF-${idx + 1}`,
            }
          : row,
      ),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!titre.trim()) {
      setErrorMsg("Le titre de l'opération est obligatoire.");
      return;
    }

    const validStocks = initialStocks.filter((s) => s.designation.trim() !== '');
    const validAssets = initialAssets.filter((a) => a.designation.trim() !== '');

    if (modeGestion === 'stock' && validStocks.length === 0) {
      setErrorMsg(
        'En mode Gestion de stock, ajoutez au moins un article (avec sa quantité initiale).',
      );
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        titre: titre.trim(),
        description: description.trim(),
        categorie,
        modeGestion,
        statut,
        dateDebut,
        uniteMesure: uniteMesure.trim() || 'Unité',
        quantiteInitiale,
        infosComplementaires: infosComplementaires.trim(),
        requireUniqueDocRef,
        initialStocks: validStocks,
        initialAssets: validAssets,
        customTemplate: customTemplate || undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la création.');
    } finally {
      setSubmitting(false);
    }
  };

  const currentDefaultTemplate =
    customTemplate || buildDefaultFormTemplate(modeGestion, categorie);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            title="Retour"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Nouvelle opération principale
            </h1>
            <p className="text-sm text-slate-500">
              Créez le dossier principal une seule fois, puis enregistrez toutes les transactions
              successives à l’intérieur.
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-sm text-[#DC2626]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identification */}
        <div className="bg-white border border-slate-200 rounded-md p-6 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">
            1. Définition de l’opération principale
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Titre de l’opération *
              </label>
              <input
                type="text"
                required
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder="Ex. Distribution des équipements de sécurité – 2027"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Catégorie</label>
              <select
                value={categorie}
                onChange={(e) => setCategorie(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A5F]"
              >
                {OPERATION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date de début
                </label>
                <input
                  type="date"
                  required
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Statut initial
                </label>
                <select
                  value={statut}
                  onChange={(e) => setStatut(e.target.value as StatutOperation)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A5F]"
                >
                  <option value="active">Active</option>
                  <option value="brouillon">Brouillon</option>
                </select>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Objet administratif, périmètre ou bénéficiaires visés…"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>
        </div>

        {/* Mode de gestion */}
        <div className="bg-white border border-slate-200 rounded-md p-6 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">
            2. Mode de gestion et dotation initiale
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(
              [
                {
                  id: 'stock' as const,
                  title: 'A. Gestion de stock',
                  desc: 'Pour les biens distribués à partir d’une quantité initiale (EPI, fournitures, attestations, cadeaux).',
                },
                {
                  id: 'pret_restitution' as const,
                  title: 'B. Remise et restitution',
                  desc: 'Pour les biens prêtés temporairement puis récupérés (clés, matériel informatique, accessoires réutilisables).',
                },
                {
                  id: 'remise_simple' as const,
                  title: 'C. Remise simple',
                  desc: 'Pour les remises ne nécessitant ni gestion de stock ni restitution (dossier, attestation individuelle).',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeChange(opt.id)}
                className={`text-left p-4 rounded-md border transition-colors ${
                  modeGestion === opt.id
                    ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900">{opt.title}</div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{opt.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unité de mesure par défaut
              </label>
              <input
                type="text"
                value={uniteMesure}
                onChange={(e) => setUniteMesure(e.target.value)}
                placeholder="Unité, Paire, Boîte, Document…"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            {modeGestion === 'remise_simple' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Volume estimé (facultatif)
                </label>
                <input
                  type="number"
                  min={0}
                  value={quantiteInitiale}
                  onChange={(e) => setQuantiteInitiale(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            )}

            <div className="md:col-span-2 flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireUniqueDocRef}
                  onChange={(e) => setRequireUniqueDocRef(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Empêcher la remise en double d’un même document identifié par une référence unique
              </label>
            </div>
          </div>

          {/* Initial stocks (Mode A) */}
          {modeGestion === 'stock' && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    Articles et quantités initiales de l’opération
                  </div>
                  <div className="text-xs text-slate-500">
                    Vous pouvez gérer un seul article ou plusieurs articles différents dans la même
                    opération.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addStockLine}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter un article
                </button>
              </div>

              <div className="space-y-2.5">
                {initialStocks.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-md items-end"
                  >
                    {inventoryItems.length > 0 && (
                      <div className="md:col-span-3">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Depuis le catalogue (facultatif)
                        </label>
                        <select
                          value={row.inventoryItemId || ''}
                          onChange={(e) => pickCatalogForStock(idx, e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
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
                    <div className={inventoryItems.length > 0 ? 'md:col-span-3' : 'md:col-span-4'}>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Désignation *
                      </label>
                      <input
                        type="text"
                        value={row.designation}
                        onChange={(e) =>
                          setInitialStocks((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, designation: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="Ex. Casque de sécurité"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">Référence</label>
                      <input
                        type="text"
                        value={row.reference}
                        onChange={(e) =>
                          setInitialStocks((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, reference: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="Réf."
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Stock initial *
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={row.quantiteInitiale}
                        onChange={(e) =>
                          setInitialStocks((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, quantiteInitiale: Math.max(0, Number(e.target.value)) }
                                : r,
                            ),
                          )
                        }
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white font-mono"
                      />
                    </div>
                    <div className="md:col-span-1">
                      <label className="block text-[11px] text-slate-500 mb-1">Unité</label>
                      <input
                        type="text"
                        value={row.unite}
                        onChange={(e) =>
                          setInitialStocks((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, unite: e.target.value } : r)),
                          )
                        }
                        className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setInitialStocks((prev) =>
                            prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev,
                          )
                        }
                        disabled={initialStocks.length <= 1}
                        className="p-2 text-slate-400 hover:text-[#DC2626] disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Initial reusable assets (Mode B) */}
          {modeGestion === 'pret_restitution' && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-800">
                    Biens réutilisables enregistrés au départ (facultatif, extensible ensuite)
                  </div>
                  <div className="text-xs text-slate-500">
                    Identifiez chaque bien individuellement (clé, ordinateur, appareil…) pour suivre
                    son détenteur et sa restitution.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addAssetLine}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter un bien
                </button>
              </div>

              <div className="space-y-2.5">
                {initialAssets.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-md items-end"
                  >
                    {inventoryItems.length > 0 && (
                      <div className="md:col-span-3">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Catalogue (facultatif)
                        </label>
                        <select
                          value={row.inventoryItemId || ''}
                          onChange={(e) => pickCatalogForAsset(idx, e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                        >
                          <option value="">Saisie libre…</option>
                          {inventoryItems.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.designation}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className={inventoryItems.length > 0 ? 'md:col-span-3' : 'md:col-span-4'}>
                      <label className="block text-[11px] text-slate-500 mb-1">Désignation</label>
                      <input
                        type="text"
                        value={row.designation}
                        onChange={(e) =>
                          setInitialAssets((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, designation: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="Ex. Jeu de clés Bureau 104"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Référence / Code
                      </label>
                      <input
                        type="text"
                        value={row.reference}
                        onChange={(e) =>
                          setInitialAssets((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, reference: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="Ex. CLE-104"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[11px] text-slate-500 mb-1">N° Série</label>
                      <input
                        type="text"
                        value={row.numeroSerie}
                        onChange={(e) =>
                          setInitialAssets((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, numeroSerie: e.target.value } : r,
                            ),
                          )
                        }
                        placeholder="Facultatif"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setInitialAssets((prev) =>
                            prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev,
                          )
                        }
                        disabled={initialAssets.length <= 1}
                        className="p-2 text-slate-400 hover:text-[#DC2626] disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Informations complémentaires
            </label>
            <textarea
              rows={2}
              value={infosComplementaires}
              onChange={(e) => setInfosComplementaires(e.target.value)}
              placeholder="Notes de procédure, consignes particulières…"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>
        </div>

        {/* Optional immediate form customization */}
        <div className="bg-white border border-slate-200 rounded-md p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                3. Formulaire personnalisé & modèle de décharge PDF
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Un modèle adapté au mode choisi est prêt par défaut. Vous pouvez le personnaliser
                dès maintenant ou à tout moment depuis les paramètres de l’opération.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomFormStep((s) => !s)}
              className="px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              {showCustomFormStep ? 'Masquer l’éditeur' : 'Personnaliser le formulaire'}
            </button>
          </div>

          {showCustomFormStep && (
            <div className="pt-4 border-t border-slate-200">
              <FormCustomizerPanel
                isCreationMode
                fields={currentDefaultTemplate.fields}
                tableColumns={currentDefaultTemplate.tableColumns}
                dechargeConfig={currentDefaultTemplate.dechargeConfig}
                onSave={async (f, c, d) => {
                  setCustomTemplate({ fields: f, tableColumns: c, dechargeConfig: d });
                }}
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60"
          >
            {submitting ? 'Création en cours…' : 'Créer l’opération principale'}
          </button>
        </div>
      </form>
    </div>
  );
}
