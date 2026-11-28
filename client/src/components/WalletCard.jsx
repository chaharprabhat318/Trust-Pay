import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScanLine, Eye, EyeOff } from 'lucide-react';
import { formatCurrency } from '../utils/constants';

export default function WalletCard({
  walletBalance = 0,
  reservedBalance = 0,
  offlineBalance = 1500,
  upiId = '',
}) {
  const [displayBalance, setDisplayBalance] = useState(walletBalance);
  const [hidden, setHidden] = useState(false);
  const availableBalance = Math.max(0, walletBalance - reservedBalance);

  useEffect(() => {
    let start = 0;
    const end = walletBalance;
    if (end === 0) {
      setDisplayBalance(0);
      return;
    }
    const increment = end / 20;
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setDisplayBalance(end);
        clearInterval(timer);
      } else {
        setDisplayBalance(Math.floor(start));
      }
    }, 18);
    return () => clearInterval(timer);
  }, [walletBalance]);

  return (
    <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-[#12142b] via-[#17193a] to-[#1e1b4b] text-white shadow-xl shadow-indigo-950/40 border border-indigo-500/25">
      <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#7c3aed]/25 blur-3xl pointer-events-none" />

      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10 text-xs font-semibold tracking-wide">
              TrustPay Card
            </span>
            {upiId && (
              <span className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-400">
                {upiId}
              </span>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-medium">
              <span>Total Balance</span>
              <button
                onClick={() => setHidden((v) => !v)}
                className="p-1 rounded-full hover:bg-white/10 transition-colors"
                title={hidden ? 'Show balance' : 'Hide balance'}
              >
                {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="mt-1 text-3xl sm:text-5xl font-bold tracking-tight text-white">
              {hidden ? '₹ ••••••' : formatCurrency(displayBalance)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2 rounded-2xl bg-[#1e224b]/80 border border-indigo-500/20">
              <span className="text-[11px] text-indigo-300/80 block">Available</span>
              <span className="text-sm font-bold text-white">
                {hidden ? '₹ ••••' : formatCurrency(availableBalance)}
              </span>
            </div>

            <Link
              to="/offline-wallet"
              className="px-4 py-2 rounded-2xl bg-white text-[#0f1021] hover:bg-indigo-50 transition-colors shadow-sm"
              title="Open Offline Wallet to load or pay offline"
            >
              <span className="text-[11px] text-indigo-600 font-semibold block">Offline Wallet +</span>
              <span className="text-sm font-extrabold">
                {hidden ? '₹ ••••' : formatCurrency(offlineBalance)}
              </span>
            </Link>
          </div>
        </div>

        <div className="flex items-center lg:items-end">
          <Link
            to="/scan"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#6366f1] to-[#7c3aed] hover:from-[#4f46e5] hover:to-[#6d28d9] text-white text-sm font-bold shadow-lg shadow-indigo-500/30 transition-all"
          >
            <ScanLine className="w-4 h-4" />
            <span>Scan & Pay</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
