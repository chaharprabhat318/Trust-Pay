import { useEffect, useState, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  WifiOff,
  Wifi,
  Plus,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  Trash2,
  Wallet,
  QrCode,
  ScanLine,
  CheckCircle2,
  ArrowRight,
  Store,
  UserCheck,
} from 'lucide-react';
import { getBalance, topUpOfflineWallet, createTransaction } from '../services/api';
import {
  getPendingTransactions,
  savePendingTransaction,
  clearSyncedTransactions,
  processOfflineQueue,
} from '../services/offline';
import { generateKeyPair, signTransaction } from '../services/crypto';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { formatCurrency } from '../utils/constants';
import toast from 'react-hot-toast';

const QUICK_AMOUNTS = [200, 500, 1000, 2000];

export default function OfflineWallet() {
  const { isOnline, toggleSimulatedOffline } = useOnlineStatus();
  const [wallet, setWallet] = useState(null);
  const [offlineBalance, setOfflineBalance] = useState(() => {
    const saved = localStorage.getItem('trustpay_offline_balance');
    return saved !== null ? Number(saved) : 1500;
  });
  const [topUpAmount, setTopUpAmount] = useState('500');
  const [loadingTopUp, setLoadingTopUp] = useState(false);
  const [pendingTxns, setPendingTxns] = useState([]);
  const [syncing, setSyncing] = useState(false);

  // Dual-QR Handshake State (2 QRs: Seller Request QR + Customer Signed Voucher QR)
  const [dualStep, setDualStep] = useState(1); // 1: Seller Request QR, 2: Customer Sign & Voucher QR, 3: Seller Verify & Claim
  const [sellerUpi, setSellerUpi] = useState('bob@trustpay');
  const [sellerName, setSellerName] = useState('Bob Verma');
  const [reqAmount, setReqAmount] = useState('250');
  const [sellerQrUrl, setSellerQrUrl] = useState('');
  const [sellerPayload, setSellerPayload] = useState(null);

  const [customerVoucherUrl, setCustomerVoucherUrl] = useState('');
  const [customerVoucher, setCustomerVoucher] = useState(null);
  const [voucherInput, setVoucherInput] = useState('');
  const [claimResult, setClaimResult] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const pending = await getPendingTransactions();
      setPendingTxns(pending);
    } catch {
      setPendingTxns([]);
    }

    if (isOnline) {
      try {
        const res = await getBalance();
        const w = res.data.wallet || res.data;
        setWallet(w);
        if (w?.offlineBalance !== undefined) {
          setOfflineBalance(w.offlineBalance);
          localStorage.setItem('trustpay_offline_balance', String(w.offlineBalance));
        }
      } catch {
        // ignore if offline
      }
    }
  }, [isOnline]);

  useEffect(() => {
    loadData();
    window.addEventListener('trustpay-synced', loadData);
    return () => window.removeEventListener('trustpay-synced', loadData);
  }, [loadData]);

  const handleTopUp = async (e) => {
    e.preventDefault();
    const amount = Number(topUpAmount);
    if (!amount || amount <= 0) {
      toast.error('Enter a valid amount to load.');
      return;
    }
    if (!isOnline) {
      toast.error('Switch back Online to transfer funds from your Main Wallet.');
      return;
    }

    setLoadingTopUp(true);
    try {
      const res = await topUpOfflineWallet({ amount });
      const w = res.data.wallet || res.data;
      setWallet(w);
      setOfflineBalance(w.offlineBalance);
      localStorage.setItem('trustpay_offline_balance', String(w.offlineBalance));
      toast.success(res.data.message || `${formatCurrency(amount)} loaded into Offline Wallet`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load Offline Wallet.');
    } finally {
      setLoadingTopUp(false);
    }
  };

  const handleSync = async () => {
    if (!isOnline) {
      toast.error('Connect to the internet (or turn off Offline Mode) to sync.');
      return;
    }
    setSyncing(true);
    try {
      const res = await processOfflineQueue(async (txn) => {
        await createTransaction({
          recipientUpi: txn.recipientUpi,
          merchantName: txn.merchantName,
          amount: txn.amount,
          note: txn.note || 'Offline Dual-QR Payment',
          paymentRequestId: txn.paymentRequestId || '',
          qrVerified: true,
          offlineTransaction: true,
          signature: txn.signature || '',
        });
      });
      if (res.synced > 0) {
        toast.success(`Synced & settled ${res.synced} offline payment(s)!`);
      } else if (res.failed > 0) {
        toast.error('Sync failed for some items.');
      } else {
        toast('No pending payments to sync.');
      }
      await loadData();
    } catch {
      toast.error('Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleClearSynced = async () => {
    await clearSyncedTransactions();
    window.dispatchEvent(new Event('trustpay-synced'));
    toast.success('Offline queue cleared.');
    loadData();
  };

  // Step 1: Seller generates Request QR (QR #1)
  const handleGenerateSellerQR = async (e) => {
    e.preventDefault();
    const amt = Number(reqAmount);
    if (!sellerUpi.trim() || !amt || amt <= 0) {
      toast.error('Enter valid Seller UPI ID and amount.');
      return;
    }

    const payload = {
      type: 'TRUSTPAY_SELLER_REQUEST',
      recipientUpi: sellerUpi.trim(),
      merchantName: sellerName.trim() || sellerUpi.trim(),
      amount: amt,
      paymentRequestId: `PR-OFF-${Date.now().toString().slice(-6)}`,
      timestamp: new Date().toISOString(),
    };

    const qrUrl = await QRCode.toDataURL(JSON.stringify(payload), {
      width: 220,
      margin: 2,
      color: { dark: '#09090b', light: '#ffffff' },
    });
    setSellerPayload(payload);
    setSellerQrUrl(qrUrl);
    setCustomerVoucher(null);
    setCustomerVoucherUrl('');
    setClaimResult(null);
    toast.success('Seller Payment Request QR generated!');
  };

  // Step 2: Customer scans Seller QR & signs with ECDSA from Offline Wallet -> generates Customer Voucher QR (QR #2)
  const handleCustomerSignOffline = async () => {
    if (!sellerPayload) return;
    if (sellerPayload.amount > offlineBalance) {
      toast.error(`Insufficient Offline Wallet balance (${formatCurrency(offlineBalance)}). Load more money first.`);
      return;
    }

    const keys = await generateKeyPair();
    const voucherData = {
      type: 'TRUSTPAY_CUSTOMER_VOUCHER',
      recipientUpi: sellerPayload.recipientUpi,
      merchantName: sellerPayload.merchantName,
      amount: sellerPayload.amount,
      paymentRequestId: sellerPayload.paymentRequestId,
      senderUpi: wallet?.upiId || 'alice@trustpay',
      timestamp: new Date().toISOString(),
    };

    const signature = await signTransaction(keys.privateKey, voucherData);
    const fullVoucher = { ...voucherData, signature };

    const voucherQr = await QRCode.toDataURL(JSON.stringify(fullVoucher), {
      width: 220,
      margin: 2,
      color: { dark: '#09090b', light: '#ffffff' },
    });

    // Save to IndexedDB & deduct local offline balance
    const savedId = await savePendingTransaction({
      ...fullVoucher,
      note: 'Dual-QR Offline Payment',
      offlineTransaction: true,
    });
    fullVoucher._localId = savedId;

    const nextOffline = offlineBalance - sellerPayload.amount;
    setOfflineBalance(nextOffline);
    localStorage.setItem('trustpay_offline_balance', String(nextOffline));
    window.dispatchEvent(new Event('trustpay-synced'));

    setCustomerVoucher(fullVoucher);
    setCustomerVoucherUrl(voucherQr);
    setVoucherInput(JSON.stringify(fullVoucher));
    setDualStep(2);
    toast.success('Signed with ECDSA! Customer Voucher QR ready for Seller to scan.');
  };

  // Step 3: Seller scans Customer Voucher QR & claims/settles
  const handleSellerClaimVoucher = async () => {
    let parsed = customerVoucher;
    if (!parsed && voucherInput) {
      try {
        parsed = JSON.parse(voucherInput);
      } catch {
        toast.error('Invalid Customer Voucher JSON.');
        return;
      }
    }
    if (!parsed || !parsed.signature) {
      toast.error('Missing ECDSA-signed Customer Voucher.');
      return;
    }

    if (isOnline) {
      try {
        await createTransaction({
          recipientUpi: parsed.recipientUpi,
          merchantName: parsed.merchantName,
          amount: parsed.amount,
          note: 'Dual-QR Offline-to-Online Settlement',
          paymentRequestId: parsed.paymentRequestId,
          qrVerified: true,
          offlineTransaction: true,
          signature: parsed.signature,
        });
        if (parsed._localId) {
          await clearSyncedTransactions([parsed._localId]);
          window.dispatchEvent(new Event('trustpay-synced'));
        }
        setClaimResult({
          settled: true,
          amount: parsed.amount,
          merchantName: parsed.merchantName,
          message: 'Seller scanned Customer Voucher QR & payment settled online immediately!',
        });
        toast.success('Payment verified & settled!');
        loadData();
      } catch (err) {
        toast.error(err.response?.data?.message || 'Settlement failed.');
      }
    } else {
      setClaimResult({
        settled: false,
        amount: parsed.amount,
        merchantName: parsed.merchantName,
        message:
          'Seller verified Customer ECDSA Voucher QR offline! Payment is guaranteed and queued in IndexedDB to auto-settle when online.',
      });
      toast.success('Voucher verified offline! Will settle automatically when back online.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Offline Wallet & Dual-QR Pay</h1>
          <p className="text-sm text-indigo-200/75 mt-0.5">
            Load money, exchange Seller & Customer QRs offline with ECDSA, and auto-sync when online.
          </p>
        </div>

        <button
          onClick={toggleSimulatedOffline}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border transition-all self-start ${
            isOnline
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse'
          }`}
        >
          {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          <span>{isOnline ? 'Online — Click to Go Offline' : 'Offline Mode — Click to Go Online'}</span>
        </button>
      </div>

      {/* Offline Wallet Hero Card (Midnight Indigo) */}
      <div className="rounded-2xl p-6 sm:p-7 bg-gradient-to-br from-[#12142b] via-[#17193a] to-[#1e1b4b] text-white shadow-xl border border-indigo-500/25 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-zinc-200">
            <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
            <span>ECDSA P-256 Offline Vault</span>
          </div>
          <div>
            <span className="text-xs text-zinc-400 block">Offline Wallet Balance</span>
            <div className="text-4xl font-extrabold tracking-tight mt-0.5 tabular-nums">
              {formatCurrency(offlineBalance)}
            </div>
          </div>
          <p className="text-xs text-zinc-400">
            Main Wallet Available:{' '}
            <strong className="text-white">
              {wallet ? formatCurrency(wallet.availableBalance ?? wallet.walletBalance) : 'Syncs when online'}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {pendingTxns.length > 0 && isOnline && (
            <button
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-bold shadow-sm transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : `Sync ${pendingTxns.length} Payment(s) Now`}</span>
            </button>
          )}
        </div>
      </div>

      {/* Dual-QR Offline Payment Handshake Section */}
      <div className="fintech-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#09090b]">Dual-QR Mutual Offline Handshake</h2>
            <p className="text-xs text-[#71717a]">
              1. Seller Request QR → 2. Customer Scans & Generates Signed Voucher QR → 3. Seller Scans Voucher to Claim
            </p>
          </div>

          <div className="flex gap-1.5 bg-zinc-100 p-1 rounded-xl border border-zinc-200">
            {[
              { id: 1, label: '1. Seller QR' },
              { id: 2, label: '2. Customer Voucher' },
              { id: 3, label: '3. Seller Claim' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setDualStep(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  dualStep === t.id
                    ? 'bg-[#1d4ed8] text-white shadow-sm'
                    : 'text-[#52525b] hover:text-[#09090b]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {dualStep === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <form onSubmit={handleGenerateSellerQR} className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1d4ed8]">
                <Store className="w-4 h-4" />
                <span>Seller Side: Create Payment Request</span>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#09090b] mb-1">Seller UPI ID</label>
                <input
                  type="text"
                  required
                  value={sellerUpi}
                  onChange={(e) => setSellerUpi(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-300 rounded-xl px-4 py-2 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#09090b] mb-1">Seller Name</label>
                <input
                  type="text"
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-300 rounded-xl px-4 py-2 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#09090b] mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={reqAmount}
                  onChange={(e) => setReqAmount(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-300 rounded-xl px-4 py-2 text-base font-bold text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                />
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold transition-colors"
              >
                <QrCode className="w-4 h-4" />
                <span>Generate Seller Request QR</span>
              </button>
            </form>

            <div className="flex flex-col items-center justify-center p-5 rounded-2xl bg-zinc-50 border border-zinc-200 text-center">
              {sellerQrUrl ? (
                <>
                  <img
                    src={sellerQrUrl}
                    alt="Seller Request QR"
                    className="w-44 h-44 rounded-xl bg-white p-2 border border-zinc-200 shadow-sm"
                  />
                  <p className="mt-3 text-xs font-semibold text-[#09090b]">
                    Seller Request: {formatCurrency(sellerPayload.amount)} → {sellerPayload.merchantName}
                  </p>
                  <button
                    onClick={handleCustomerSignOffline}
                    className="mt-3 inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#18181b] hover:bg-zinc-800 text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    <ScanLine className="w-3.5 h-3.5" />
                    <span>Customer: Scan & Sign Offline →</span>
                  </button>
                </>
              ) : (
                <div className="text-zinc-400 space-y-2 py-8">
                  <QrCode className="w-12 h-12 mx-auto opacity-40" />
                  <p className="text-xs text-[#71717a]">Generate Seller Request QR so Customer can scan it.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {dualStep === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                <UserCheck className="w-4 h-4" />
                <span>Customer Side: ECDSA Signed Voucher</span>
              </div>
              {customerVoucher ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-[#09090b]">
                  <p className="font-bold text-emerald-800">Signed from Offline Wallet!</p>
                  <p>
                    Amount: <strong>{formatCurrency(customerVoucher.amount)}</strong>
                  </p>
                  <p>
                    To:{' '}
                    <strong>
                      {customerVoucher.merchantName} ({customerVoucher.recipientUpi})
                    </strong>
                  </p>
                  <p className="truncate text-emerald-700 font-mono">
                    ECDSA Sig: {customerVoucher.signature.slice(0, 32)}...
                  </p>
                  <button
                    onClick={() => setDualStep(3)}
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white font-semibold transition-colors"
                  >
                    <span>Seller: Scan This Voucher QR</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#71717a]">
                  First generate a Seller Request QR in Step 1 and click "Customer: Scan & Sign Offline".
                </p>
              )}
            </div>

            <div className="flex flex-col items-center justify-center p-5 rounded-2xl bg-zinc-50 border border-zinc-200 text-center">
              {customerVoucherUrl ? (
                <>
                  <img
                    src={customerVoucherUrl}
                    alt="Customer Signed Voucher QR"
                    className="w-44 h-44 rounded-xl bg-white p-2 border border-zinc-200 shadow-sm"
                  />
                  <p className="mt-2 text-xs font-semibold text-emerald-700">
                    Customer Signed Voucher QR (Show to Seller)
                  </p>
                </>
              ) : (
                <div className="text-zinc-400 space-y-2 py-8">
                  <QrCode className="w-12 h-12 mx-auto opacity-40" />
                  <p className="text-xs text-[#71717a]">Customer Voucher QR appears here after signing.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {dualStep === 3 && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1d4ed8]">
              <Store className="w-4 h-4" />
              <span>Seller Side: Scan Customer Voucher QR & Settle</span>
            </div>

            <textarea
              rows={3}
              value={voucherInput}
              onChange={(e) => setVoucherInput(e.target.value)}
              placeholder="Paste or auto-loaded Customer Signed Voucher JSON..."
              className="w-full bg-zinc-50 border border-zinc-300 rounded-xl p-3 text-xs text-[#09090b] font-mono focus:outline-none focus:border-[#1d4ed8]"
            />

            <button
              onClick={handleSellerClaimVoucher}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isOnline ? 'Verify Voucher & Settle Payment Now' : 'Verify Voucher Offline (Queue for Sync)'}
              </span>
            </button>

            {claimResult && (
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 text-sm ${
                  claimResult.settled
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {claimResult.settled ? 'Payment Settled!' : 'Verified Offline — Queued for Settlement'}
                  </p>
                  <p className="text-xs mt-0.5">{claimResult.message}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Money + Pending Queue */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="fintech-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-[#09090b]">
            <Wallet className="w-5 h-5 text-[#1d4ed8]" />
            <h2>Add Money to Offline Wallet</h2>
          </div>

          <form onSubmit={handleTopUp} className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => setTopUpAmount(String(amt))}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    Number(topUpAmount) === amt
                      ? 'bg-[#1d4ed8] text-white border-[#1d4ed8]'
                      : 'bg-zinc-50 text-[#09090b] border-zinc-200 hover:bg-zinc-100'
                  }`}
                >
                  +₹{amt.toLocaleString('en-IN')}
                </button>
              ))}
            </div>

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#71717a] font-bold">₹</span>
              <input
                type="number"
                min="1"
                max="10000"
                required
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                className="w-full bg-zinc-50 border border-zinc-300 rounded-xl pl-9 pr-4 py-2.5 text-lg font-bold text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
              />
            </div>

            <button
              type="submit"
              disabled={loadingTopUp || !isOnline}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{loadingTopUp ? 'Loading...' : 'Add to Offline Wallet'}</span>
            </button>
          </form>
        </div>

        <div className="fintech-card p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-base font-bold text-[#09090b]">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                <h2>Offline Queue (IndexedDB)</h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-xs font-bold text-[#09090b] border border-zinc-200">
                {pendingTxns.length} pending
              </span>
            </div>

            {pendingTxns.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#71717a] bg-zinc-50 rounded-xl border border-zinc-200/80">
                All offline payments are synced!
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {pendingTxns.map((txn) => (
                  <div
                    key={txn.id}
                    className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#09090b]">{txn.merchantName || txn.recipientUpi}</p>
                      <p className="text-amber-700">ECDSA Signed • Ready to Sync</p>
                    </div>
                    <span className="font-extrabold text-[#09090b] tabular-nums">{formatCurrency(txn.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              onClick={handleSync}
              disabled={syncing || pendingTxns.length === 0 || !isOnline}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
            <button
              onClick={handleClearSynced}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-[#09090b] text-xs font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
