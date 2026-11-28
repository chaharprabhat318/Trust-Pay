import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  WifiOff,
  ArrowUpRight,
  ChevronRight,
  Lock,
  QrCode,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import WalletCard from '../components/WalletCard';
import QuickActions from '../components/QuickActions';
import TransactionCard from '../components/TransactionCard';
import { getBalance, getTransactions, getTransactionStats, addFunds } from '../services/api';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { getPendingTransactions } from '../services/offline';
import { formatCurrency } from '../utils/constants';
import toast from 'react-hot-toast';

export default function Dashboard() {
  const { isOnline } = useOnlineStatus();
  const [balanceData, setBalanceData] = useState({
    walletBalance: 24500,
    offlineBalance: 1500,
    totalBalance: 26000,
  });
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({
    totalSent: 0,
    totalReceived: 0,
    blockedCount: 0,
    dailySpend: [],
  });
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      const [balRes, txRes, statsRes] = await Promise.all([
        getBalance(),
        getTransactions({ limit: 5 }),
        getTransactionStats(),
      ]);
      const w = balRes.data.wallet || balRes.data;
      setBalanceData({
        walletBalance: w.walletBalance ?? 24500,
        offlineBalance: w.offlineBalance ?? 1500,
        totalBalance: (w.walletBalance ?? 24500) + (w.offlineBalance ?? 1500),
      });
      setTransactions(txRes.data.transactions || []);
      const s = statsRes.data.stats || statsRes.data;
      setStats({
        totalSent: s.totalSent ?? 0,
        totalReceived: s.totalReceived ?? 0,
        blockedCount: s.flaggedCount ?? s.blockedCount ?? 0,
        dailySpend: (s.dailyActivity || s.dailySpend || []).map((d) => ({
          day: d.day,
          amount: d.volume ?? d.amount ?? 0,
        })),
      });
    } catch {
      // keep fallback state when offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    getPendingTransactions().then((list) => setPendingOfflineCount(list.length)).catch(() => {});
  }, [isOnline]);

  const handleQuickAddMoney = async () => {
    try {
      const res = await addFunds({ amount: 1000 });
      const w = res.data.wallet || res.data;
      setBalanceData((prev) => ({
        ...prev,
        walletBalance: w.walletBalance,
        totalBalance: w.walletBalance + prev.offlineBalance,
      }));
      toast.success('₹1,000 added to your TrustPay wallet');
    } catch {
      toast.error('Unable to add funds while offline');
    }
  };

  const chartData =
    stats.dailySpend?.length > 0
      ? stats.dailySpend
      : [
          { day: 'Mon', amount: 420 },
          { day: 'Tue', amount: 1180 },
          { day: 'Wed', amount: 650 },
          { day: 'Thu', amount: 2300 },
          { day: 'Fri', amount: 890 },
          { day: 'Sat', amount: 1540 },
          { day: 'Sun', amount: 780 },
        ];

  return (
    <div className="space-y-6">
      {/* Top Row: Wallet Hero + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5">
          <WalletCard
            walletBalance={balanceData.walletBalance}
            offlineBalance={balanceData.offlineBalance}
            isOnline={isOnline}
            onAddMoney={handleQuickAddMoney}
          />
        </div>
        <div className="lg:col-span-7">
          <QuickActions />
        </div>
      </div>

      {/* Core Module Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/scan"
          className="fintech-card p-5 flex items-center justify-between gap-4 hover:border-[#6366f1]/40 transition-all group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#6366f1] to-[#7c3aed] text-white flex items-center justify-center shrink-0 shadow-sm">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#09090b]">Scan & Pay</h3>
                <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Verified UPI
                </span>
              </div>
              <p className="text-xs text-[#71717a] mt-1">
                Camera QR, uploaded QR image, or UPI ID with real-time HMAC & fraud verification.
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#71717a] group-hover:text-[#1d4ed8] group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          to="/offline-wallet"
          className="fintech-card p-5 flex items-center justify-between gap-4 hover:border-indigo-300 transition-all group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#0f1021] text-white flex items-center justify-center shrink-0 shadow-sm">
              <WifiOff className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#09090b]">Offline Wallet</h3>
                {pendingOfflineCount > 0 ? (
                  <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    {pendingOfflineCount} Pending Sync
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
                    Dual-QR Ready
                  </span>
                )}
              </div>
              <p className="text-xs text-[#71717a] mt-1">
                Pay without internet via Dual-QR mutual handshake & IndexedDB auto-sync.
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#71717a] group-hover:text-[#09090b] group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>
      </div>

      {/* Bottom Grid: Spending Analytics + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Activity Chart */}
        <div className="lg:col-span-5 fintech-card p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-[#09090b] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#1d4ed8]" />
                  Weekly Activity
                </h3>
                <p className="text-xs text-[#71717a] mt-0.5">7-day verified payment volume</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                Protected
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80">
                <p className="text-[11px] text-[#71717a] font-medium">Sent</p>
                <p className="text-sm font-bold text-[#09090b] mt-0.5 tabular-nums">
                  {formatCurrency(stats.totalSent || 0)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80">
                <p className="text-[11px] text-[#71717a] font-medium">Received</p>
                <p className="text-sm font-bold text-emerald-700 mt-0.5 tabular-nums">
                  {formatCurrency(stats.totalReceived || 0)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80">
                <p className="text-[11px] text-[#71717a] font-medium">Blocked</p>
                <p className="text-sm font-bold text-rose-600 mt-0.5 tabular-nums">
                  {stats.blockedCount || 0}
                </p>
              </div>
            </div>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="cobaltSpendGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#71717a', fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#71717a', fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e4e4e7',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#09090b',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  }}
                  formatter={(value) => [formatCurrency(value), 'Volume']}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#cobaltSpendGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="lg:col-span-7 fintech-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#09090b]">Recent Transactions</h3>
              <p className="text-xs text-[#71717a] mt-0.5">Latest verified & flagged activity</p>
            </div>
            <Link
              to="/transactions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d4ed8] hover:text-[#1e40af] transition-colors"
            >
              View All
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 rounded-xl bg-zinc-100 animate-pulse" />
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-10">
              <Lock className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-[#09090b]">No transactions yet</p>
              <p className="text-xs text-[#71717a] mt-1">
                Scan a QR code or send money via UPI ID to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {transactions.map((tx) => (
                <TransactionCard key={tx._id} transaction={tx} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
