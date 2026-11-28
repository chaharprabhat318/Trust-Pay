import { useState, useEffect, useCallback } from 'react';
import { getBalance } from '../services/api';

/**
 * Custom hook to fetch and manage wallet balance data.
 * @returns {{ balance: number|null, wallet: object|null, loading: boolean, error: string|null, refresh: () => void }}
 */
export default function useWallet() {
  const [wallet, setWallet] = useState(null);
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchBalance = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getBalance();
      const data = res.data.wallet || res.data;
      setWallet(data);
      setBalance(data.balance ?? data.amount ?? 0);
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to fetch balance';
      setError(message);
      console.error('useWallet error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  const refresh = useCallback(() => {
    fetchBalance();
  }, [fetchBalance]);

  return { balance, wallet, loading, error, refresh };
}
