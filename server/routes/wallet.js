/**
 * TrustPay - Wallet Routes (In-Memory Store)
 */

const express = require('express');
const auth = require('../middleware/auth');

const router = express.Router();

function buildWalletResponse(user) {
  const availableBalance = Math.max(0, user.walletBalance - user.reservedBalance);
  return {
    balance: user.walletBalance,
    walletBalance: user.walletBalance,
    reservedBalance: user.reservedBalance,
    availableBalance,
    offlineBalance: user.offlineBalance || 0,
    securityScore: user.securityScore,
    upiId: user.upiId
  };
}

router.get('/balance', auth, (req, res) => {
  res.json({
    success: true,
    wallet: buildWalletResponse(req.user)
  });
});

router.post('/add-funds', auth, (req, res) => {
  const amount = Number(req.body.amount);
  if (!amount || amount <= 0 || amount > 100000) {
    return res.status(400).json({
      success: false,
      message: 'Amount must be between ₹1 and ₹1,00,000.'
    });
  }

  req.user.walletBalance += amount;

  res.json({
    success: true,
    message: `₹${amount.toLocaleString('en-IN')} added to your TrustPay wallet.`,
    wallet: buildWalletResponse(req.user)
  });
});

/**
 * POST /api/wallet/offline-topup
 * Transfer funds from Main Wallet into the Offline ECDSA Vault (like UPI Lite).
 */
router.post('/offline-topup', auth, (req, res) => {
  const amount = Number(req.body.amount);
  if (!amount || amount <= 0 || amount > 10000) {
    return res.status(400).json({
      success: false,
      message: 'Offline top-up must be between ₹1 and ₹10,000.'
    });
  }

  const available = req.user.walletBalance - req.user.reservedBalance;
  if (amount > available) {
    return res.status(400).json({
      success: false,
      message: `Insufficient available balance (₹${available.toLocaleString('en-IN')}).`
    });
  }

  req.user.walletBalance -= amount;
  req.user.offlineBalance = (req.user.offlineBalance || 0) + amount;

  res.json({
    success: true,
    message: `₹${amount.toLocaleString('en-IN')} loaded into your Offline Wallet!`,
    wallet: buildWalletResponse(req.user)
  });
});

module.exports = router;
