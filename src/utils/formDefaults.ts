import {
  CustomFieldDef,
  CustomFieldType,
  DechargeConfig,
  ModeGestion,
  TableColumnDef,
} from '../types/domain';

export const CUSTOM_FIELD_TYPE_LABELS: Record<CustomFieldType, string> = {
  texte_simple: 'Texte simple',
  texte_long: 'Texte long',
  nombre: 'Nombre',
  date: 'Date',
  liste_deroulante: 'Liste déroulante',
  case_a_cocher: 'Case à cocher',
  oui_non: 'Oui / Non',
  matricule: 'Matricule',
  cin: 'CIN',
  selection_beneficiaire: "Sélection d'un bénéficiaire",
  quantite: 'Quantité',
  observation: 'Observation',
  reference: 'Référence',
  immatriculation: "Numéro d'immatriculation",
  piece_jointe: 'Pièce jointe (référence fichier)',
  champ_personnalise: 'Champ personnalisé',
};

export const MODE_GESTION_LABELS: Record<ModeGestion, string> = {
  stock: 'Gestion de stock',
  pret_restitution: 'Remise et restitution',
  remise_simple: 'Remise simple',
};

export const OPERATION_CATEGORIES = [
  'Équipements de sécurité (EPI)',
  'Attestations & Documents officiels',
  'Clés & Badges d’accès',
  'Matériel informatique',
  'Fournitures de bureau',
  'Véhicules & Immatriculation',
  'Dotations & Cadeaux',
  'Consommables',
  'Autre',
];

