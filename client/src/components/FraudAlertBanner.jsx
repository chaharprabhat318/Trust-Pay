import React, { useEffect, useState } from 'react';
import { ShieldAlert, X, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function FraudAlertBanner({ alerts = [] }) {
  const [dismissedIds, setDismissedIds] = useState([]);
  const visibleAlerts = alerts.filter((a) => !dismissedIds.includes(a.id));
  const latest = visibleAlerts[0];

  useEffect(() => {
    if (!latest) return;
    const timer = setTimeout(() => {
      setDismissedIds((prev) => [...prev, latest.id]);
    }, 10000);
    return () => clearTimeout(timer);
  }, [latest]);

  if (!latest) return null;
  const isCritical = latest.severity === 'critical';

  return (
    <div
      className={`rounded-2xl p-4 border flex items-start sm:items-center justify-between gap-4 ${
        isCritical ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-amber-50 border-amber-200 text-amber-900'
      }`}
    >
      <div className="flex items-start sm:items-center gap-3">
        <div
          className={`p-2 rounded-xl shrink-0 ${
            isCritical ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
          }`}
        >
          <ShieldAlert className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-bold">{latest.title}</p>
          <p className="text-xs opacity-80 mt-0.5 line-clamp-1">{latest.description}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          to="/fraud-detection"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 shadow-sm"
        >
          <span>Inspect</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <button
          onClick={() => setDismissedIds((prev) => [...prev, latest.id])}
          className="p-1.5 rounded-full text-slate-500 hover:bg-black/5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
