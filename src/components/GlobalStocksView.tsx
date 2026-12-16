import React, { useMemo, useState } from 'react';
import { AlertTriangle, Search } from 'lucide-react';
import {
  InventoryMovement,
  Operation,
  OperationStock,
  ReusableAsset,
} from '../types/domain';
import { AssetStatusLabel } from './StatusText';
import { computeDurationDays, formatDateTimeFr } from '../utils/formDefaults';

interface GlobalStocksViewProps {
  operations: Operation[];
  stocks: OperationStock[];
  reusableAssets: ReusableAsset[];
  movements: InventoryMovement[];
  onOpenOperation: (opId: string) => void;
}

export function GlobalStocksView({
  operations,
  stocks,
  reusableAssets,
  movements,
  onOpenOperation,
}: GlobalStocksViewProps) {
  const [tab, setTab] = useState<'stocks' | 'assets' | 'movements'>('stocks');
  const [search, setSearch] = useState('');

  const opById = useMemo(
    () => new Map(operations.map((o) => [o.id, o])),
    [operations],
  );

  const filteredStocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return stocks;
    return stocks.filter((s) => {
      const op = opById.get(s.operationId);
      return (
        s.designation.toLowerCase().includes(q) ||
        (s.reference || '').toLowerCase().includes(q) ||
        (op?.titre || '').toLowerCase().includes(q)
      );
    });
  }, [stocks, search, opById]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reusableAssets;
    return reusableAssets.filter((a) => {
      const op = opById.get(a.operationId);
      return (
        a.designation.toLowerCase().includes(q) ||
        a.reference.toLowerCase().includes(q) ||
        (a.currentBeneficiaireNom || '').toLowerCase().includes(q) ||
        (op?.titre || '').toLowerCase().includes(q)
      );
    });
  }, [reusableAssets, search, opById]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Stocks & équipements réutilisables
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chaque opération gère son stock indépendamment. Consultez ici l’état consolidé de
            toutes les dotations et des biens prêtés.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
          <button
            type="button"
            onClick={() => setTab('stocks')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'stocks'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stocks par opération ({stocks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('assets')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'assets'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Biens réutilisables ({reusableAssets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('movements')}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
              tab === 'movements'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mouvements ({movements.length})
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-md p-3.5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer par article, référence, opération ou détenteur…"
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md"
          />
        </div>
      </div>

      {tab === 'stocks' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          {filteredStocks.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucune ligne de stock enregistrée.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Article</th>
                    <th className="py-2.5 px-4">Opération principale</th>
                    <th className="py-2.5 px-4 text-right">Initial</th>
                    <th className="py-2.5 px-4 text-right">Entrées</th>
                    <th className="py-2.5 px-4 text-right">Sorties</th>
                    <th className="py-2.5 px-4 text-right">Retours</th>
                    <th className="py-2.5 px-4 text-right">Disponible</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredStocks.map((st) => {
                    const op = opById.get(st.operationId);
                    const isLow = st.quantiteDisponible <= (st.seuilAlerte || 5);
                    return (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{st.designation}</div>
                          {st.reference && (
                            <div className="text-xs font-mono text-slate-500">{st.reference}</div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onOpenOperation(st.operationId)}
                            className="text-xs font-medium text-[#1E3A5F] hover:underline text-left"
                          >
                            {op?.titre || st.operationId}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {st.quantiteInitiale}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#16A34A] tabular-nums">
                          +{st.quantiteEntree}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {st.quantiteDistribuee}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                          {st.quantiteRetournee}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isLow ? 'text-[#D97706]' : 'text-[#1E3A5F]'
                            }`}
                          >
                            {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                            {st.quantiteDisponible} {st.unite}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'assets' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          {filteredAssets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucun équipement réutilisable enregistré.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Équipement</th>
                    <th className="py-2.5 px-4">Opération</th>
                    <th className="py-2.5 px-4">Statut</th>
                    <th className="py-2.5 px-4">Détenteur actuel</th>
                    <th className="py-2.5 px-4">Durée de détention</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredAssets.map((a) => {
                    const op = opById.get(a.operationId);
                    return (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{a.designation}</div>
                          <div className="text-xs font-mono text-slate-500">{a.reference}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {op?.titre || a.operationId}
                        </td>
                        <td className="py-3 px-4">
                          <AssetStatusLabel statut={a.statut} />
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-800">
                          {a.statut === 'prete' ? a.currentBeneficiaireNom : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {a.statut === 'prete' ? computeDurationDays(a.dateRemise) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenOperation(a.operationId)}
                            className="text-xs font-medium text-[#1E3A5F] hover:underline"
                          >
                            Gérer
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'movements' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          {movements.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucun mouvement de stock enregistré.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Opération</th>
                    <th className="py-2.5 px-4">Article</th>
                    <th className="py-2.5 px-4">Mouvement</th>
                    <th className="py-2.5 px-4 text-right">Qté</th>
                    <th className="py-2.5 px-4 text-right">Avant → Après</th>
                    <th className="py-2.5 px-4">Motif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {movements.map((mv) => (
                    <tr key={mv.id}>
                      <td className="py-2.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTimeFr(mv.dateMouvement)}
                      </td>
                      <td className="py-2.5 px-4 text-[#1E3A5F]">
                        {opById.get(mv.operationId)?.titre || mv.operationId}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{mv.designation}</td>
                      <td className="py-2.5 px-4 capitalize">{mv.typeMouvement}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {mv.quantite}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {mv.stockAvant} → {mv.stockApres}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{mv.motif}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
