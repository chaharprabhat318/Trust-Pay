import { useState, useEffect, useCallback } from 'react';

const OFFLINE_SIM_KEY = 'trustpay_sim_offline';

/**
 * Custom hook to track online/offline network status,
 * with a built-in demo simulator toggle for hackathon presentations.
 */
export default function useOnlineStatus() {
  const [browserOnline, setBrowserOnline] = useState(navigator.onLine);
  const [simulatedOffline, setSimulatedOffline] = useState(
    () => localStorage.getItem(OFFLINE_SIM_KEY) === 'true'
  );
  const [wasOffline, setWasOffline] = useState(false);

  const isOnline = browserOnline && !simulatedOffline;

  useEffect(() => {
    const handleOnline = () => {
      setBrowserOnline(true);
      setWasOffline(true);
      setTimeout(() => setWasOffline(false), 5000);
    };

    const handleOffline = () => {
      setBrowserOnline(false);
    };

    const handleSimChange = () => {
      const nextSim = localStorage.getItem(OFFLINE_SIM_KEY) === 'true';
      setSimulatedOffline(nextSim);
      if (!nextSim) {
        setWasOffline(true);
        setTimeout(() => setWasOffline(false), 5000);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('trustpay-offline-sim', handleSimChange);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('trustpay-offline-sim', handleSimChange);
    };
  }, []);

  const toggleSimulatedOffline = useCallback(() => {
    const current = localStorage.getItem(OFFLINE_SIM_KEY) === 'true';
    localStorage.setItem(OFFLINE_SIM_KEY, String(!current));
    window.dispatchEvent(new Event('trustpay-offline-sim'));
  }, []);

  return { isOnline, wasOffline, simulatedOffline, toggleSimulatedOffline };
}
