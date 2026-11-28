import React, { useState } from 'react';
import { ArrowUpRight, ArrowDownLeft, RotateCcw, ShieldAlert, ChevronDown, ChevronUp } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatCurrency, formatRelativeDate } from '../utils/constants';
import { useAuth } from '../context/AuthContext';

export default function TransactionCard({ transaction, onSelect }) {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(false);

  const senderId = transaction.sender?._id || transaction.sender;
  const isSent = user && senderId && senderId.toString() === (user._id || user.id)?.toString();
  const isFraud =
    transaction.result === 0 ||
    transaction.isFraud ||
    transaction.tag === 'Fraud' ||
    ['failed', 'held', 'flagged', 'blocked', 'suspicious'].includes(transaction.status);

  const counterparty = isSent
    ? transaction.merchantName || transaction.receiver?.name || 'Recipient'
    : transaction.sender?.name || 'Sender';

  const Icon =
    transaction.type === 'refund'
      ? RotateCcw
      : isSent
        ? ArrowUpRight
        : ArrowDownLeft;

  const handleClick = () => {
    if (onSelect) onSelect(transaction);
    else setExpanded((v) => !v);
  };

  return (
    <div
      onClick={handleClick}
      className="p-4 rounded-2xl bg-zinc-50 hover:bg-zinc-100/80 border border-zinc-200/80 transition-all cursor-pointer"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-[#18181b] text-white">
            <Icon className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-[#09090b] truncate">{counterparty}</p>
              {isFraud && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-full">
                  <ShieldAlert className="w-3 h-3" />
                  Fraud
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              {formatRelativeDate(transaction.createdAt)}
              {transaction.offlineTransaction && ' • Synced Offline'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className={`text-sm font-bold ${isSent ? 'text-[#09090b]' : 'text-emerald-600'}`}>
              {isSent ? '-' : '+'}
              {formatCurrency(transaction.amount)}
            </p>
            <div className="mt-1">
              <StatusBadge status={transaction.status} />
            </div>
          </div>
          {!onSelect && (
            <div className="text-zinc-400">
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-zinc-200 text-xs text-zinc-600 space-y-1.5">
          <div className="flex justify-between">
            <span>Result:</span>
            <span className={`font-semibold ${isFraud ? 'text-rose-600' : 'text-emerald-600'}`}>
              {isFraud ? 'Failed (Fraud)' : 'Success'}
            </span>
          </div>
          <div className="flex justify-between">
            <span>QR Verified:</span>
            <span className="text-[#09090b] font-semibold">{transaction.qrVerified ? 'Yes' : 'No'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
