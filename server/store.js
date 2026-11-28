/**
 * TrustPay - In-Memory Store (Zero-DBMS Demo Backend)
 * Pre-seeded with realistic users, merchants, transactions, and fraud reports
 * so the full-stack app works immediately without requiring MongoDB.
 */

const { v4: uuidv4 } = require('uuid');

const now = Date.now();
const day = 24 * 60 * 60 * 1000;

const users = [
  {
    _id: 'user_alice',
    name: 'Alice Sharma',
    email: 'alice@trustpay.com',
    phone: '+91 98765 43210',
    upiId: 'alice@trustpay',
    walletBalance: 45250,
    reservedBalance: 0,
    offlineBalance: 1500,
    securityScore: 92,
    createdAt: new Date(now - 60 * day).toISOString()
  },
  {
    _id: 'user_bob',
    name: 'Bob Verma',
    email: 'bob@trustpay.com',
    phone: '+91 98765 43211',
    upiId: 'bob@trustpay',
    walletBalance: 28000,
    reservedBalance: 0,
    securityScore: 86,
    createdAt: new Date(now - 45 * day).toISOString()
  },
  {
    _id: 'user_charlie',
    name: 'Charlie Nair',
    email: 'charlie@trustpay.com',
    phone: '+91 98765 43212',
    upiId: 'charlie@trustpay',
    walletBalance: 15000,
    reservedBalance: 0,
    securityScore: 34,
    createdAt: new Date(now - 10 * day).toISOString()
  }
];

const merchants = [
  {
    _id: 'merch_coffee',
    name: 'Coffee House',
    upiId: 'coffeehouse@trustpay',
    category: 'Food & Beverage',
    verified: true,
    trustScore: 92,
    reportCount: 0,
    totalTransactions: 1420,
    flaggedTransactions: 2,
    registeredSince: new Date(now - 365 * day).toISOString()
  },
  {
    _id: 'merch_elec',
    name: 'Quick Electronics',
    upiId: 'quickelec@trustpay',
    category: 'Electronics',
    verified: true,
    trustScore: 78,
    reportCount: 0,
    totalTransactions: 530,
    flaggedTransactions: 5,
    registeredSince: new Date(now - 180 * day).toISOString()
  },
  {
    _id: 'merch_shady',
    name: 'ShadyDeals Online',
    upiId: 'shadydeals@trustpay',
    category: 'Unverified Retail',
    verified: false,
    trustScore: 15,
    reportCount: 4,
    totalTransactions: 38,
    flaggedTransactions: 21,
    registeredSince: new Date(now - 5 * day).toISOString()
  }
];

