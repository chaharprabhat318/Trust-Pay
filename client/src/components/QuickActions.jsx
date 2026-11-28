import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ScanLine,
  QrCode,
  ArrowLeftRight,
  WifiOff,
  Settings,
  Store,
} from 'lucide-react';

const actions = [
  {
    to: '/scan',
    icon: ScanLine,
    label: 'Scan & Pay',
    badge: 'QR + UPI',
    iconClass: 'bg-gradient-to-br from-[#c7d2fe] to-[#a5b4fc] text-[#4338ca] group-hover:from-[#6366f1] group-hover:to-[#7c3aed] group-hover:text-white',
  },
  {
    to: '/receive',
    icon: QrCode,
    label: 'Receive QR',
    badge: 'Signed',
    iconClass: 'bg-gradient-to-br from-[#ede9fe] to-[#ddd6fe] text-[#4f46e5] group-hover:from-[#6366f1] group-hover:to-[#7c3aed] group-hover:text-white',
  },
  {
    to: '/offline-wallet',
    icon: WifiOff,
    label: 'Offline Wallet',
    badge: 'Dual-QR',
    iconClass: 'bg-gradient-to-br from-[#ede9fe] to-[#ddd6fe] text-[#4f46e5] group-hover:from-[#6366f1] group-hover:to-[#7c3aed] group-hover:text-white',
  },
  {
    to: '/transactions',
    icon: ArrowLeftRight,
    label: 'Passbook',
    badge: 'History',
    iconClass: 'bg-gradient-to-br from-[#ede9fe] to-[#ddd6fe] text-[#4f46e5] group-hover:from-[#6366f1] group-hover:to-[#7c3aed] group-hover:text-white',
  },
  {
    to: '/settings',
    icon: Settings,
    label: 'Settings',
    badge: 'Vault',
    iconClass: 'bg-gradient-to-br from-[#ede9fe] to-[#ddd6fe] text-[#4f46e5] group-hover:from-[#6366f1] group-hover:to-[#7c3aed] group-hover:text-white',
  },
];

const quickContacts = [
  { name: 'Bob Verma', upi: 'bob@trustpay', initials: 'BV', avatarBg: 'bg-[#0f1021]' },
  { name: 'Coffee House', upi: 'coffeehouse@trustpay', initials: 'CH', avatarBg: 'bg-[#0f1021]', merchant: true },
  { name: 'Quick Elec', upi: 'quickelec@trustpay', initials: 'QE', avatarBg: 'bg-[#1e1b4b]', merchant: true },
  { name: 'Charlie Nair', upi: 'charlie@trustpay', initials: 'CN', avatarBg: 'bg-[#0f1021]' },
];

export default function QuickActions() {
  const navigate = useNavigate();

  return (
    <div className="space-y-5">
      <div className="rounded-3xl fintech-card p-5">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {actions.map(({ to, icon: Icon, label, badge, iconClass }) => (
            <Link
              key={to}
              to={to}
              className="group flex flex-col items-center text-center p-2.5 rounded-2xl hover:bg-zinc-50 transition-colors"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors shadow-sm ${iconClass}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className="mt-2 text-xs font-bold text-[#09090b] leading-tight">{label}</span>
              <span className="mt-0.5 text-[10px] font-medium text-zinc-400">{badge}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-3xl fintech-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-[#09090b]">People & Businesses</h2>
          <Link to="/scan" state={{ recipientUpi: 'bob@trustpay' }} className="text-xs font-bold text-[#4f46e5] hover:underline">
            Pay new UPI →
          </Link>
        </div>

        <div className="flex items-center gap-5 overflow-x-auto pb-1">
          {quickContacts.map((c) => (
            <button
              key={c.upi}
              onClick={() => navigate('/scan', { state: { recipientUpi: c.upi, merchantName: c.name } })}
              className="group flex flex-col items-center min-w-[76px] text-center"
            >
              <div
                className={`w-14 h-14 rounded-full ${c.avatarBg} flex items-center justify-center text-sm font-bold text-white shadow-sm group-hover:scale-105 transition-transform border-2 border-zinc-100`}
              >
                {c.merchant ? <Store className="w-5 h-5" /> : c.initials}
              </div>
              <span className="mt-2 text-xs font-semibold text-[#09090b] truncate max-w-[80px]">{c.name}</span>
              <span className="text-[10px] text-zinc-400">{c.merchant ? 'Merchant' : 'Contact'}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
