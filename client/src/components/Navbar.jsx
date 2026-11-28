import React, { useState } from 'react';
import { Menu, PanelLeftOpen, Wifi, WifiOff, Copy, Check, ScanLine, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { TrustPayLogo } from './Sidebar';
import toast from 'react-hot-toast';

export default function Navbar({ onMenuClick, desktopOpen = true }) {
  const { user } = useAuth();
  const { isOnline, simulatedOffline, toggleSimulatedOffline } = useOnlineStatus();
  const [copied, setCopied] = useState(false);

  const handleCopyUpi = () => {
    if (!user?.upiId) return;
    navigator.clipboard.writeText(user.upiId);
    setCopied(true);
    toast.success(`UPI ID copied: ${user.upiId}`);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#0e1026]/90 backdrop-blur-md border-b border-indigo-950/80 px-4 sm:px-6 flex items-center justify-between gap-3 text-white">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          className="p-2 rounded-xl text-indigo-200 hover:bg-white/10 transition-colors"
          title={desktopOpen ? 'Slide sidebar' : 'Open sidebar'}
        >
          {desktopOpen ? <Menu className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5 text-[#818cf8]" />}
        </button>

        {!desktopOpen && (
          <Link to="/" className="hidden lg:flex items-center gap-2 pr-2">
            <TrustPayLogo size="sm" />
            <span className="text-base font-bold tracking-tight text-white">TrustPay</span>
          </Link>
        )}

        <button
          onClick={handleCopyUpi}
          className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#161938] hover:bg-[#1e224b] border border-indigo-900/60 text-xs transition-colors"
          title="Copy UPI ID"
        >
          <span className="w-2 h-2 rounded-full bg-[#818cf8]" />
          <span className="text-indigo-300/80">UPI ID:</span>
          <span className="font-bold text-white">{user?.upiId || 'alice@trustpay'}</span>
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-indigo-300/60" />
          )}
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          onClick={() => {
            toggleSimulatedOffline();
            toast(
              !simulatedOffline
                ? 'Offline Mode Simulated — Payments sign with ECDSA & queue locally'
                : 'Back Online — Auto-syncing queued payments',
              { icon: !simulatedOffline ? '📡' : '✅' }
            );
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
            isOnline
              ? 'bg-[#161938] text-indigo-100 border-indigo-900/60 hover:bg-[#1e224b]'
              : 'bg-amber-950/60 text-amber-300 border-amber-500/40 animate-pulse'
          }`}
          title="Toggle Simulated Offline Mode"
        >
          {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
          <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
        </button>

        <Link
          to="/offline-wallet"
          className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#161938] hover:bg-[#1e224b] border border-indigo-900/60 text-white text-xs font-semibold transition-colors"
        >
          <Lock className="w-3.5 h-3.5 text-[#818cf8]" />
          <span>Offline Wallet</span>
        </Link>

        <Link
          to="/scan"
          className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#6366f1] to-[#7c3aed] hover:from-[#4f46e5] hover:to-[#6d28d9] text-white text-xs font-semibold shadow-md shadow-indigo-500/25 transition-colors"
        >
          <ScanLine className="w-3.5 h-3.5" />
          <span>Scan & Pay</span>
        </Link>

        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#6366f1] to-[#7c3aed] flex items-center justify-center text-xs font-bold text-white shadow-sm">
          {user?.name?.charAt(0)?.toUpperCase() || 'A'}
        </div>
      </div>
    </header>
  );
}
