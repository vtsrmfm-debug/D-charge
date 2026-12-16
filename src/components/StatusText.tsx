import React from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  FileEdit,
  Lock,
  PauseCircle,
  XCircle,
} from 'lucide-react';
import {
  ModeGestion,
  StatutOperation,
  StatutReusableAsset,
  StatutTransaction,
  TypeMouvementTransaction,
} from '../types/domain';

export function OperationStatusLabel({ statut }: { statut: StatutOperation }) {
  const map: Record<
    StatutOperation,
    { label: string; color: string; icon: React.ReactNode }
  > = {
    brouillon: {
      label: 'Brouillon',
      color: 'text-slate-600',
      icon: <FileEdit className="w-3.5 h-3.5 text-slate-500" />,
    },
    active: {
      label: 'Active',
      color: 'text-[#16A34A]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />,
    },
    suspendue: {
      label: 'Suspendue',
      color: 'text-[#D97706]',
      icon: <PauseCircle className="w-3.5 h-3.5 text-[#D97706]" />,
    },
    cloturee: {
      label: 'Clôturée',
      color: 'text-[#1E3A5F]',
      icon: <Lock className="w-3.5 h-3.5 text-[#1E3A5F]" />,
    },
    archivee: {
      label: 'Archivée',
      color: 'text-slate-500',
      icon: <Archive className="w-3.5 h-3.5 text-slate-400" />,
    },
  };
  const item = map[statut] || map.active;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${item.color}`}>
      {item.icon}
      <span>{item.label}</span>
    </span>
  );
}

export function TransactionStatusLabel({ statut }: { statut: StatutTransaction }) {
  if (statut === 'annulee') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5" />
        <span>Annulée</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5" />
      <span>Validée</span>
    </span>
  );
}

export function AssetStatusLabel({ statut }: { statut: StatutReusableAsset }) {
  if (statut === 'prete') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D97706] whitespace-nowrap">
        <Clock className="w-3.5 h-3.5" />
        <span>Prêté (non restitué)</span>
      </span>
    );
  }
  if (statut === 'hors_service') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5" />
        <span>Hors service</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A] whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5" />
      <span>Disponible</span>
    </span>
  );
}

export function mouvementLabel(type: TypeMouvementTransaction): string {
  switch (type) {
    case 'remise':
      return 'Remise';
    case 'restitution':
      return 'Restitution';
    case 'echange':
      return 'Échange';
    case 'dotation_complementaire':
      return 'Dotation complémentaire';
    default:
      return type;
  }
}

export function modeGestionShort(mode: ModeGestion): string {
  if (mode === 'stock') return 'Stock';
  if (mode === 'pret_restitution') return 'Prêt & Restitution';
  return 'Remise simple';
}
