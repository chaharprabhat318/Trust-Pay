/**
 * TrustPay - Transaction Routes (In-Memory Store)
 */

const express = require('express');
const store = require('../store');
const auth = require('../middleware/auth');
const fraudCheck = require('../middleware/fraud');

const router = express.Router();

function resolveRecipient(req, res, next) {
  const { receiverId, recipientUpi, upiId } = req.body;
  const lookup = (recipientUpi || upiId || receiverId || '').trim();

  if (!lookup) {
    return res.status(400).json({
      success: false,
      message: 'Recipient ID or UPI ID is required.'
    });
  }

  let receiver = store.findUserByLookup(lookup);
  if (!receiver) {
    // If paying a merchant UPI (e.g. coffeehouse@trustpay), route settlement to Bob's demo account
    const merchant = store.findMerchant(lookup);
    if (merchant) {
      receiver = store.findUserById('user_bob');
      if (!req.body.merchantName) req.body.merchantName = merchant.name;
    }
  }

  if (!receiver) {
    return res.status(404).json({
      success: false,
      message: `Recipient "${lookup}" not found. Try bob@trustpay, charlie@trustpay, or coffeehouse@trustpay.`
    });
  }

  if (receiver._id === req.user._id) {
    return res.status(400).json({
      success: false,
      message: 'Cannot send money to your own account.'
    });
  }

  req.body.receiverId = receiver._id;
  req.receiverUser = receiver;
  next();
}

router.post('/', auth, resolveRecipient, fraudCheck, (req, res) => {
  const amount = Number(req.body.amount);
  const {
    type = 'payment',
    merchantName = '',
    paymentRequestId = '',
    qrVerified = false,
    offlineTransaction = false,
    note = '',
    signature = ''
  } = req.body;

  if (!amount || amount <= 0) {
    return res.status(400).json({ success: false, message: 'Invalid transaction amount.' });
  }

  const sender = req.user;
  const receiver = req.receiverUser;
  const availableBalance = offlineTransaction
    ? (sender.offlineBalance ?? 0)
    : (sender.walletBalance - sender.reservedBalance);

  if (!offlineTransaction && amount > availableBalance) {
    return res.status(400).json({
      success: false,
      message: `Insufficient available balance (₹${availableBalance.toLocaleString('en-IN')}).`
    });
  }

  const { decision } = req.fraudAnalysis;
  const isFraud = decision === 'block' || decision === 'flag';
  const result = isFraud ? 0 : 1;
  const status = isFraud ? 'failed' : 'completed';

  const newTxn = {
    _id: store.createId('txn'),
    sender: sender._id,
    receiver: receiver._id,
    amount,
    type,
    status,
    result,
    isFraud,
    tag: isFraud ? 'Fraud' : 'Safe',
    merchantName: merchantName || receiver.name,
    paymentRequestId,
    qrVerified: Boolean(qrVerified),
    offlineTransaction: Boolean(offlineTransaction),
    syncStatus: 'synced',
    metadata: { note, signature: signature || undefined },
    createdAt: new Date().toISOString()
  };

  store.transactions.unshift(newTxn);

  if (result === 1) {
    if (offlineTransaction) {
      sender.offlineBalance = Math.max(0, (sender.offlineBalance || 0) - amount);
    } else {
      sender.walletBalance -= amount;
    }
    receiver.walletBalance += amount;
  }

  const populated = store.populateTransaction(newTxn);

  if (result === 0) {
    return res.status(403).json({
      success: false,
      result: 0,
      isFraud: true,
      tag: 'Fraud',
      blocked: true,
      message: 'Payment Failed — Fraud detected.',
      transaction: populated
    });
  }

  res.status(201).json({
    success: true,
    result: 1,
    isFraud: false,
    message: 'Payment Successful.',
    transaction: populated
  });
});

router.get('/stats', auth, (req, res) => {
  const userId = req.user._id;
  const allTxns = store.transactions.filter(
    (t) => t.sender === userId || t.receiver === userId
  );

  let totalSent = 0;
  let totalReceived = 0;
  let flaggedCount = 0;
  let protectedAmount = 0;
  const byStatus = { completed: 0, pending: 0, held: 0, flagged: 0, failed: 0 };

  for (const txn of allTxns) {
    byStatus[txn.status] = (byStatus[txn.status] || 0) + 1;
    const isSender = txn.sender === userId;

    if (txn.status === 'completed') {
      if (isSender) totalSent += txn.amount;
      else totalReceived += txn.amount;
    }

    if (['flagged', 'held', 'failed'].includes(txn.status) || txn.riskScore > 40) {
      flaggedCount += 1;
      if (['failed', 'held'].includes(txn.status)) protectedAmount += txn.amount;
    }
  }

  const dailyActivity = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayKey = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });

    const dayTxns = allTxns.filter(
      (t) => new Date(t.createdAt).toISOString().slice(0, 10) === dayKey
    );
    const sent = dayTxns
      .filter((t) => t.sender === userId && t.status === 'completed')
      .reduce((s, t) => s + t.amount, 0);
    const received = dayTxns
      .filter((t) => t.receiver === userId && t.status === 'completed')
      .reduce((s, t) => s + t.amount, 0);

    dailyActivity.push({
      day: label,
      date: dayKey,
      sent,
      received,
      volume: sent + received,
      count: dayTxns.length
    });
  }

  res.json({
    success: true,
    stats: {
      totalCount: allTxns.length,
      totalSent,
      totalReceived,
      flaggedCount,
      protectedAmount,
      byStatus,
      dailyActivity
    }
  });
});

router.get('/', auth, (req, res) => {
  const userId = req.user._id;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const { filter = 'all', search = '' } = req.query;

  let list = store.transactions.filter(
    (t) => t.sender === userId || t.receiver === userId
  );

  if (filter === 'sent') {
    list = list.filter((t) => t.sender === userId);
  } else if (filter === 'received') {
    list = list.filter((t) => t.receiver === userId);
  } else if (filter === 'flagged') {
    list = list.filter((t) => ['flagged', 'held', 'failed'].includes(t.status) || t.riskScore > 40);
  }

  if (search) {
    const q = search.toLowerCase();
    list = list.filter((t) => (t.merchantName || '').toLowerCase().includes(q));
  }

  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const total = list.length;
  const paged = list.slice((page - 1) * limit, page * limit).map(store.populateTransaction);

  res.json({
    success: true,
    transactions: paged,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1
    }
  });
});

router.get('/:id', auth, (req, res) => {
  const txn = store.transactions.find((t) => t._id === req.params.id);
  if (!txn) {
    return res.status(404).json({ success: false, message: 'Transaction not found.' });
  }
  res.json({ success: true, transaction: store.populateTransaction(txn) });
});

module.exports = router;
