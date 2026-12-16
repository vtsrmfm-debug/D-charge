import React, { useMemo, useState } from 'react';
import { Download, Eye, Search } from 'lucide-react';
import { AppSettings, Decharge } from '../types/domain';
import { mouvementLabel } from './StatusText';
import { formatDateTimeFr } from '../utils/formDefaults';
import { downloadDechargePdf } from '../services/pdfService';

interface DechargesArchiveViewProps {
  decharges: Decharge[];
  settings: AppSettings;
  onPreview: (d: Decharge) => void;
  onOpenOperation: (opId: string) => void;
}

export function DechargesArchiveView({
  decharges,
  settings,
  onPreview,
  onOpenOperation,
}: DechargesArchiveViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return decharges.filter((d) => {
      if (typeFilter !== 'all' && d.typeDecharge !== typeFilter) return false;
      if (!q) return true;
      return (
        d.numero.toLowerCase().includes(q) ||
        d.beneficiaireNom.toLowerCase().includes(q) ||
        (d.beneficiaireMatricule || '').toLowerCase().includes(q) ||
        d.operationTitre.toLowerCase().includes(q)
      );
    });
  }, [decharges, search, typeFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Décharges PDF archivées</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Consultez, téléchargez et réimprimez n’importe quelle décharge historique avec son
          contenu figé au moment de la validation.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-md p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par N° décharge, bénéficiaire, matricule ou opération…"
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
        >
          <option value="all">Tous les types</option>
          <option value="remise">Décharges de remise</option>
          <option value="restitution">Décharges de restitution</option>
          <option value="echange">Décharges d’échange</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aucune décharge PDF archivée pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">N° Décharge</th>
                  <th className="py-2.5 px-4">Date d’édition</th>
                  <th className="py-2.5 px-4">Opération principale</th>
                  <th className="py-2.5 px-4">Bénéficiaire</th>
                  <th className="py-2.5 px-4">Nature</th>
                  <th className="py-2.5 px-4 text-right">Réimp.</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {d.numero}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTimeFr(d.dateEdition)}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenOperation(d.operationId)}
                        className="text-xs font-medium text-[#1E3A5F] hover:underline text-left"
                      >
                        {d.operationTitre}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-medium text-slate-900">{d.beneficiaireNom}</div>
                      {d.beneficiaireMatricule && (
                        <div className="font-mono text-slate-500">{d.beneficiaireMatricule}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {mouvementLabel(d.typeDecharge)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {d.reprintCount}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPreview(d)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Aperçu / Imprimer
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadDechargePdf(d, settings)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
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
    </div>
  );
}
