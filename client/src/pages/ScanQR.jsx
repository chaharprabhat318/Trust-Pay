import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import jsQR from 'jsqr';
import {
  Camera,
  Upload,
  ShieldCheck,
  ShieldAlert,
  Lock,
  CheckCircle2,
  XCircle,
  Send,
  AtSign,
  Flag,
  QrCode,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { verifyQR, createTransaction, submitFraudReport } from '../services/api';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { savePendingTransaction } from '../services/offline';
import { generateKeyPair, signTransaction } from '../services/crypto';
import { formatCurrency } from '../utils/constants';
import toast from 'react-hot-toast';

export default function ScanQR() {
  const navigate = useNavigate();
  const { isOnline } = useOnlineStatus();

  const [activeTab, setActiveTab] = useState('qr'); // 'qr' | 'upi'
  const [scanMode, setScanMode] = useState('camera'); // 'camera' | 'upload'
  const [cameraActive, setCameraActive] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);

  // Payment form state
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [upiIdInput, setUpiIdInput] = useState('');
  const [paying, setPaying] = useState(false);
  const [paymentDone, setPaymentDone] = useState(null);

  // Fraud report modal
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Tampered or suspicious merchant QR');
  const [reporting, setReporting] = useState(false);

  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleStartCamera = async () => {
    setResult(null);
    setPaymentDone(null);
    setScanMode('camera');
    try {
      await stopCamera();
      const html5QrCode = new Html5Qrcode('qr-reader-container');
      scannerRef.current = html5QrCode;
      setCameraActive(true);

      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopCamera();
          await runVerification(decodedText);
        },
        () => {}
      );
    } catch (err) {
      setCameraActive(false);
      toast.error('Camera unavailable or permission denied. Try uploading a QR image.');
    }
  };

  const decodeImageWithJsQR = (file) =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth',
          });
          URL.revokeObjectURL(url);
          if (code?.data) resolve(code.data);
          else reject(new Error('No QR detected by jsQR'));
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };
      img.src = url;
    });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult(null);
    setPaymentDone(null);
    try {
      await stopCamera();
      let decodedText = '';
      try {
        decodedText = await decodeImageWithJsQR(file);
      } catch {
        const html5QrCode = new Html5Qrcode('qr-upload-temp');
        decodedText = await html5QrCode.scanFile(file, false);
        try {
          html5QrCode.clear();
        } catch {
          // ignore cleanup
        }
      }
      await runVerification(decodedText);
    } catch {
      toast.error('Could not read a valid QR code from this image.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const runVerification = async (rawPayload) => {
    setVerifying(true);
    try {
      const res = await verifyQR({ payload: rawPayload });
      const data = res.data;
      setResult(data);
      const amt = data?.payload?.amount ?? data?.amount;
      if (amt) {
        setAmount(String(amt));
      }
      if (data?.status === 'blocked' || data?.result === 0 || data?.isFraud) {
        toast.error('Likely Fraud detected — Warning issued!');
      } else {
        toast.success('Safe QR verified — Ready to pay');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      toast.error('Enter a valid amount');
      return;
    }

    const targetUpi =
      activeTab === 'upi'
        ? upiIdInput.trim()
        : result?.payload?.recipientId || result?.payload?.upiId || result?.merchantUpi || result?.upiId || 'merchant@trustpay';
    const targetName =
      activeTab === 'upi'
        ? upiIdInput.split('@')[0] || 'UPI Recipient'
        : result?.payload?.merchantName || result?.merchantName || 'Verified Merchant';

    if (activeTab === 'upi' && !targetUpi.includes('@')) {
      toast.error('Enter a valid UPI ID (e.g. name@bank)');
      return;
    }

    setPaying(true);
    try {
      if (!isOnline) {
        const { privateKey } = await generateKeyPair();
        const signature = await signTransaction(privateKey, {
          to: targetUpi,
          amount: numericAmount,
          timestamp: Date.now(),
        });
        await savePendingTransaction({
          recipientUpi: targetUpi,
          recipientName: targetName,
          amount: numericAmount,
          note: note || 'Offline queued payment',
          signature,
        });
        toast.success('Offline mode: Payment signed & queued for auto-sync');
        setPaymentDone({
          status: 'queued',
          amount: numericAmount,
          recipientName: targetName,
          recipientUpi: targetUpi,
        });
      } else {
        const res = await createTransaction({
          recipientUpi: targetUpi,
          recipientName: targetName,
          amount: numericAmount,
          note: note || (activeTab === 'upi' ? 'UPI ID Transfer' : 'QR Scan Payment'),
          qrToken: result?.token,
        });
        setPaymentDone(res.data.transaction || res.data);
        if (res.data.transaction?.result === 0 || res.data.transaction?.status === 'failed') {
          toast.error('Payment failed due to fraud protection');
        } else {
          toast.success(`Paid ${formatCurrency(numericAmount)} successfully!`);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  const handleReportFraud = async () => {
    setReporting(true);
    try {
      await submitFraudReport({
        targetUpi: result?.merchantUpi || upiIdInput || 'unknown@upi',
        reason: reportReason,
        payload: result?.rawPayload || '',
      });
      toast.success('Fraud report submitted to TrustPay Security');
      setReportModalOpen(false);
    } catch {
      toast.error('Failed to submit report');
    } finally {
      setReporting(false);
    }
  };

  const resetAll = () => {
    setResult(null);
    setPaymentDone(null);
    setAmount('');
    setNote('');
  };

  const isFraudBlocked = result?.status === 'blocked' || result?.result === 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Scan & Pay</h1>
          <p className="text-sm text-indigo-200/75 mt-0.5">
            Verify QR cryptographic signatures or pay directly via UPI ID
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#161938] border border-indigo-900/60">
          <button
            onClick={() => {
              setActiveTab('qr');
              resetAll();
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'qr'
                ? 'bg-gradient-to-r from-[#6366f1] to-[#7c3aed] text-white shadow-sm'
                : 'text-indigo-200/70 hover:text-white'
            }`}
          >
            <QrCode className="w-4 h-4" />
            Scan QR
          </button>
          <button
            onClick={() => {
              stopCamera();
              setActiveTab('upi');
              resetAll();
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'upi'
                ? 'bg-gradient-to-r from-[#6366f1] to-[#7c3aed] text-white shadow-sm'
                : 'text-indigo-200/70 hover:text-white'
            }`}
          >
            <AtSign className="w-4 h-4" />
            Pay via UPI ID
          </button>
        </div>
      </div>

      {/* QR Tab */}
      {activeTab === 'qr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Camera / Upload Scanner */}
          <div className="lg:col-span-6 fintech-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setScanMode('camera');
                  handleStartCamera();
                }}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all border ${
                  scanMode === 'camera'
                    ? 'bg-[#1d4ed8] text-white border-[#1d4ed8]'
                    : 'bg-zinc-50 text-[#09090b] border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <Camera className="w-4 h-4" />
                Camera Scan
              </button>
              <button
                onClick={() => {
                  stopCamera();
                  setScanMode('upload');
                  fileInputRef.current?.click();
                }}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all border ${
                  scanMode === 'upload'
                    ? 'bg-[#1d4ed8] text-white border-[#1d4ed8]'
                    : 'bg-zinc-50 text-[#09090b] border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <Upload className="w-4 h-4" />
                Upload QR Image
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <div id="qr-upload-temp" className="hidden" />

            {/* Scanner Viewport */}
            <div className="relative rounded-2xl bg-[#18181b] overflow-hidden min-h-[280px] flex flex-col items-center justify-center border border-zinc-800">
              <div id="qr-reader-container" className="w-full" />
              {!cameraActive && !verifying && (
                <div className="p-6 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-white/10 text-white flex items-center justify-center mx-auto">
                    {scanMode === 'camera' ? <Camera className="w-7 h-7" /> : <Upload className="w-7 h-7" />}
                  </div>
                  <p className="text-sm font-medium text-white">
                    {scanMode === 'camera' ? 'Ready to scan merchant QR' : 'Upload a QR screenshot or image'}
                  </p>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                    Every QR is checked through TrustPay’s 5-step HMAC & domain verification pipeline.
                  </p>
                  <button
                    onClick={scanMode === 'camera' ? handleStartCamera : () => fileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-semibold transition-colors"
                  >
                    {scanMode === 'camera' ? 'Start Camera' : 'Choose QR File'}
                  </button>
                </div>
              )}

              {verifying && (
                <div className="absolute inset-0 bg-[#18181b]/90 flex flex-col items-center justify-center gap-3">
                  <Loader2 className="w-8 h-8 text-[#1d4ed8] animate-spin" />
                  <p className="text-xs font-semibold text-white">Verifying cryptographic signature...</p>
                </div>
              )}
            </div>

            {cameraActive && (
              <button
                onClick={stopCamera}
                className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-semibold text-[#09090b] transition-colors"
              >
                Stop Camera
              </button>
            )}
          </div>

          {/* Right: QR Safety Result & Direct Payment */}
          <div className="lg:col-span-6 fintech-card p-5 sm:p-6 flex flex-col justify-between space-y-5">
            {!result ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-[#1d4ed8] flex items-center justify-center">
                  <QrCode className="w-7 h-7" />
                </div>
                <h3 className="text-base font-semibold text-[#09090b]">QR Safety Status</h3>
              </div>
            ) : paymentDone ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-6 space-y-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                    paymentDone.status === 'failed' || paymentDone.result === 0
                      ? 'bg-rose-50 text-rose-600'
                      : 'bg-emerald-50 text-emerald-600'
                  }`}
                >
                  {paymentDone.status === 'failed' || paymentDone.result === 0 ? (
                    <XCircle className="w-8 h-8" />
                  ) : (
                    <CheckCircle2 className="w-8 h-8" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#09090b]">
                    {paymentDone.status === 'queued'
                      ? 'Payment Queued Offline'
                      : paymentDone.status === 'failed' || paymentDone.result === 0
                      ? 'Payment Blocked (Fraud)'
                      : 'Payment Successful'}
                  </h3>
                  <p className="text-sm text-[#71717a] mt-1">
                    {formatCurrency(paymentDone.amount)} to {paymentDone.recipientName || result.merchantName}
                  </p>
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={resetAll}
                    className="px-4 py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-semibold flex items-center gap-2 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Scan Another
                  </button>
                  <button
                    onClick={() => navigate('/transactions')}
                    className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-[#09090b] text-xs font-semibold transition-colors"
                  >
                    View Passbook
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Binary Verdict Banner */}
                <div
                  className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                    isFraudBlocked
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {isFraudBlocked ? (
                      <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0" />
                    ) : (
                      <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-bold">
                        {isFraudBlocked ? 'Likely Fraud • Warning (0)' : 'Safe • Verified (1)'}
                      </p>
                      <p className="text-xs opacity-90">
                        {isFraudBlocked
                          ? result.warnings?.[0]?.description || result.reason || 'Suspicious or tampered QR detected — do not pay!'
                          : 'Verified TrustPay merchant — safe to proceed to payment'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setReportModalOpen(true)}
                    className="p-2 rounded-lg bg-white/80 hover:bg-white text-zinc-700 border border-zinc-200"
                    title="Report suspicious QR"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>

                {/* Fraud Warnings List (when Likely Fraud) */}
                {isFraudBlocked && result.warnings?.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1.5">
                    <p className="text-xs font-bold text-rose-800 uppercase tracking-wider">Security Warnings</p>
                    {result.warnings.map((w, idx) => (
                      <p key={idx} className="text-xs text-rose-700">
                        • {w.description}
                      </p>
                    ))}
                  </div>
                )}

                {/* Merchant Details */}
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#71717a]">Merchant</span>
                    <span className="font-semibold text-[#09090b]">
                      {result.payload?.merchantName || result.merchantName || 'Unknown / Unverified'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#71717a]">UPI ID / Target</span>
                    <span className="font-mono text-[#09090b]">
                      {result.payload?.recipientId || result.payload?.upiId || result.payload?.rawUrl || result.merchantUpi || '—'}
                    </span>
                  </div>
                </div>

                {/* Inline Payment Form (only if not blocked) */}
                {!isFraudBlocked ? (
                  <form onSubmit={handlePaySubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#09090b] mb-1">
                        Amount (INR)
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="Enter amount (e.g. 500)"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-300 text-sm font-semibold text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#09090b] mb-1">
                        Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Coffee, groceries, etc."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-300 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={paying}
                      className="w-full py-3 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                      {paying ? 'Processing...' : `Pay ${amount ? formatCurrency(Number(amount)) : 'Now'}`}
                    </button>
                  </form>
                ) : (
                  <button
                    onClick={resetAll}
                    className="w-full py-3 rounded-xl bg-[#18181b] hover:bg-zinc-800 text-white text-xs font-semibold transition-colors"
                  >
                    Clear & Scan Safe QR
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pay via UPI ID Tab */}
      {activeTab === 'upi' && (
        <div className="max-w-lg mx-auto fintech-card p-6 space-y-5">
          {paymentDone ? (
            <div className="text-center py-6 space-y-4">
              <div
                className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
                  paymentDone.status === 'failed' || paymentDone.result === 0
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {paymentDone.status === 'failed' || paymentDone.result === 0 ? (
                  <XCircle className="w-8 h-8" />
                ) : (
                  <CheckCircle2 className="w-8 h-8" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#09090b]">
                  {paymentDone.status === 'queued'
                    ? 'Queued for Offline Sync'
                    : paymentDone.status === 'failed' || paymentDone.result === 0
                    ? 'Payment Failed (Fraud)'
                    : 'Transfer Successful'}
                </h3>
                <p className="text-sm text-[#71717a] mt-1">
                  {formatCurrency(paymentDone.amount)} → {paymentDone.recipientUpi}
                </p>
              </div>
              <button
                onClick={resetAll}
                className="px-5 py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-semibold"
              >
                Make Another Transfer
              </button>
            </div>
          ) : (
            <form onSubmit={handlePaySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#09090b] mb-1.5">
                  Recipient UPI ID
                </label>
                <input
                  type="text"
                  required
                  value={upiIdInput}
                  onChange={(e) => setUpiIdInput(e.target.value)}
                  placeholder="e.g. bob.verma@trustpay"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-300 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#09090b] mb-1.5">
                  Amount (INR)
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="₹ 0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-300 text-sm font-semibold text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#09090b] mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="What is this payment for?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-zinc-300 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
                />
              </div>
              <button
                type="submit"
                disabled={paying}
                className="w-full py-3 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {paying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {paying ? 'Sending...' : 'Send Money'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Report Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-[#09090b]">Report Suspicious QR / UPI</h3>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setReportModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-100 text-xs font-semibold text-[#09090b]"
              >
                Cancel
              </button>
              <button
                onClick={handleReportFraud}
                disabled={reporting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                {reporting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
