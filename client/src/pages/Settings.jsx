import { useState, useEffect } from 'react';
import { User, ShieldCheck, Bell, Database, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createTransaction } from '../services/api';
import { getPendingTransactions, processOfflineQueue, clearSyncedTransactions } from '../services/offline';
import useOnlineStatus from '../hooks/useOnlineStatus';
import toast from 'react-hot-toast';

export default function Settings() {
  const { user } = useAuth();
  const { isOnline } = useOnlineStatus();
  const [twoFactor, setTwoFactor] = useState(true);
  const [fraudAlerts, setFraudAlerts] = useState(true);
  const [offlineAlerts, setOfflineAlerts] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    getPendingTransactions().then((q) => setPendingCount(q.length)).catch(() => {});
  }, []);

  const handleSync = async () => {
    if (!isOnline) {
      toast.error('Go online to sync IndexedDB queue');
      return;
    }
    setSyncing(true);
    try {
      await processOfflineQueue(async (txn) => {
        await createTransaction({
          recipientUpi: txn.recipientUpi,
          recipientName: txn.recipientName,
          amount: txn.amount,
          note: txn.note || 'Offline Dual-QR Sync',
          offlineSignature: txn.signature,
        });
      });
      const q = await getPendingTransactions();
      setPendingCount(q.length);
      toast.success('IndexedDB offline queue synced');
    } catch {
      toast.error('Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleClear = async () => {
    await clearSyncedTransactions();
    const q = await getPendingTransactions();
    setPendingCount(q.length);
    toast.success('Local offline queue cleared');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Settings & Security</h1>
        <p className="text-sm text-indigo-200/75 mt-0.5">
          Manage your TrustPay identity, security preferences, and local IndexedDB storage
        </p>
      </div>

      {/* Profile Card */}
      <div className="fintech-card p-6 flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-[#18181b] text-white flex items-center justify-center text-xl font-bold shrink-0">
          {user?.name?.charAt(0)?.toUpperCase() || 'A'}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#09090b]">{user?.name || 'Alice Sharma'}</h2>
            <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Verified Account
            </span>
          </div>
          <p className="text-xs font-mono text-[#71717a] mt-0.5">{user?.upiId || 'alice@trustpay'}</p>
          <p className="text-xs text-[#71717a] mt-0.5">{user?.email || 'alice.sharma@trustpay.in'}</p>
        </div>
        <User className="w-5 h-5 text-zinc-400 hidden sm:block" />
      </div>

      {/* Security & Notifications */}
      <div className="fintech-card p-6 space-y-4">
        <h3 className="text-base font-bold text-[#09090b] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1d4ed8]" />
          Security & Alerts
        </h3>

        <div className="space-y-3">
          <label className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#09090b]">Biometric / 2FA Confirmation</p>
              <p className="text-xs text-[#71717a]">Require cryptographic confirmation on high-value transfers</p>
            </div>
            <input
              type="checkbox"
              checked={twoFactor}
              onChange={(e) => setTwoFactor(e.target.checked)}
              className="w-4 h-4 accent-[#1d4ed8]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 cursor-pointer">
            <div className="flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-[#1d4ed8] mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#09090b]">Real-Time Fraud Alerts</p>
                <p className="text-xs text-[#71717a]">Instant warning when a tampered or spoofed QR is scanned</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={fraudAlerts}
              onChange={(e) => setFraudAlerts(e.target.checked)}
              className="w-4 h-4 accent-[#1d4ed8]"
            />
          </label>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-[#09090b]">Offline Auto-Sync Notifications</p>
              <p className="text-xs text-[#71717a]">Notify when queued offline vouchers settle on reconnect</p>
            </div>
            <input
              type="checkbox"
              checked={offlineAlerts}
              onChange={(e) => setOfflineAlerts(e.target.checked)}
              className="w-4 h-4 accent-[#1d4ed8]"
            />
          </label>
        </div>
      </div>

      {/* IndexedDB Storage */}
      <div className="fintech-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1d4ed8]/10 text-[#1d4ed8] flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#09090b]">IndexedDB Offline Queue</h3>
            <p className="text-xs text-[#71717a]">{pendingCount} pending offline voucher(s) stored locally</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSync}
            disabled={syncing || !isOnline}
            className="px-4 py-2 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync Now
          </button>
          <button
            onClick={handleClear}
            className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-[#09090b] text-xs font-semibold flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
