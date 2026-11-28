import React, { createContext, useContext, useState, useEffect } from 'react';
import { getMe } from '../services/api';

const AuthContext = createContext(null);

const FALLBACK_USER = {
  id: 'user_alice',
  _id: 'user_alice',
  name: 'Alice Sharma',
  email: 'alice@trustpay.com',
  phone: '+91 98765 43210',
  upiId: 'alice@trustpay',
  walletBalance: 45250,
  reservedBalance: 1500,
  securityScore: 92,
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(FALLBACK_USER);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function syncUser() {
      try {
        const res = await getMe();
        if (res.data?.user) {
          setUser(res.data.user);
        }
      } catch {
        // Keep fallback user if offline
      }
    }
    syncUser();
  }, []);

  const value = {
    user,
    token: 'demo-token',
    login: async () => ({ user }),
    register: async () => ({ user }),
    logout: () => {},
    loading,
    isAuthenticated: true,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