const transactions = [
  {
    _id: 'txn_1',
    sender: 'user_alice',
    receiver: 'user_bob',
    amount: 450,
    type: 'payment',
    status: 'completed',
    result: 1,
    isFraud: false,
    tag: 'Safe',
    riskScore: 8,
    riskFactors: [],
    merchantName: 'Coffee House',
    paymentRequestId: 'PR-SEED-001',
    qrVerified: true,
    offlineTransaction: false,
    syncStatus: 'synced',
    metadata: { note: 'Morning espresso & croissant' },
    createdAt: new Date(now - 5 * day).toISOString()
  },
  {
    _id: 'txn_2',
    sender: 'user_bob',
    receiver: 'user_alice',
    amount: 3200,
    type: 'transfer',
    status: 'completed',
    result: 1,
    isFraud: false,
    tag: 'Safe',
    riskScore: 12,
    riskFactors: [],
    merchantName: 'Bob Verma',
    paymentRequestId: '',
    qrVerified: false,
    offlineTransaction: false,
    syncStatus: 'synced',
    metadata: { note: 'Dinner split' },
    createdAt: new Date(now - 3 * day).toISOString()
  },
  {
    _id: 'txn_3',
    sender: 'user_alice',
    receiver: 'user_bob',
    amount: 6499,
    type: 'payment',
    status: 'completed',
    result: 1,
    isFraud: false,
    tag: 'Safe',
    riskScore: 22,
    riskFactors: [
      { factor: 'elevated_amount', score: 15, description: 'Amount ₹6,499 exceeds ₹5,000' }
    ],
    merchantName: 'Quick Electronics',
    paymentRequestId: 'PR-SEED-003',
    qrVerified: true,
    offlineTransaction: false,
    syncStatus: 'synced',
    metadata: { note: 'Wireless earbuds' },
    createdAt: new Date(now - 2 * day).toISOString()
  },
  {
    _id: 'txn_4',
    sender: 'user_alice',
    receiver: 'user_charlie',
    amount: 12500,
    type: 'payment',
    status: 'failed',
    result: 0,
    isFraud: true,
    tag: 'Fraud',
    riskScore: 55,
    riskFactors: [
      { factor: 'unusual_amount', score: 25, description: 'High transaction amount: ₹12,500' },
      { factor: 'new_recipient', score: 10, description: 'First transaction with this recipient' },
      { factor: 'low_security_receiver', score: 15, description: 'Receiver security score: 34/100' }
    ],
    merchantName: 'Charlie Nair',
    paymentRequestId: '',
    qrVerified: false,
    offlineTransaction: false,
    syncStatus: 'synced',
    metadata: { note: 'Urgent transfer' },
    createdAt: new Date(now - 1 * day).toISOString()
  },
  {
    _id: 'txn_5',
    sender: 'user_alice',
    receiver: 'user_charlie',
    amount: 24999,
    type: 'payment',
    status: 'failed',
    result: 0,
    isFraud: true,
    tag: 'Fraud',
    riskScore: 85,
    riskFactors: [
      { factor: 'unusual_amount', score: 25, description: 'High transaction amount: ₹24,999' },
      { factor: 'suspicious_merchant', score: 25, description: 'Merchant "ShadyDeals Online" has trust score 15/100' },
      { factor: 'recipient_reports', score: 30, description: 'Recipient has active fraud reports' }
    ],
    merchantName: 'ShadyDeals Online',
    paymentRequestId: 'PR-SEED-005',
    qrVerified: false,
    offlineTransaction: false,
    syncStatus: 'synced',
    metadata: { note: 'Flash sale checkout' },
    createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString()
  }
];

const fraudReports = [
  {
    _id: 'rep_1',
    reporter: 'user_alice',
    reportedUser: 'user_charlie',
    reportedMerchant: 'merch_shady',
    transaction: 'txn_5',
    type: 'fake_qr',
    description: 'QR code redirected to a suspicious phishing domain claiming to be Quick Electronics.',
    status: 'investigating',
    evidence: ['mismatched_merchant_name', 'external_url_in_qr'],
    createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString()
  }
];

function findUserById(id) {
  return users.find((u) => u._id === id) || null;
}

function findUserByLookup(lookup) {
  if (!lookup) return null;
  const q = String(lookup).trim().toLowerCase();
  return (
    users.find(
      (u) => u._id === lookup || u.upiId.toLowerCase() === q || u.email.toLowerCase() === q
    ) || null
  );
}

function findMerchant(lookup) {
  if (!lookup) return null;
  const q = String(lookup).trim().toLowerCase();
  return (
    merchants.find(
      (m) =>
        m._id === lookup ||
        m.upiId.toLowerCase() === q ||
        m.name.toLowerCase().includes(q)
    ) || null
  );
}

function populateTransaction(txn) {
  const sender = findUserById(txn.sender);
  const receiver = findUserById(txn.receiver);
  return {
    ...txn,
    sender: sender ? { _id: sender._id, name: sender.name, email: sender.email, upiId: sender.upiId } : txn.sender,
    receiver: receiver ? { _id: receiver._id, name: receiver.name, email: receiver.email, upiId: receiver.upiId } : txn.receiver
  };
}

function createId(prefix) {
  return `${prefix}_${uuidv4().slice(0, 8)}`;
}

module.exports = {
  users,
  merchants,
  transactions,
  fraudReports,
  findUserById,
  findUserByLookup,
  findMerchant,
  populateTransaction,
  createId
};
