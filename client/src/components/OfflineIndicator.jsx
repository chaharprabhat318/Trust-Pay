import React, { useEffect, useState, useCallback, useRef } from 'react';
import { WifiOff, Wifi, RefreshCw } from 'lucide-react';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { getPendingTransactions, processOfflineQueue } from '../services/offline';
import { createTransaction } from '../services/api';
import toast from 'react-hot-toast';

export default function OfflineIndicator() {
  const { isOnline, wasOffline } = useOnlineStatus();
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);
  const retryCountRef = useRef(0);

  const refreshPending = useCallback(async () => {
    try {
      const pending = await getPendingTransactions();
      setPendingCount(pending.length);
      if (pending.length === 0) retryCountRef.current = 0;
    } catch {
      setPendingCount(0);
    }
  }, []);

  const handleSync = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const result = await processOfflineQueue(async (txn) => {
        await createTransaction({
          recipientUpi: txn.recipientUpi,
          merchantName: txn.merchantName,
          amount: txn.amount,
          note: txn.note || 'Offline ECDSA Payment',
          paymentRequestId: txn.paymentRequestId || '',
          qrVerified: true,
          offlineTransaction: true,
          signature: txn.signature || '',
        });
      });
      if (result.synced > 0) {
        retryCountRef.current = 0;
        toast.success(`Synced & completed ${result.synced} offline payment(s)!`);
      }
      if (result.failed > 0) {
        if (retryCountRef.current < 3) {
          retryCountRef.current += 1;
          setTimeout(() => {
            if (navigator.onLine) handleSync();
          }, 4000);
        } else {
          toast.error(`${result.failed} offline payment(s) could not sync.`);
        }
      }
      await refreshPending();
    } catch {
      if (retryCountRef.current < 3) {
        retryCountRef.current += 1;
        setTimeout(() => {
          if (navigator.onLine) handleSync();
        }, 4000);
      } else {
        toast.error('Some offline transactions failed to sync.');
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [refreshPending]);

  useEffect(() => {
    refreshPending();
    window.addEventListener('trustpay-synced', refreshPending);
    return () => window.removeEventListener('trustpay-synced', refreshPending);
  }, [isOnline, refreshPending]);

  useEffect(() => {
    if (!isOnline || pendingCount === 0) return;
    const timer = setTimeout(() => {
      handleSync();
    }, 1200);
    return () => clearTimeout(timer);
  }, [isOnline, pendingCount, handleSync]);

  if (isOnline && !wasOffline && pendingCount === 0) return null;

  if (!isOnline) {
    return (
      <div className="bg-[#1e1b4b]/90 border-b border-indigo-500/30 px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm text-indigo-100">
        <div className="flex items-center gap-2.5">
          <WifiOff className="w-4 h-4 text-[#818cf8] shrink-0" />
          <span>
            <strong>Offline Mode Active:</strong> ECDSA-signed payments are queued in IndexedDB and will auto-sync.
          </span>
        </div>
        {pendingCount > 0 && (
          <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 text-indigo-100 font-bold shrink-0">
            {pendingCount} queued
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm text-emerald-900">
      <div className="flex items-center gap-2.5">
        <Wifi className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          Back online! {pendingCount > 0 ? `${pendingCount} offline payment(s) ready to settle.` : 'All payments synced.'}
        </span>
      </div>
      {pendingCount > 0 && (
        <button
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
        </button>
      )}
    </div>
  );
}
