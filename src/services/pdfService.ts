import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { AppSettings, Decharge } from '../types/domain';
import { formatDateTimeFr } from '../utils/formDefaults';

const DEFAULT_SEAL_URL = '/src/assets/images/institutional_seal_emblem_1797449634635.jpg';

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:image/')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function buildDechargePdfDoc(
  decharge: Decharge,
  settings: AppSettings,
): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const snap = decharge.snapshot;
  const cfg = snap.dechargeConfig;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  // Header background band
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, 12, contentWidth, 28, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, 12, contentWidth, 28, 'S');

  let textStartX = margin + 5;
  if (cfg.afficherLogo) {
    const logoUrl = settings.logoDataUrl || DEFAULT_SEAL_URL;
    const dataUrl = await loadImageAsDataUrl(logoUrl);
    if (dataUrl) {
      try {
        const format = dataUrl.includes('png') ? 'PNG' : 'JPEG';
        doc.addImage(dataUrl, format, margin + 4, 15, 22, 22);
        textStartX = margin + 30;
      } catch {
        // Ignore image decode errors silently
      }
    }
  }

  // Organization identity
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(settings.nomSociete || 'Administration Provinciale', textStartX, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(settings.directionProvinciale || 'Direction Provinciale', textStartX, 25.5);
  if (settings.adresse) {
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(settings.adresse, textStartX, 31);
  }

  // Right-side reference block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 95);
  doc.text(`N° ${snap.numero}`, pageWidth - margin - 4, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Transaction : ${snap.transactionNumero}`, pageWidth - margin - 4, 25.5, {
    align: 'right',
  });
  doc.text(`Date : ${formatDateTimeFr(snap.dateEdition)}`, pageWidth - margin - 4, 31, {
    align: 'right',
  });

  // Document Title
  let y = 49;
  doc.setFillColor(30, 58, 95);
  doc.rect(margin, y, contentWidth, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  const titleText =
    snap.typeDecharge === 'restitution'
      ? 'DÉCHARGE DE RESTITUTION'
      : cfg.titreDecharge || 'DÉCHARGE DE REMISE';
  doc.text(titleText.toUpperCase(), pageWidth / 2, y + 6.7, { align: 'center' });

  y += 16;

  // Operation info bar
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Opération principale :', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`${snap.operationTitre} (${snap.operationCode})`, margin + 38, y);

  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.text('Catégorie :', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.text(snap.operationCategorie || '—', margin + 22, y);

  const mouvementLabel =
    snap.typeDecharge === 'remise'
      ? 'Remise'
      : snap.typeDecharge === 'restitution'
        ? 'Restitution'
        : snap.typeDecharge === 'echange'
          ? 'Échange'
          : 'Dotation complémentaire';
  doc.setFont('helvetica', 'bold');
  doc.text('Nature du mouvement :', pageWidth / 2 + 5, y);
  doc.setFont('helvetica', 'normal');
  doc.text(mouvementLabel, pageWidth / 2 + 46, y);

  y += 7;

  // Beneficiary block
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, contentWidth, 26, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 58, 95);
  doc.text('IDENTITÉ DU BÉNÉFICIAIRE', margin + 4, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  const b = snap.beneficiaire;
  const col1X = margin + 4;
  const col2X = margin + contentWidth / 2 + 2;

  doc.text(`Nom & Prénom : ${b.nomComplet}`, col1X, y + 11.5);
  if (cfg.afficherMatricule) {
    doc.text(`Matricule : ${b.matricule || '—'}`, col2X, y + 11.5);
  }
  if (cfg.afficherFonction) {
    doc.text(`Fonction : ${b.fonction || '—'}`, col1X, y + 16.8);
  }
  if (cfg.afficherCIN) {
    doc.text(`CIN : ${b.cin || '—'}`, col2X, y + 16.8);
  }
  if (cfg.afficherService) {
    doc.text(
      `Service / Agence : ${[b.service, b.agence].filter(Boolean).join(' · ') || '—'}`,
      col1X,
      y + 22.1,
    );
  }
  if (cfg.afficherDirection) {
    doc.text(`Direction : ${b.direction || '—'}`, col2X, y + 22.1);
  }

  y += 32;

  // Custom fields (if any)
  if (snap.customFields && snap.customFields.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 58, 95);
    doc.text('INFORMATIONS COMPLÉMENTAIRES', margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    for (const cf of snap.customFields) {
      doc.text(`• ${cf.label} : ${cf.value}`, margin + 2, y);
      y += 4.8;
    }
    y += 2;
  }

  // Introductory legal text
  const intro =
    snap.typeDecharge === 'restitution'
      ? cfg.mentionRestitution || cfg.texteIntroduction
      : cfg.texteIntroduction;
  if (intro) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const splitIntro = doc.splitTextToSize(intro, contentWidth);
    doc.text(splitIntro, margin, y);
    y += splitIntro.length * 4.2 + 3;
  }

  // Items table
  const activeCols = (snap.tableColumns || []).filter((c) => c.showInDecharge);
  const head = [
    '#',
    ...(activeCols.length > 0
      ? activeCols.map((c) => c.label)
      : ['Désignation', 'Référence', 'Quantité', 'État', 'Observation']),
  ];

  const body = snap.items.map((item, idx) => {
    if (activeCols.length === 0) {
      return [
        String(idx + 1),
        item.designation,
        item.reference || '—',
        String(item.quantite),
        item.etat || '—',
        item.observation || '—',
      ];
    }
    return [
      String(idx + 1),
      ...activeCols.map((col) => {
        if (col.id === 'col_designation') return item.designation;
        if (col.id === 'col_reference') return item.reference || '—';
        if (col.id === 'col_quantite') return String(item.quantite);
        if (col.id === 'col_etat') return item.etat || '—';
        if (col.id === 'col_observation') return item.observation || '—';
        return String(item.customColumns?.[col.id] ?? '—');
      }),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [head],
    body,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 58, 95],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [15, 23, 42],
      cellPadding: 2.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 30;
  y = finalY + 7;

  // Observations & Reception mention
  if (cfg.afficherObservations && snap.observations) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Observations :', margin, y);
    doc.setFont('helvetica', 'normal');
    const obsLines = doc.splitTextToSize(snap.observations, contentWidth - 26);
    doc.text(obsLines, margin + 26, y);
    y += obsLines.length * 4.2 + 4;
  }

  if (snap.typeDecharge === 'restitution' && snap.recuperateurNom) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`Matériel récupéré par : ${snap.recuperateurNom}`, margin, y);
    y += 6;
  }

  const mention =
    snap.typeDecharge === 'restitution' ? cfg.mentionRestitution : cfg.mentionReception;
  if (mention) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const mLines = doc.splitTextToSize(mention, contentWidth);
    doc.text(mLines, margin, y);
    y += mLines.length * 4.2 + 6;
  }

  // Ensure signatures fit on current page or add page
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 52) {
    doc.addPage();
    y = 25;
  }

  // Signatures block
  const sigBoxWidth = (contentWidth - 10) / 2;
  const sigY = Math.max(y + 4, pageHeight - 62);

  if (cfg.afficherSignatureBeneficiaire) {
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, sigY, sigBoxWidth, 34, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Signature du Bénéficiaire', margin + sigBoxWidth / 2, sigY + 6, {
      align: 'center',
    });
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('(Précédée de la mention « Lu et approuvé »)', margin + sigBoxWidth / 2, sigY + 11, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.text(b.nomComplet, margin + sigBoxWidth / 2, sigY + 30, { align: 'center' });
  }

  if (cfg.afficherSignatureGestionnaire) {
    const rightX = margin + sigBoxWidth + 10;
    doc.setDrawColor(203, 213, 225);
    doc.rect(rightX, sigY, sigBoxWidth, 34, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Visa du Gestionnaire Responsable', rightX + sigBoxWidth / 2, sigY + 6, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(settings.gestionnaireNom || 'Gestionnaire', rightX + sigBoxWidth / 2, sigY + 26, {
      align: 'center',
    });
    doc.setFontSize(7.5);
    doc.text(settings.gestionnaireQualite || '', rightX + sigBoxWidth / 2, sigY + 30.5, {
      align: 'center',
    });
  }

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    settings.mentionStandard ||
      `${settings.directionProvinciale} — Archive officielle · ${snap.numero}`,
    pageWidth / 2,
    pageHeight - 10,
    { align: 'center' },
  );

  return doc;
}

export async function downloadDechargePdf(
  decharge: Decharge,
  settings: AppSettings,
): Promise<void> {
  const doc = await buildDechargePdfDoc(decharge, settings);
  doc.save(`${decharge.numero}.pdf`);
}

export async function getDechargePdfBlobUrl(
  decharge: Decharge,
  settings: AppSettings,
): Promise<string> {
  const doc = await buildDechargePdfDoc(decharge, settings);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}
