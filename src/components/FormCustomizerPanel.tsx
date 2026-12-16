import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import {
  CustomFieldDef,
  CustomFieldType,
  DechargeConfig,
  TableColumnDef,
} from '../types/domain';
import { CUSTOM_FIELD_TYPE_LABELS } from '../utils/formDefaults';

interface FormCustomizerPanelProps {
  version?: number;
  fields: CustomFieldDef[];
  tableColumns: TableColumnDef[];
  dechargeConfig: DechargeConfig;
  onSave: (
    fields: CustomFieldDef[],
    tableColumns: TableColumnDef[],
    dechargeConfig: DechargeConfig,
  ) => Promise<void>;
  saving?: boolean;
  isCreationMode?: boolean;
}

const ALL_FIELD_TYPES = Object.keys(CUSTOM_FIELD_TYPE_LABELS) as CustomFieldType[];

export function FormCustomizerPanel({
  version,
  fields: initialFields,
  tableColumns: initialColumns,
  dechargeConfig: initialDechargeConfig,
  onSave,
  saving = false,
  isCreationMode = false,
}: FormCustomizerPanelProps) {
  const [fields, setFields] = useState<CustomFieldDef[]>(initialFields);
  const [columns, setColumns] = useState<TableColumnDef[]>(initialColumns);
  const [dechargeCfg, setDechargeCfg] = useState<DechargeConfig>(initialDechargeConfig);
  const [savedNotice, setSavedNotice] = useState(false);

  const addField = () => {
    const id = `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    setFields((prev) => [
      ...prev,
      {
        id,
        label: 'Nouveau champ',
        type: 'texte_simple',
        required: false,
        showInDecharge: true,
        placeholder: '',
        options: [],
      },
    ]);
  };

  const updateField = (idx: number, patch: Partial<CustomFieldDef>) => {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= fields.length) return;
    const copy = [...fields];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    setFields(copy);
  };

  const removeField = (idx: number) => {
    setFields((prev) => prev.filter((_, i) => i !== idx));
  };

  const addColumn = () => {
    const id = `col_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    setColumns((prev) => [
      ...prev,
      {
        id,
        label: 'Nouvelle colonne',
        type: 'texte',
        required: false,
        showInDecharge: true,
        options: [],
      },
    ]);
  };

  const updateColumn = (idx: number, patch: Partial<TableColumnDef>) => {
    setColumns((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const moveColumn = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= columns.length) return;
    const copy = [...columns];
    const [removed] = copy.splice(idx, 1);
    copy.splice(target, 0, removed);
    setColumns(copy);
  };

  const removeColumn = (idx: number) => {
    // Keep core designation column if user has only 1 column
    if (columns.length <= 1) return;
    setColumns((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    await onSave(fields, columns, dechargeCfg);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="space-y-8">
      <div className="bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-slate-900">
            Modèle de formulaire et de décharge {version ? `· Version ${version}` : ''}
          </div>
          <p className="text-xs text-slate-600">
            Toute modification s’applique uniquement aux futures transactions. Les transactions
            déjà validées et leurs décharges conservent intacte la structure utilisée lors de leur
            validation.
          </p>
        </div>
        {!isCreationMode && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Enregistrement…' : 'Enregistrer le modèle'}
          </button>
        )}
      </div>

      {savedNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-[#16A34A] font-medium">
          Modèle de formulaire mis à jour pour les futures transactions.
        </div>
      )}

      {/* Section 1: Champs complémentaires du formulaire */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              1. Champs personnalisés du formulaire de transaction
            </h4>
            <p className="text-xs text-slate-500">
              Ajoutez, renommez, réordonnez ou rendez obligatoires les champs propres à cette
              opération (16 types disponibles).
            </p>
          </div>
          <button
            type="button"
            onClick={addField}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter un champ
          </button>
        </div>

        {fields.length === 0 ? (
          <div className="p-5 border border-dashed border-slate-300 rounded-md text-center text-xs text-slate-500">
            Aucun champ complémentaire configuré. Cliquez sur « Ajouter un champ » si cette
            opération nécessite des informations spécifiques.
          </div>
        ) : (
          <div className="border border-slate-200 rounded-md divide-y divide-slate-200 bg-white">
            {fields.map((fld, idx) => (
              <div key={fld.id} className="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-4">
                  <label className="block text-xs text-slate-500 mb-1">Intitulé du champ</label>
                  <input
                    type="text"
                    value={fld.label}
                    onChange={(e) => updateField(idx, { label: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs text-slate-500 mb-1">Type de champ</label>
                  <select
                    value={fld.type}
                    onChange={(e) =>
                      updateField(idx, { type: e.target.value as CustomFieldType })
                    }
                    className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:border-[#1E3A5F]"
                  >
                    {ALL_FIELD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {CUSTOM_FIELD_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  {fld.type === 'liste_deroulante' ? (
                    <>
                      <label className="block text-xs text-slate-500 mb-1">
                        Options (séparées par virgule)
                      </label>
                      <input
                        type="text"
                        value={(fld.options || []).join(', ')}
                        onChange={(e) =>
                          updateField(idx, {
                            options: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Option 1, Option 2"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </>
                  ) : (
                    <>
                      <label className="block text-xs text-slate-500 mb-1">Aide à la saisie</label>
                      <input
                        type="text"
                        value={fld.placeholder || ''}
                        onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                        placeholder="Texte indicatif…"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </>
                  )}
                </div>
                <div className="md:col-span-2 flex flex-col gap-1.5 pt-1">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fld.required}
                      onChange={(e) => updateField(idx, { required: e.target.checked })}
                      className="rounded border-slate-300"
                    />
                    Obligatoire
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fld.showInDecharge}
                      onChange={(e) => updateField(idx, { showInDecharge: e.target.checked })}
                      className="rounded border-slate-300"
                    />
                    Sur PDF
                  </label>
                  <div className="flex items-center gap-1 pt-1">
                    <button
                      type="button"
                      onClick={() => moveField(idx, -1)}
                      disabled={idx === 0}
                      title="Monter"
                      className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveField(idx, 1)}
                      disabled={idx === fields.length - 1}
                      title="Descendre"
                      className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeField(idx)}
                      title="Supprimer le champ"
                      className="p-1 text-slate-400 hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Colonnes dynamiques du tableau d'articles */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              2. Colonnes du tableau dynamique des éléments
            </h4>
            <p className="text-xs text-slate-500">
              Personnalisez les intitulés et les colonnes affichées lors de la saisie et dans la
              décharge PDF.
            </p>
          </div>
          <button
            type="button"
            onClick={addColumn}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter une colonne
          </button>
        </div>

        <div className="border border-slate-200 rounded-md divide-y divide-slate-200 bg-white">
          {columns.map((col, idx) => (
            <div key={col.id} className="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-4">
                <label className="block text-xs text-slate-500 mb-1">Intitulé de la colonne</label>
                <input
                  type="text"
                  value={col.label}
                  onChange={(e) => updateColumn(idx, { label: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-slate-500 mb-1">Nature de donnée</label>
                <select
                  value={col.type}
                  onChange={(e) =>
                    updateColumn(idx, { type: e.target.value as TableColumnDef['type'] })
                  }
                  disabled={['col_designation', 'col_quantite'].includes(col.id)}
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white disabled:bg-slate-50 focus:outline-none focus:border-[#1E3A5F]"
                >
                  <option value="texte">Texte</option>
                  <option value="reference">Référence</option>
                  <option value="nombre">Nombre / Quantité</option>
                  <option value="date">Date</option>
                  <option value="etat">État</option>
                  <option value="liste">Liste d’options</option>
                  <option value="observation">Observation</option>
                </select>
              </div>
              <div className="md:col-span-3">
                {col.type === 'liste' ? (
                  <>
                    <label className="block text-xs text-slate-500 mb-1">
                      Choix (virgule)
                    </label>
                    <input
                      type="text"
                      value={(col.options || []).join(', ')}
                      onChange={(e) =>
                        updateColumn(idx, {
                          options: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </>
                ) : (
                  <div className="text-xs text-slate-400 pt-4">
                    {col.id.startsWith('col_') && ['col_designation', 'col_quantite', 'col_reference', 'col_etat', 'col_observation'].includes(col.id)
                      ? 'Colonne standard'
                      : 'Colonne personnalisée'}
                  </div>
                )}
              </div>
              <div className="md:col-span-2 flex items-center justify-between gap-2 pt-3 md:pt-0">
                <div className="space-y-1">
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={col.required}
                      onChange={(e) => updateColumn(idx, { required: e.target.checked })}
                      className="rounded border-slate-300"
                    />
                    Requis
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={col.showInDecharge}
                      onChange={(e) => updateColumn(idx, { showInDecharge: e.target.checked })}
                      className="rounded border-slate-300"
                    />
                    Sur PDF
                  </label>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveColumn(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveColumn(idx, 1)}
                    disabled={idx === columns.length - 1}
                    className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeColumn(idx)}
                    disabled={col.id === 'col_designation'}
                    title={
                      col.id === 'col_designation'
                        ? 'La colonne Désignation est requise'
                        : 'Supprimer la colonne'
                    }
                    className="p-1 text-slate-400 hover:text-[#DC2626] disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Personnalisation de la décharge PDF */}
      <div className="space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">
            3. Modèle de la décharge PDF associée
          </h4>
          <p className="text-xs text-slate-500">
            Configurez les mentions administratives et les informations du bénéficiaire affichées
            sur les décharges générées pour cette opération.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Titre de la décharge
              </label>
              <input
                type="text"
                value={dechargeCfg.titreDecharge}
                onChange={(e) =>
                  setDechargeCfg((c) => ({ ...c, titreDecharge: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mention de réception
              </label>
              <input
                type="text"
                value={dechargeCfg.mentionReception}
                onChange={(e) =>
                  setDechargeCfg((c) => ({ ...c, mentionReception: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Texte d’introduction (remise)
              </label>
              <textarea
                rows={2}
                value={dechargeCfg.texteIntroduction}
                onChange={(e) =>
                  setDechargeCfg((c) => ({ ...c, texteIntroduction: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mention de restitution
              </label>
              <textarea
                rows={2}
                value={dechargeCfg.mentionRestitution}
                onChange={(e) =>
                  setDechargeCfg((c) => ({ ...c, mentionRestitution: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-700 mb-2">
              Éléments visibles sur la décharge PDF :
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {(
                [
                  ['afficherLogo', 'Logo société'],
                  ['afficherMatricule', 'Matricule'],
                  ['afficherCIN', 'CIN'],
                  ['afficherFonction', 'Fonction'],
                  ['afficherService', 'Service / Agence'],
                  ['afficherDirection', 'Direction'],
                  ['afficherObservations', 'Observations'],
                  ['afficherSignatureBeneficiaire', 'Signature bénéficiaire'],
                  ['afficherSignatureGestionnaire', 'Visa gestionnaire'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={dechargeCfg[key]}
                    onChange={(e) =>
                      setDechargeCfg((c) => ({ ...c, [key]: e.target.checked }))
                    }
                    className="rounded border-slate-300"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isCreationMode && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <Save className="w-3.5 h-3.5" />
            Appliquer cette configuration au modèle initial
          </button>
        </div>
      )}
    </div>
  );
}
