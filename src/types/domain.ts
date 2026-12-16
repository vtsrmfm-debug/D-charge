export type ModeGestion = 'stock' | 'pret_restitution' | 'remise_simple';

export type StatutOperation =
  | 'brouillon'
  | 'active'
  | 'suspendue'
  | 'cloturee'
  | 'archivee';

export type TypeMouvementTransaction =
  | 'remise'
  | 'restitution'
  | 'echange'
  | 'dotation_complementaire';

export type StatutTransaction = 'validee' | 'annulee';

export type TypeArticleCatalogue = 'consommable' | 'reutilisable' | 'document';

export type StatutReusableAsset = 'disponible' | 'prete' | 'hors_service';

export type TypeMouvementStock =
  | 'initial'
  | 'entree'
  | 'sortie'
  | 'retour'
  | 'correction';

export type CustomFieldType =
  | 'texte_simple'
  | 'texte_long'
  | 'nombre'
  | 'date'
  | 'liste_deroulante'
  | 'case_a_cocher'
  | 'oui_non'
  | 'matricule'
  | 'cin'
  | 'selection_beneficiaire'
  | 'quantite'
  | 'observation'
  | 'reference'
  | 'immatriculation'
  | 'piece_jointe'
  | 'champ_personnalise';

export interface CustomFieldDef {
  id: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  showInDecharge: boolean;
  placeholder?: string;
  options?: string[];
  defaultValue?: string | boolean | number;
}

export interface TableColumnDef {
  id: string;
  label: string;
  type: 'texte' | 'nombre' | 'reference' | 'date' | 'etat' | 'observation' | 'liste';
  required: boolean;
  showInDecharge: boolean;
  options?: string[];
}

export interface DechargeConfig {
  titreDecharge: string;
  texteIntroduction: string;
  mentionReception: string;
  mentionRestitution: string;
  afficherLogo: boolean;
  afficherMatricule: boolean;
  afficherCIN: boolean;
  afficherFonction: boolean;
  afficherService: boolean;
  afficherDirection: boolean;
  afficherObservations: boolean;
  afficherSignatureBeneficiaire: boolean;
  afficherSignatureGestionnaire: boolean;
}

