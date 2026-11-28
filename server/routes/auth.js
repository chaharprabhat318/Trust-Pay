/**
 * TrustPay - Auth Routes (Demo Mode, No Login Gate)
 */

const express = require('express');
const store = require('../store');
const auth = require('../middleware/auth');

const router = express.Router();

function formatUser(user) {
  return {
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    upiId: user.upiId,
    walletBalance: user.walletBalance,
    reservedBalance: user.reservedBalance,
    availableBalance: user.walletBalance - user.reservedBalance,
    securityScore: user.securityScore,
    createdAt: user.createdAt
  };
}

router.get('/me', auth, (req, res) => {
  res.json({ success: true, user: formatUser(req.user) });
});

router.post('/login', (req, res) => {
  const user = store.findUserById('user_alice');
  res.json({ success: true, token: 'demo-token', user: formatUser(user) });
});

router.post('/register', (req, res) => {
  const user = store.findUserById('user_alice');
  res.status(201).json({ success: true, token: 'demo-token', user: formatUser(user) });
});

module.exports = router;
