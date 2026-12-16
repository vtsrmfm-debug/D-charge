import React, { useEffect, useState } from 'react';
import { Cloud, Download, FileSpreadsheet, HardDrive, Save, Upload } from 'lucide-react';
import { AppSettings } from '../types/domain';
import { WorkspaceData } from '../services/firestoreService';

interface ParametresViewProps {
  settings: AppSettings;
  workspaceData: WorkspaceData;
  storageMode: 'local' | 'cloud';
  userEmail?: string | null;
  onEnableCloud: () => Promise<void>;
  onSwitchToLocal: () => void;
  onSaveSettings: (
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
  ) => Promise<void>;
}

export function ParametresView({
  settings,
  workspaceData,
  storageMode,
  userEmail,
  onEnableCloud,
  onSwitchToLocal,
  onSaveSettings,
}: ParametresViewProps) {
  const [form, setForm] = useState({
    nomSociete: settings.nomSociete,
    directionProvinciale: settings.directionProvinciale,
    gestionnaireNom: settings.gestionnaireNom,
    gestionnaireQualite: settings.gestionnaireQualite,
    adresse: settings.adresse || '',
    prefixeDecharge: settings.prefixeDecharge,
    mentionStandard: settings.mentionStandard || '',
    logoDataUrl: settings.logoDataUrl || '',
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [logoError, setLogoError] = useState('');

  useEffect(() => {
    setForm({
      nomSociete: settings.nomSociete,
      directionProvinciale: settings.directionProvinciale,
      gestionnaireNom: settings.gestionnaireNom,
      gestionnaireQualite: settings.gestionnaireQualite,
      adresse: settings.adresse || '',
      prefixeDecharge: settings.prefixeDecharge,
      mentionStandard: settings.mentionStandard || '',
      logoDataUrl: settings.logoDataUrl || '',
    });
  }, [settings]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize cleanly onto a compact canvas so it stays well within Firestore string limit
        const canvas = document.createElement('canvas');
        const maxDim = 220;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        if (dataUrl.length > 110000) {
          setLogoError('Image trop volumineuse après compression.');
          return;
        }
        setForm((f) => ({ ...f, logoDataUrl: dataUrl }));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(form);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const downloadJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      ...workspaceData,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sauvegarde_registre_provincial_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadTransactionsCsv = () => {
    const headers = [
      'Numero',
      'Date',
      'Operation',
      'Mouvement',
      'Beneficiaire',
      'Matricule',
      'Quantite_Totale',
      'Statut',
      'Decharge',
    ];
    const rows = workspaceData.transactions.map((tx) => [
      tx.numero,
      tx.dateTransaction,
      tx.operationTitre,
      tx.typeMouvement,
      tx.beneficiaireSnapshot.nomComplet,
      tx.beneficiaireSnapshot.matricule,
      String(tx.totalQuantite),
      tx.statut,
      tx.dechargeNumero || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
      .join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions_registre_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Paramètres & Sauvegardes</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configurez l’identité administrative affichée sur vos décharges PDF et exportez vos
          sauvegardes complètes.
        </p>
      </div>

      {savedNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-[#16A34A] font-medium">
          Paramètres administratifs enregistrés.
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-md p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Identité de la Direction Provinciale & du Gestionnaire
          </h2>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nom de la société / Administration *
            </label>
            <input
              type="text"
              required
              value={form.nomSociete}
              onChange={(e) => setForm((f) => ({ ...f, nomSociete: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Direction Provinciale *
            </label>
            <input
              type="text"
              required
              value={form.directionProvinciale}
              onChange={(e) =>
                setForm((f) => ({ ...f, directionProvinciale: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nom du gestionnaire responsable *
            </label>
            <input
              type="text"
              required
              value={form.gestionnaireNom}
              onChange={(e) => setForm((f) => ({ ...f, gestionnaireNom: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Qualité / Fonction du gestionnaire *
            </label>
            <input
              type="text"
              required
              value={form.gestionnaireQualite}
              onChange={(e) =>
                setForm((f) => ({ ...f, gestionnaireQualite: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Adresse</label>
            <input
              type="text"
              value={form.adresse}
              onChange={(e) => setForm((f) => ({ ...f, adresse: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Préfixe de numérotation des décharges
            </label>
            <input
              type="text"
              required
              maxLength={12}
              value={form.prefixeDecharge}
              onChange={(e) =>
                setForm((f) => ({ ...f, prefixeDecharge: e.target.value.toUpperCase() }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mention de pied de page des décharges PDF
            </label>
            <input
              type="text"
              value={form.mentionStandard}
              onChange={(e) => setForm((f) => ({ ...f, mentionStandard: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="md:col-span-2 pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-4">
            <img
              src={
                form.logoDataUrl ||
                '/src/assets/images/institutional_seal_emblem_1797449634635.jpg'
              }
              alt="Logo administratif"
              referrerPolicy="no-referrer"
              className="w-16 h-16 object-contain border border-slate-200 rounded bg-white p-1"
            />
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-800">
                Logo officiel affiché sur les décharges PDF
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Importer un logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                {form.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, logoDataUrl: '' }))}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Rétablir l’emblème par défaut
                  </button>
                )}
              </div>
              {logoError && <div className="text-xs text-[#DC2626]">{logoError}</div>}
            </div>
          </div>
        </div>
      </form>

      {/* Mode d'enregistrement */}
      <div className="bg-white border border-slate-200 rounded-md p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Mode d’enregistrement des données
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {storageMode === 'cloud'
                ? `Synchronisation Cloud Firestore active avec le compte ${userEmail || ''}.`
                : 'Mode local actif : accès direct sans compte, persistant sur cet appareil.'}
            </p>
          </div>
          {storageMode === 'local' ? (
            <button
              type="button"
              onClick={onEnableCloud}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5" />
              Connecter un compte Google (Cloud)
            </button>
          ) : (
            <button
              type="button"
              onClick={onSwitchToLocal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <HardDrive className="w-3.5 h-3.5" />
              Revenir en mode local (sans compte)
            </button>
          )}
        </div>
      </div>

      {/* Exportation et sauvegarde */}
      <div className="bg-white border border-slate-200 rounded-md p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Exportation et sauvegarde des données
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Téléchargez une archive complète de votre base (opérations, transactions,
            bénéficiaires, stocks, décharges et journal d’audit) ou exportez les transactions au
            format tableur CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={downloadJsonBackup}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
          >
            <Download className="w-3.5 h-3.5" />
            Sauvegarde complète (JSON)
          </button>
          <button
            type="button"
            onClick={downloadTransactionsCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Exporter les transactions (CSV / Excel)
          </button>
        </div>
      </div>
    </div>
  );
}
