/**
 * TrustPay - Fraud Detection & Network Routes (In-Memory Store)
 */

const express = require('express');
const auth = require('../middleware/auth');
const store = require('../store');
const { analyzeTransactionPattern, generateFraudNetworkData } = require('../services/fraudEngine');

const router = express.Router();

router.get('/alerts', auth, (req, res) => {
  const userId = req.user._id;
  const flaggedTxns = store.transactions
    .filter((t) => (t.sender === userId || t.receiver === userId) && t.riskScore > 30)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const alerts = flaggedTxns.map((txn) => {
    const receiver = store.findUserById(txn.receiver);
    return {
      id: txn._id,
      type: txn.status === 'failed' ? 'blocked_transaction' : 'suspicious_activity',
      severity: txn.riskScore > 70 ? 'critical' : txn.riskScore > 40 ? 'high' : 'medium',
      title:
        txn.status === 'failed'
          ? `Blocked payment of ₹${txn.amount.toLocaleString('en-IN')} to ${txn.merchantName || receiver?.name || 'Unknown'}`
          : `Elevated risk (${txn.riskScore}/100) on ₹${txn.amount.toLocaleString('en-IN')} payment`,
      description:
        txn.riskFactors.map((f) => f.description).join(' • ') ||
        'Anomalous transaction behavior detected.',
      riskScore: txn.riskScore,
      amount: txn.amount,
      status: txn.status,
      actionTaken: txn.status === 'failed' ? 'Blocked' : txn.status === 'held' ? 'Held for Review' : 'Monitored',
      createdAt: txn.createdAt
    };
  });

  res.json({ success: true, alerts });
});

async function handleNetworkRequest(req, res) {
  const targetUserId = req.params.userId || req.user._id;
  const network = await generateFraudNetworkData(targetUserId);
  res.json({ success: true, ...network });
}

router.get('/network', auth, handleNetworkRequest);
router.get('/network/:userId', auth, handleNetworkRequest);

router.post('/report', auth, (req, res) => {
  const { reportedUserId, reportedMerchantId, merchantName, transactionId, type = 'fake_qr', description, evidence = [] } = req.body;

  if (!description) {
    return res.status(400).json({ success: false, message: 'Description is required for a fraud report.' });
  }

  let merchantDoc = null;
  if (reportedMerchantId) merchantDoc = store.findMerchant(reportedMerchantId);
  else if (merchantName) merchantDoc = store.findMerchant(merchantName);

  const report = {
    _id: store.createId('rep'),
    reporter: req.user._id,
    reportedUser: reportedUserId || undefined,
    reportedMerchant: merchantDoc ? merchantDoc._id : undefined,
    transaction: transactionId || undefined,
    type,
    description,
    evidence,
    status: 'investigating',
    createdAt: new Date().toISOString()
  };

  store.fraudReports.unshift(report);

  if (merchantDoc) {
    merchantDoc.reportCount += 1;
    merchantDoc.trustScore = Math.max(0, merchantDoc.trustScore - 15);
  }

  res.status(201).json({
    success: true,
    message: 'Fraud report submitted and merchant trust score updated.',
    report
  });
});

router.get('/stats', auth, async (req, res) => {
  const userId = req.user._id;
  const txns = store.transactions.filter((t) => t.sender === userId || t.receiver === userId);

  const totalAlerts = txns.filter((t) => t.riskScore > 30).length;
  const blockedTxns = txns.filter((t) => t.status === 'failed' || t.riskScore > 70);
  const protectedAmount = blockedTxns.reduce((sum, t) => sum + t.amount, 0);
  const avgRiskScore =
    txns.length > 0
      ? Math.round(txns.reduce((sum, t) => sum + (t.riskScore || 0), 0) / txns.length)
      : 0;

  const distribution = [
    { name: 'Low Risk (0-25)', value: txns.filter((t) => t.riskScore <= 25).length, color: '#10b981' },
    { name: 'Medium (26-50)', value: txns.filter((t) => t.riskScore > 25 && t.riskScore <= 50).length, color: '#f59e0b' },
    { name: 'High (51-75)', value: txns.filter((t) => t.riskScore > 50 && t.riskScore <= 75).length, color: '#f97316' },
    { name: 'Critical (76-100)', value: txns.filter((t) => t.riskScore > 75).length, color: '#ef4444' }
  ];

  const patternAnalysis = await analyzeTransactionPattern(userId);

  res.json({
    success: true,
    stats: {
      totalAlerts,
      blockedCount: blockedTxns.length,
      avgRiskScore,
      protectedAmount,
      reportsCount: store.fraudReports.length,
      distribution,
      patternAnalysis
    }
  });
});

module.exports = router;
