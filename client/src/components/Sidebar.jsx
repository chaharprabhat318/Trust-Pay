import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  Home,
  ScanLine,
  QrCode,
  ArrowLeftRight,
  Settings,
  X,
  Lock,
  PanelLeftClose,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', icon: Home, label: 'Home', end: true },
  { to: '/scan', icon: ScanLine, label: 'Scan & Pay' },
  { to: '/receive', icon: QrCode, label: 'Receive Money' },
  { to: '/offline-wallet', icon: Lock, label: 'Offline Wallet' },
  { to: '/transactions', icon: ArrowLeftRight, label: 'Transaction History' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export function TrustPayLogo({ size = 'md' }) {
  const dim = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';
  return (
    <div
      className={`group relative ${dim} rounded-xl bg-gradient-to-br from-[#6366f1] via-[#7c3aed] to-[#4f46e5] text-white flex items-center justify-center shadow-md shadow-indigo-500/40 transition-all duration-300 hover:scale-110 hover:rotate-3 active:scale-95 cursor-pointer overflow-hidden`}
    >
      {/* Interactive hover sheen */}
      <span className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/25 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-6 h-6 relative z-10 transition-transform duration-300 group-hover:scale-105"
      >
        {/* Geometric Trust Shield Crest */}
        <path
          d="M16 3L26 7.2V15.2C26 21.4 21.7 26.8 16 29C10.3 26.8 6 21.4 6 15.2V7.2L16 3Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          className="opacity-95"
        />
        {/* Stylized 'T' + Verified Pulse Check */}
        <path
          d="M11 11.5H21M16 11.5V19.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M12.5 18.5L15.2 21.2L20.5 15.2"
          stroke="#93c5fd"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-all duration-300 group-hover:stroke-white"
        />
      </svg>
      {/* Live Security Pulse Dot */}
      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping opacity-75" />
      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-400" />
    </div>
  );
}

export default function Sidebar({ isOpen, desktopOpen, onClose, onToggleDesktop }) {
  const { user } = useAuth();

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden transition-opacity duration-300"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0b0d1e] text-white border-r border-indigo-950/80 flex flex-col transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${desktopOpen ? 'lg:translate-x-0' : 'lg:-translate-x-full'}`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-indigo-950/80">
          <Link to="/" onClick={onClose} className="flex items-center gap-3 group">
            <TrustPayLogo />
            <div>
              <span className="text-lg font-bold tracking-tight text-white group-hover:text-blue-300 transition-colors">
                TrustPay
              </span>
              <span className="block text-[10px] uppercase tracking-widest text-zinc-400 font-semibold">
                Swiss Minimal UPI
              </span>
            </div>
          </Link>

          {/* Mobile close */}
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Desktop slide-close */}
          <button
            onClick={onToggleDesktop}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Slide sidebar closed"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#6366f1] via-[#7c3aed]/90 to-[#4f46e5]/30 text-white font-bold shadow-md shadow-indigo-500/20 translate-x-0.5'
                    : 'text-indigo-200/70 hover:text-white hover:bg-white/10 hover:translate-x-0.5'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 space-y-3 border-t border-indigo-950/80">
          <div className="p-3 rounded-2xl bg-[#131633] border border-indigo-950/80 flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#818cf8] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">ECDSA P-256 Vault</p>
              <p className="text-[11px] text-indigo-300/70 truncate">Dual-QR Offline Ready</p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#131633] border border-indigo-950/80">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#6366f1] to-[#7c3aed] text-white flex items-center justify-center text-sm font-bold shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{user?.name || 'Alice Sharma'}</p>
              <p className="text-xs text-indigo-300/70 truncate">{user?.upiId || 'alice@trustpay'}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
