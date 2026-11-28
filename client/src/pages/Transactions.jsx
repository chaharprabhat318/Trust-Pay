import { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldAlert,
  X,
} from 'lucide-react';
import TransactionCard from '../components/TransactionCard';
import StatusBadge from '../components/StatusBadge';
import { getTransactions, getTransactionStats } from '../services/api';
import { formatCurrency, formatDate } from '../utils/constants';

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({
    totalTransactions: 0,
    totalSent: 0,
    totalReceived: 0,
    blockedCount: 0,
  });
  const [filter, setFilter] = useState('all'); // 'all' | 'sent' | 'received' | 'flagged'
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedTx, setSelectedTx] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const params = { page, limit: 10 };
        if (filter !== 'all') params.filter = filter;
        if (search.trim()) params.search = search.trim();

        const [txRes, statsRes] = await Promise.all([
          getTransactions(params),
          getTransactionStats(),
        ]);
        setTransactions(txRes.data.transactions || []);
        setTotalPages(txRes.data.totalPages || 1);
        const s = statsRes.data.stats || statsRes.data;
        setStats({
          totalTransactions: s.totalCount ?? s.totalTransactions ?? 0,
          totalSent: s.totalSent ?? 0,
          totalReceived: s.totalReceived ?? 0,
          blockedCount: s.flaggedCount ?? s.blockedCount ?? 0,
        });
      } catch {
        // ignore offline
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [filter, search, page]);

  const statCards = [
    {
      label: 'Total Transactions',
      value: stats.totalTransactions || transactions.length,
      icon: ArrowLeftRight,
      accent: 'text-[#1d4ed8] bg-[#1d4ed8]/10',
    },
    {
      label: 'Total Sent',
      value: formatCurrency(stats.totalSent || 0),
      icon: ArrowUpRight,
      accent: 'text-[#09090b] bg-zinc-100',
    },
    {
      label: 'Total Received',
      value: formatCurrency(stats.totalReceived || 0),
      icon: ArrowDownLeft,
      accent: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Failed / Fraud',
      value: stats.blockedCount || 0,
      icon: ShieldAlert,
      accent: 'text-rose-600 bg-rose-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Transactions & Passbook</h1>
        <p className="text-sm text-indigo-200/75 mt-0.5">
          Complete history of verified payments, offline syncs, and blocked fraud attempts
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="fintech-card p-4 flex items-center gap-3.5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-[#71717a]">{s.label}</p>
                <p className="text-base font-bold text-[#09090b] tabular-nums">{s.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Filters */}
      <div className="fintech-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#71717a] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, UPI ID, or note..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Filter className="w-4 h-4 text-[#71717a] mr-1" />
          {[
            { id: 'all', label: 'All' },
            { id: 'sent', label: 'Sent' },
            { id: 'received', label: 'Received' },
            { id: 'flagged', label: 'Fraud / Failed' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === f.id
                  ? 'bg-[#1d4ed8] text-white'
                  : 'bg-zinc-100 text-[#52525b] hover:bg-zinc-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="fintech-card p-5 space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-zinc-100 animate-pulse" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-12 text-sm text-[#71717a]">
            No matching transactions found.
          </div>
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx) => (
              <TransactionCard key={tx._id} transaction={tx} onSelect={setSelectedTx} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-zinc-200">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-100 text-xs font-semibold text-[#09090b] disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-[#71717a]">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-100 text-xs font-semibold text-[#09090b] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Transaction Detail Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#09090b]">Transaction Receipt</h3>
              <button
                onClick={() => setSelectedTx(null)}
                className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[#09090b]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 text-center space-y-1">
              <p className="text-xs text-[#71717a]">Amount</p>
              <p className="text-3xl font-bold text-[#09090b] tabular-nums">
                {formatCurrency(selectedTx.amount)}
              </p>
              <div className="pt-1">
                <StatusBadge status={selectedTx.status} />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-[#71717a]">Recipient / Sender</span>
                <span className="font-semibold text-[#09090b]">
                  {selectedTx.merchantName || selectedTx.receiver?.name || selectedTx.sender?.name || 'Merchant'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-[#71717a]">UPI ID</span>
                <span className="font-mono text-[#09090b]">
                  {selectedTx.receiver?.upiId || selectedTx.sender?.upiId || selectedTx.recipientUpi || '—'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-zinc-100">
                <span className="text-[#71717a]">Timestamp</span>
                <span className="text-[#09090b]">{formatDate(selectedTx.createdAt)}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#71717a]">Security Status</span>
                <span className="font-semibold text-[#09090b]">
                  {selectedTx.result === 0 || selectedTx.status === 'failed' ? 'Fraud • Failed (0)' : 'Verified (1)'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