export interface Operation {
  id: string;
  ownerId: string;
  code: string;
  titre: string;
  description?: string;
  categorie: string;
  modeGestion: ModeGestion;
  statut: StatutOperation;
  dateDebut: string;
  dateCloture?: string;
  uniteMesure: string;
  quantiteInitiale: number;
  infosComplementaires?: string;
  requireUniqueDocRef: boolean;
  formVersion: number;
  transactionCounter: number;
  dechargeCounter: number;
  totalTransactions: number;
  totalQuantiteDistribuee: number;
  totalQuantiteRestituee: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FormTemplate {
  id: string;
  ownerId: string;
  operationId: string;
  version: number;
  fields: CustomFieldDef[];
  tableColumns: TableColumnDef[];
  dechargeConfig: DechargeConfig;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OperationStock {
  id: string;
  ownerId: string;
  operationId: string;
  inventoryItemId?: string;
  designation: string;
  reference?: string;
  unite: string;
  quantiteInitiale: number;
  quantiteEntree: number;
  quantiteDistribuee: number;
  quantiteRetournee: number;
  quantiteDisponible: number;
  seuilAlerte?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReusableAsset {
  id: string;
  ownerId: string;
  operationId: string;
  inventoryItemId?: string;
  designation: string;
  reference: string;
  numeroSerie?: string;
  statut: StatutReusableAsset;
  etatActuel: string;
  currentBeneficiaireId?: string;
  currentBeneficiaireNom?: string;
  currentTransactionId?: string;
  dateRemise?: string;
  dateEcheance?: string;
  observations?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Beneficiaire {
  id: string;
  ownerId: string;
  nomComplet: string;
  matricule: string;
  cin: string;
  fonction: string;
  service: string;
  agence?: string;
  direction: string;
  telephone?: string;
  observations?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InventoryItem {
  id: string;
  ownerId: string;
  designation: string;
  reference: string;
  categorie: string;
  description?: string;
  uniteMesure: string;
  typeArticle: TypeArticleCatalogue;
  infosComplementaires?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BeneficiaireSnapshot {
  id: string;
  nomComplet: string;
  matricule: string;
  cin: string;
  fonction: string;
  service: string;
  agence: string;
  direction: string;
  telephone: string;
}

export interface FormTemplateSnapshot {
  version: number;
  fields: CustomFieldDef[];
  tableColumns: TableColumnDef[];
  dechargeConfig: DechargeConfig;
}

export interface Transaction {
  id: string;
  ownerId: string;
  operationId: string;
  operationTitre: string;
  operationCategorie?: string;
  numero: string;
  typeMouvement: TypeMouvementTransaction;
  statut: StatutTransaction;
  dateTransaction: string;
  beneficiaireId: string;
  beneficiaireSnapshot: BeneficiaireSnapshot;
  customFieldValues: Record<string, string | number | boolean>;
  formTemplateSnapshot: FormTemplateSnapshot;
  totalQuantite: number;
  itemCount: number;
  observations?: string;
  recuperateurNom?: string;
  dechargeId?: string;
  dechargeNumero?: string;
  motifAnnulation?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionItem {
  id: string;
  ownerId: string;
  operationId: string;
  transactionId: string;
  transactionNumero?: string;
  beneficiaireId?: string;
  beneficiaireNom?: string;
  stockId?: string;
  reusableAssetId?: string;
  designation: string;
  reference?: string;
  quantite: number;
  etat?: string;
  observation?: string;
  customColumns?: Record<string, string | number>;
  dateTransaction?: string;
  createdAt?: unknown;
}

export interface InventoryMovement {
  id: string;
  ownerId: string;
  operationId: string;
  stockId: string;
  transactionId?: string;
  designation: string;
  typeMouvement: TypeMouvementStock;
  quantite: number;
  stockAvant: number;
  stockApres: number;
  motif: string;
  dateMouvement: string;
  createdAt?: unknown;
}

export interface DechargeSnapshot {
  numero: string;
  typeDecharge: TypeMouvementTransaction;
  operationCode: string;
  operationTitre: string;
  operationCategorie: string;
  modeGestion: ModeGestion;
  dateEdition: string;
  transactionNumero: string;
  beneficiaire: BeneficiaireSnapshot;
  customFields: Array<{ label: string; value: string }>;
  tableColumns: TableColumnDef[];
  items: Array<{
    designation: string;
    reference: string;
    quantite: number;
    etat: string;
    observation: string;
    customColumns: Record<string, string | number>;
  }>;
  observations: string;
  recuperateurNom: string;
  dechargeConfig: DechargeConfig;
}

export interface Decharge {
  id: string;
  ownerId: string;
  operationId: string;
  transactionId: string;
  numero: string;
  typeDecharge: TypeMouvementTransaction;
  operationTitre: string;
  dateEdition: string;
  beneficiaireId?: string;
  beneficiaireNom: string;
  beneficiaireMatricule?: string;
  snapshot: DechargeSnapshot;
  reprintCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  ownerId: string;
  operationId?: string;
  entityType: string;
  entityId: string;
  action: string;
  motif: string;
  details?: string;
  actorEmail: string;
  createdAt?: unknown;
}

export interface AppSettings {
  id: string;
  ownerId: string;
  nomSociete: string;
  directionProvinciale: string;
  gestionnaireNom: string;
  gestionnaireQualite: string;
  adresse?: string;
  prefixeDecharge: string;
  mentionStandard?: string;
  logoDataUrl?: string;
  globalDechargeSeq: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UsedDocRef {
  id: string;
  ownerId: string;
  operationId: string;
  reference: string;
  transactionId: string;
  beneficiaireNom?: string;
  createdAt?: unknown;
}

export type MainNavTab =
  | 'dashboard'
  | 'operations'
  | 'new_operation'
  | 'beneficiaires'
  | 'articles'
  | 'stocks'
  | 'historique'
  | 'decharges'
  | 'parametres';

export type OperationTab =
  | 'overview'
  | 'new_transaction'
  | 'transactions'
  | 'stocks_assets'
  | 'beneficiaires'
  | 'decharges'
  | 'movements'
  | 'settings';
