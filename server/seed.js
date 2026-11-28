/**
 * TrustPay - Database Seed Script
 * Populates demo users, merchants (verified & suspicious), sample transactions,
 * and fraud reports for immediate hackathon demonstration.
 */

const dotenv = require('dotenv');
const connectDB = require('./config/db');
const User = require('./models/User');
const Merchant = require('./models/Merchant');
const Transaction = require('./models/Transaction');
const FraudReport = require('./models/FraudReport');

dotenv.config();

async function seedDatabase(closeConnection = false) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    console.log('ℹ️  Database already seeded. Skipping.');
    if (closeConnection) process.exit(0);
    return;
  }

  console.log('🌱 Seeding TrustPay demo data...');

  const alice = await User.create({
    name: 'Alice Sharma',
    email: 'alice@trustpay.com',
    password: 'password123',
    phone: '+91 98765 43210',
    upiId: 'alice@trustpay',
    walletBalance: 45250,
    reservedBalance: 1500,
    securityScore: 92
  });

  const bob = await User.create({
    name: 'Bob Verma',
    email: 'bob@trustpay.com',
    password: 'password123',
    phone: '+91 98765 43211',
    upiId: 'bob@trustpay',
    walletBalance: 28000,
    reservedBalance: 0,
    securityScore: 86
  });

  const charlie = await User.create({
    name: 'Charlie Nair',
    email: 'charlie@trustpay.com',
    password: 'password123',
    phone: '+91 98765 43212',
    upiId: 'charlie@trustpay',
    walletBalance: 15000,
    reservedBalance: 0,
    securityScore: 34
  });

  const coffeeHouse = await Merchant.create({
    name: 'Coffee House',
    upiId: 'coffeehouse@trustpay',
    category: 'Food & Beverage',
    verified: true,
    trustScore: 92,
    reportCount: 0,
    totalTransactions: 1420,
    flaggedTransactions: 2
  });

  const quickElectronics = await Merchant.create({
    name: 'Quick Electronics',
    upiId: 'quickelec@trustpay',
    category: 'Electronics',
    verified: true,
    trustScore: 78,
    reportCount: 0,
    totalTransactions: 530,
    flaggedTransactions: 5
  });

  const shadyDeals = await Merchant.create({
    name: 'ShadyDeals Online',
    upiId: 'shadydeals@trustpay',
    category: 'Unverified Retail',
    verified: false,
    trustScore: 15,
    reportCount: 4,
    totalTransactions: 38,
    flaggedTransactions: 21
  });

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const sampleTxns = await Transaction.create([
    {
      sender: alice._id,
      receiver: bob._id,
      amount: 450,
      type: 'payment',
      status: 'completed',
      riskScore: 8,
      riskFactors: [],
      merchantName: 'Coffee House',
      qrVerified: true,
      createdAt: new Date(now - 5 * day)
    },
    {
      sender: bob._id,
      receiver: alice._id,
      amount: 3200,
      type: 'transfer',
      status: 'completed',
      riskScore: 12,
      riskFactors: [],
      merchantName: 'Bob Verma',
      qrVerified: false,
      createdAt: new Date(now - 3 * day)
    },
    {
      sender: alice._id,
      receiver: quickElectronics._id ? bob._id : bob._id,
      amount: 6499,
      type: 'payment',
      status: 'completed',
      riskScore: 22,
      riskFactors: [
        { factor: 'elevated_amount', score: 15, description: 'Amount ₹6,499 exceeds ₹5,000' }
      ],
      merchantName: 'Quick Electronics',
      qrVerified: true,
      createdAt: new Date(now - 2 * day)
    },
    {
      sender: alice._id,
      receiver: charlie._id,
      amount: 12500,
      type: 'payment',
      status: 'held',
      riskScore: 55,
      riskFactors: [
        { factor: 'unusual_amount', score: 25, description: 'High transaction amount: ₹12,500' },
        { factor: 'new_recipient', score: 10, description: 'First transaction with this recipient' },
        { factor: 'low_security_receiver', score: 15, description: 'Receiver security score: 34/100' }
      ],
      merchantName: 'Charlie Nair',
      qrVerified: false,
      createdAt: new Date(now - 1 * day)
    },
    {
      sender: alice._id,
      receiver: charlie._id,
      amount: 24999,
      type: 'payment',
      status: 'failed',
      riskScore: 85,
      riskFactors: [
        { factor: 'unusual_amount', score: 25, description: 'High transaction amount: ₹24,999' },
        { factor: 'suspicious_merchant', score: 25, description: 'Merchant "ShadyDeals Online" has trust score 15/100' },
        { factor: 'recipient_reports', score: 30, description: 'Recipient has active fraud reports' }
      ],
      merchantName: 'ShadyDeals Online',
      qrVerified: false,
      createdAt: new Date(now - 3 * 60 * 60 * 1000)
    }
  ]);

  await FraudReport.create({
    reporter: alice._id,
    reportedUser: charlie._id,
    reportedMerchant: shadyDeals._id,
    transaction: sampleTxns[4]._id,
    type: 'fake_qr',
    description: 'QR code redirected to a suspicious phishing domain claiming to be Quick Electronics.',
    status: 'investigating',
    evidence: ['mismatched_merchant_name', 'external_url_in_qr']
  });

  console.log('✅ Seed complete! Demo login: alice@trustpay.com / password123');
  if (closeConnection) process.exit(0);
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase(true))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = seedDatabase;
