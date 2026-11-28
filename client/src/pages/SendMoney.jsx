import React, { useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Send, ShieldAlert, CheckCircle2, AlertTriangle, WifiOff, Lock, ArrowLeft } from 'lucide-react';
import { createTransaction } from '../services/api';
import { calculateClientRiskScore, getRiskLevel } from '../utils/fraudScoring';
import { formatCurrency } from '../utils/constants';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { savePendingTransaction } from '../services/offline';
import { generateKeyPair, signTransaction } from '../services/crypto';
import RiskMeter from '../components/RiskMeter';
import toast from 'react-hot-toast';

export default function SendMoney() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isOnline } = useOnlineStatus();
  const prefill = location.state || {};

  const [recipientUpi, setRecipientUpi] = useState(prefill.recipientUpi || '');
  const [merchantName, setMerchantName] = useState(prefill.merchantName || '');
  const [amount, setAmount] = useState(prefill.amount ? String(prefill.amount) : '');
  const [note, setNote] = useState(prefill.note || '');
  const [step, setStep] = useState('form');
  const [submitting, setSubmitting] = useState(false);
  const [txResult, setTxResult] = useState(null);

  const numericAmount = Number(amount) || 0;

  const riskScore = useMemo(() => {
    return calculateClientRiskScore(
      { amount: numericAmount, recipientId: recipientUpi, type: 'payment' },
      { avgAmount: 2500, maxAmount: 10000, totalTransactions: 8, frequentRecipients: ['bob@trustpay'] }
    );
  }, [numericAmount, recipientUpi]);

  const riskLevel = getRiskLevel(riskScore);

  const factors = useMemo(() => {
    const list = [];
    if (numericAmount > 50000) list.push({ label: 'Very high amount (> ₹50,000)', impact: '+40' });
    else if (numericAmount > 10000) list.push({ label: 'High transaction amount (> ₹10,000)', impact: '+25' });
    else if (numericAmount > 5000) list.push({ label: 'Elevated amount (> ₹5,000)', impact: '+15' });
    if (recipientUpi && recipientUpi !== 'bob@trustpay') list.push({ label: 'New or infrequent recipient', impact: '+15' });
    if (numericAmount >= 1000 && numericAmount % 1000 === 0) list.push({ label: 'Round-number amount heuristic', impact: '+5' });
    return list;
  }, [numericAmount, recipientUpi]);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const payload = {
        recipientUpi: recipientUpi.trim(),
        merchantName: merchantName.trim() || recipientUpi.trim(),
        amount: numericAmount,
        note,
        paymentRequestId: prefill.paymentRequestId || '',
        qrVerified: Boolean(prefill.qrVerified),
      };

      if (!isOnline || prefill.useOfflineWallet) {
        const currentOffline = Number(localStorage.getItem('trustpay_offline_balance') ?? 1500);
        if (numericAmount > currentOffline) {
          toast.error(`Insufficient Offline Wallet balance (₹${currentOffline.toLocaleString('en-IN')}). Load money in Offline Wallet first.`);
          setSubmitting(false);
          return;
        }
        const keys = await generateKeyPair();
        const signature = await signTransaction(keys.privateKey, payload);
        await savePendingTransaction({ ...payload, signature, offlineTransaction: true });
        localStorage.setItem('trustpay_offline_balance', String(currentOffline - numericAmount));
        window.dispatchEvent(new Event('trustpay-synced'));
        setTxResult({ offline: true, amount: numericAmount, recipient: recipientUpi });
        setStep('success');
        toast.success('Signed with ECDSA & paid from Offline Wallet!');
        return;
      }

      const res = await createTransaction(payload);
      setTxResult(res.data);
      setStep('success');
      toast.success(res.data.message || 'Payment sent!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'success') {
    return (
      <div className="max-w-lg mx-auto rounded-3xl fintech-card p-8 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">
          {txResult?.offline ? 'Payment Queued Offline' : 'Payment Completed'}
        </h2>
        <p className="text-sm text-slate-600">
          {txResult?.offline
            ? `Your ECDSA-signed payment of ${formatCurrency(numericAmount)} to ${recipientUpi} is saved in IndexedDB and will sync automatically when online.`
            : `${formatCurrency(numericAmount)} to ${merchantName || recipientUpi} (${txResult?.transaction?.status || 'completed'}).`}
        </p>
        <div className="flex gap-3 justify-center pt-2">
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            Back to Home
          </button>
          <button
            onClick={() => { setStep('form'); setAmount(''); setNote(''); }}
            className="px-6 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold"
          >
            Pay Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pay Someone</h1>
        <p className="text-sm text-slate-500">
          Every payment is evaluated in real time by the TrustPay Fraud Detection Engine.
        </p>
      </div>

      {!isOnline && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-sm text-amber-900">
          <WifiOff className="w-5 h-5 text-amber-600 shrink-0" />
          <span>Offline Mode Active: Payment will be signed with ECDSA P-256 and queued locally.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-3xl fintech-card p-6">
          {step === 'form' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!recipientUpi || numericAmount <= 0) {
                  toast.error('Enter a valid recipient UPI ID and amount.');
                  return;
                }
                setStep('review');
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Recipient UPI ID (Demo: bob@trustpay, charlie@trustpay)
                </label>
                <input
                  type="text"
                  required
                  value={recipientUpi}
                  onChange={(e) => setRecipientUpi(e.target.value)}
                  placeholder="bob@trustpay"
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Merchant / Name (Optional)
                </label>
                <input
                  type="text"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  placeholder="Coffee House"
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Amount (₹)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold">₹</span>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="500"
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-9 pr-4 py-2.5 text-lg font-bold text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Note</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Lunch, coffee, invoice #123..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-sm transition-all"
              >
                <Send className="w-4 h-4" />
                <span>Review & Run Security Check</span>
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Review Payment</h2>
                <button
                  onClick={() => setStep('form')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Edit
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Recipient:</span>
                  <span className="text-slate-900 font-semibold">{recipientUpi}</span>
                </div>
                {merchantName && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Merchant:</span>
                    <span className="text-slate-900">{merchantName}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount:</span>
                  <span className="text-xl font-extrabold text-slate-900">{formatCurrency(numericAmount)}</span>
                </div>
              </div>

              {riskScore > 70 ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-sm text-rose-900">
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Transaction Blocked by Risk Engine</p>
                    <p className="text-xs mt-1">Risk score ({riskScore}/100) exceeds safe threshold (70).</p>
                  </div>
                </div>
              ) : riskScore > 40 ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-900">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Elevated Risk Detected</p>
                    <p className="text-xs mt-1">Risk score ({riskScore}/100) — may be held for review.</p>
                  </div>
                </div>
              ) : null}

              <button
                onClick={handleConfirm}
                disabled={submitting || riskScore > 70}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold text-sm transition-all"
              >
                <Lock className="w-4 h-4" />
                <span>{submitting ? 'Processing...' : isOnline ? 'Confirm & Pay Securely' : 'Sign & Queue Offline'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="rounded-3xl fintech-card p-6 flex flex-col items-center text-center">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Live Fraud Risk Score</h3>
          <RiskMeter score={riskScore} label={riskLevel.label} />

          <div className="w-full mt-6 text-left space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Explainable Signals</p>
            {factors.length === 0 ? (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                No elevated risk signals detected.
              </p>
            ) : (
              factors.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <span className="text-slate-700">{f.label}</span>
                  <span className="text-orange-600 font-bold">{f.impact}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
