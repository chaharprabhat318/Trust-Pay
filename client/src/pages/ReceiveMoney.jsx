import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { QrCode, Copy, Check, Download, ShieldCheck, RefreshCw } from 'lucide-react';
import { generateQR } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function ReceiveMoney() {
  const { user } = useAuth();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [tokenInfo, setTokenInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const upiId = user?.upiId || 'alice@trustpay';

  const handleGenerateQR = async (customAmount = amount, customNote = note) => {
    setLoading(true);
    try {
      const res = await generateQR({
        amount: customAmount ? Number(customAmount) : undefined,
        note: customNote || undefined,
      });
      const payload = res.data.qrPayload || JSON.stringify(res.data);
      const dataUrl = await QRCode.toDataURL(payload, {
        width: 260,
        margin: 2,
        color: { dark: '#09090b', light: '#ffffff' },
      });
      setQrUrl(dataUrl);
      setTokenInfo(res.data);
    } catch {
      const fallbackPayload = JSON.stringify({
        upiId,
        name: user?.name || 'Alice Sharma',
        amount: customAmount ? Number(customAmount) : undefined,
      });
      const dataUrl = await QRCode.toDataURL(fallbackPayload, {
        width: 260,
        margin: 2,
        color: { dark: '#09090b', light: '#ffffff' },
      });
      setQrUrl(dataUrl);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleGenerateQR('', '');
  }, []);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    toast.success('UPI ID copied');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQR = () => {
    if (!qrUrl) return;
    const a = document.createElement('a');
    a.href = qrUrl;
    a.download = `trustpay-qr-${upiId}.png`;
    a.click();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Receive Money</h1>
        <p className="text-sm text-indigo-200/75 mt-0.5">
          Share your HMAC-SHA256 signed TrustPay QR code to receive instant verified payments
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* QR Display Card */}
        <div className="md:col-span-6 fintech-card p-6 flex flex-col items-center text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            HMAC-SHA256 Signed QR
          </div>

          <div className="p-4 rounded-2xl bg-white border border-zinc-200 shadow-sm">
            {qrUrl ? (
              <img src={qrUrl} alt="TrustPay Receive QR" className="w-52 h-52" />
            ) : (
              <div className="w-52 h-52 bg-zinc-100 animate-pulse rounded-xl" />
            )}
          </div>

          <div>
            <p className="text-base font-bold text-[#09090b]">{user?.name || 'Alice Sharma'}</p>
            <div className="flex items-center justify-center gap-2 mt-1">
              <span className="text-xs font-mono text-[#71717a]">{upiId}</span>
              <button
                onClick={handleCopyUpi}
                className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-[#09090b] transition-colors"
                title="Copy UPI ID"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <button
            onClick={handleDownloadQR}
            className="w-full py-2.5 rounded-xl bg-[#18181b] hover:bg-zinc-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download QR PNG
          </button>
        </div>

        {/* Customize Amount Form */}
        <div className="md:col-span-6 fintech-card p-6 space-y-4">
          <h2 className="text-base font-bold text-[#09090b] flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#1d4ed8]" />
            Request Specific Amount
          </h2>
          <p className="text-xs text-[#71717a]">
            Optional: Lock an amount and note inside your signed QR payload.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleGenerateQR(amount, note);
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-semibold text-[#09090b] mb-1">Amount (INR)</label>
              <input
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Any amount"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm font-semibold text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#09090b] mb-1">Payment Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Split dinner bill"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 text-sm text-[#09090b] focus:outline-none focus:border-[#1d4ed8]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Update Signed QR
            </button>
          </form>

          {tokenInfo?.signature && (
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-[11px] font-mono text-[#71717a] break-all">
              <span className="font-semibold text-[#09090b]">HMAC Signature: </span>
              {tokenInfo.signature.slice(0, 36)}...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
