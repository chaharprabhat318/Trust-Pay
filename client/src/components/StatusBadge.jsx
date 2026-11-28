import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock } from 'lucide-react';

const STATUS_MAP = {
  verified: { label: 'Verified', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  completed: { label: 'Success', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  caution: { label: 'Caution', classes: 'bg-amber-50 text-amber-700 border-amber-200', icon: AlertTriangle },
  pending: { label: 'Pending', classes: 'bg-amber-50 text-amber-700 border-amber-200', icon: Clock, pulse: true },
  held: { label: 'Failed', classes: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle },
  suspicious: { label: 'Failed', classes: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle },
  flagged: { label: 'Failed', classes: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle },
  blocked: { label: 'Failed', classes: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle },
  failed: { label: 'Failed', classes: 'bg-rose-50 text-rose-700 border-rose-200', icon: XCircle },
};

export default function StatusBadge({ status = 'pending', size = 'sm' }) {
  const key = String(status).toLowerCase();
  const config = STATUS_MAP[key] || {
    label: status,
    classes: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    icon: Clock,
  };
  const Icon = config.icon;
  const sizeClasses = size === 'lg' ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold border ${config.classes} ${sizeClasses} ${
        config.pulse ? 'animate-pulse' : ''
      }`}
    >
      <Icon className={size === 'lg' ? 'w-4 h-4' : 'w-3 h-3'} />
      <span>{config.label}</span>
    </span>
  );
}
