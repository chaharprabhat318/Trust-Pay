import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Auth / Profile
export const login = (data) => api.post('/auth/login', data);
export const register = (data) => api.post('/auth/register', data);
export const getMe = () => api.get('/auth/me');

// Wallet
export const getBalance = () => api.get('/wallet/balance');
export const addFunds = (data) => api.post('/wallet/add-funds', data);
export const topUpOfflineWallet = (data) => api.post('/wallet/offline-topup', data);

// Transactions
export const createTransaction = (data) => api.post('/transactions', data);
export const getTransactions = (params) => api.get('/transactions', { params });
export const getTransactionStats = () => api.get('/transactions/stats');
export const getTransaction = (id) => api.get(`/transactions/${id}`);

// QR
export const generateQR = (data) => api.post('/qr/generate', data);
export const verifyQR = (data) => api.post('/qr/verify', data);
export const processScanResult = (data) => api.post('/qr/scan', data);

// Fraud
export const getFraudAlerts = (params) => api.get('/fraud/alerts', { params });
export const getFraudNetwork = (params) => api.get('/fraud/network', { params });
export const submitFraudReport = (data) => api.post('/fraud/report', data);
export const getFraudStats = () => api.get('/fraud/stats');

export default api;
