import React, { useEffect, useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { AppSettings, Decharge } from '../types/domain';
import { downloadDechargePdf, getDechargePdfBlobUrl } from '../services/pdfService';
import { formatDateTimeFr } from '../utils/formDefaults';

interface DechargePreviewModalProps {
  decharge: Decharge;
  settings: AppSettings;
  onClose: () => void;
  onPrinted?: (decharge: Decharge) => void;
}

export function DechargePreviewModal({
  decharge,
  settings,
  onClose,
  onPrinted,
}: DechargePreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    getDechargePdfBlobUrl(decharge, settings)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [decharge, settings]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadDechargePdf(decharge, settings);
      onPrinted?.(decharge);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    const iframe = document.getElementById('decharge-pdf-iframe') as HTMLIFrameElement | null;
    if (iframe?.contentWindow) {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      onPrinted?.(decharge);
    } else {
      window.print();
      onPrinted?.(decharge);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 truncate">
              Décharge {decharge.numero} · {decharge.beneficiaireNom}
            </h3>
            <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
              <span>{decharge.operationTitre}</span>
              <span aria-hidden="true">·</span>
              <span>Éditée le {formatDateTimeFr(decharge.dateEdition)}</span>
              {decharge.reprintCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Réimpressions : {decharge.reprintCount}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimer
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Génération…' : 'Télécharger PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’aperçu"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 p-4 overflow-auto">
          {loading ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              Préparation de l’aperçu PDF A4…
            </div>
          ) : blobUrl ? (
            <iframe
              id="decharge-pdf-iframe"
              title={`Aperçu décharge ${decharge.numero}`}
              src={blobUrl}
              className="w-full h-full bg-white border border-slate-200 rounded"
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded p-6 max-w-2xl mx-auto space-y-4 text-sm">
              <div className="font-semibold text-slate-900">
                {decharge.snapshot.dechargeConfig.titreDecharge}
              </div>
              <p className="text-slate-600">
                Bénéficiaire : {decharge.snapshot.beneficiaire.nomComplet} (
                {decharge.snapshot.beneficiaire.matricule})
              </p>
              <p className="text-xs text-slate-500">
                Utilisez le bouton « Télécharger PDF » pour obtenir le document A4 complet.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