export function buildDefaultFormTemplate(
  modeGestion: ModeGestion,
  categorie: string,
): {
  fields: CustomFieldDef[];
  tableColumns: TableColumnDef[];
  dechargeConfig: DechargeConfig;
} {
  const isVehicleDoc =
    categorie.toLowerCase().includes('attestation') ||
    categorie.toLowerCase().includes('véhicule');

  if (modeGestion === 'pret_restitution') {
    return {
      fields: [
        {
          id: 'fld_motif_pret',
          label: 'Objet / Motif de la remise',
          type: 'texte_simple',
          required: false,
          showInDecharge: true,
          placeholder: 'Ex. Mission terrain, accès local technique…',
        },
        {
          id: 'fld_date_retour_prevue',
          label: 'Date de restitution prévue',
          type: 'date',
          required: false,
          showInDecharge: true,
        },
      ],
      tableColumns: [
        {
          id: 'col_designation',
          label: 'Désignation',
          type: 'texte',
          required: true,
          showInDecharge: true,
        },
        {
          id: 'col_reference',
          label: 'Référence associée',
          type: 'reference',
          required: true,
          showInDecharge: true,
        },
        {
          id: 'col_etat',
          label: 'État',
          type: 'liste',
          required: true,
          showInDecharge: true,
          options: ['Neuf', 'Bon état', 'État d’usage', 'À vérifier'],
        },
        {
          id: 'col_observation',
          label: 'Observation',
          type: 'observation',
          required: false,
          showInDecharge: true,
        },
      ],
      dechargeConfig: {
        titreDecharge: 'DÉCHARGE DE REMISE / RESTITUTION DE MATÉRIEL',
        texteIntroduction:
          'Je soussigné(e) reconnais avoir reçu les biens et équipements réutilisables détaillés ci-dessous et m’engage à en assurer la conservation et la restitution sur demande ou à l’échéance prévue.',
        mentionReception:
          'Bien(s) remis en main propre après vérification contradictoire de leur état.',
        mentionRestitution:
          'Attestation de restitution : les équipements listés ci-dessus ont été restitués au gestionnaire dans l’état constaté.',
        afficherLogo: true,
        afficherMatricule: true,
        afficherCIN: true,
        afficherFonction: true,
        afficherService: true,
        afficherDirection: true,
        afficherObservations: true,
        afficherSignatureBeneficiaire: true,
        afficherSignatureGestionnaire: true,
      },
    };
  }

  if (modeGestion === 'remise_simple' || isVehicleDoc) {
    return {
      fields: [
        ...(isVehicleDoc
          ? [
              {
                id: 'fld_immat',
                label: "Numéro d'immatriculation",
                type: 'immatriculation' as CustomFieldType,
                required: false,
                showInDecharge: true,
                placeholder: 'Ex. 12345-A-1',
              },
            ]
          : []),
        {
          id: 'fld_ref_dossier',
          label: 'Référence du dossier / bordereau',
          type: 'reference',
          required: false,
          showInDecharge: true,
          placeholder: 'Ex. BORD-2027-04',
        },
      ],
      tableColumns: [
        {
          id: 'col_designation',
          label: 'Désignation du document / élément',
          type: 'texte',
          required: true,
          showInDecharge: true,
        },
        {
          id: 'col_reference',
          label: 'Référence / N°',
          type: 'reference',
          required: isVehicleDoc,
          showInDecharge: true,
        },
        {
          id: 'col_quantite',
          label: 'Quantité',
          type: 'nombre',
          required: true,
          showInDecharge: true,
        },
        {
          id: 'col_observation',
          label: 'Observation',
          type: 'observation',
          required: false,
          showInDecharge: true,
        },
      ],
      dechargeConfig: {
        titreDecharge: 'DÉCHARGE DE REMISE ADMINISTRATIVE',
        texteIntroduction:
          'Je soussigné(e) atteste avoir reçu ce jour les documents ou éléments mentionnés dans le tableau ci-après.',
        mentionReception:
          'Reçu pour valoir ce que de droit auprès de la Direction Provinciale.',
        mentionRestitution:
          'Document(s) restitué(s) et archivé(s) par le service gestionnaire.',
        afficherLogo: true,
        afficherMatricule: true,
        afficherCIN: true,
        afficherFonction: true,
        afficherService: true,
        afficherDirection: true,
        afficherObservations: true,
        afficherSignatureBeneficiaire: true,
        afficherSignatureGestionnaire: true,
      },
    };
  }

  // Default: modeGestion === 'stock'
  return {
    fields: [
      {
        id: 'fld_motif_dotation',
        label: 'Cadre de la distribution',
        type: 'liste_deroulante',
        required: false,
        showInDecharge: true,
        options: ['Dotation annuelle', 'Renouvellement', 'Besoin urgent', 'Nouvelle affectation'],
      },
    ],
    tableColumns: [
      {
        id: 'col_designation',
        label: 'Désignation',
        type: 'texte',
        required: true,
        showInDecharge: true,
      },
      {
        id: 'col_reference',
        label: 'Référence',
        type: 'reference',
        required: false,
        showInDecharge: true,
      },
      {
        id: 'col_quantite',
        label: 'Quantité',
        type: 'nombre',
        required: true,
        showInDecharge: true,
      },
      {
        id: 'col_etat',
        label: 'État',
        type: 'liste',
        required: false,
        showInDecharge: true,
        options: ['Neuf', 'Bon état', 'Conforme'],
      },
      {
        id: 'col_observation',
        label: 'Observation',
        type: 'observation',
        required: false,
        showInDecharge: true,
      },
    ],
    dechargeConfig: {
      titreDecharge: 'DÉCHARGE DE REMISE DE FOURNITURES ET ÉQUIPEMENTS',
      texteIntroduction:
        'Je soussigné(e) déclare avoir reçu les articles et équipements ci-dessous en parfait état et en quantité conforme.',
      mentionReception:
        'Articles remis dans le cadre de l’opération administrative référencée ci-dessus.',
      mentionRestitution:
        'Articles retournés au stock de l’opération et vérifiés par le gestionnaire.',
      afficherLogo: true,
      afficherMatricule: true,
      afficherCIN: false,
      afficherFonction: true,
      afficherService: true,
      afficherDirection: true,
      afficherObservations: true,
      afficherSignatureBeneficiaire: true,
      afficherSignatureGestionnaire: true,
    },
  };
}

export function sanitizeIdSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60);
}

export function formatDateTimeFr(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDateFr(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function computeDurationDays(startIso?: string): string {
  if (!startIso) return '—';
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return '—';
  const diffMs = Math.max(0, Date.now() - start.getTime());
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days === 0) return `${hours} h`;
  return `${days} j ${hours} h`;
}
