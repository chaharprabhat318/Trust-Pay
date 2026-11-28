/**
 * TrustPay - Fraud Detection Middleware (In-Memory Store)
 */

const store = require('../store');

const fraudCheck = (req, res, next) => {
  try {
    const { receiverId, amount, merchantName } = req.body;
    const sender = req.user;
    const numAmount = Number(amount) || 0;

    let riskScore = 0;
    const riskFactors = [];

    // 1. Unusual Amount
    if (numAmount > 50000) {
      riskScore += 40;
      riskFactors.push({
        factor: 'unusual_amount',
        score: 40,
        description: `Very high transaction amount: ₹${numAmount} (threshold: ₹50,000)`
      });
    } else if (numAmount > 10000) {
      riskScore += 25;
      riskFactors.push({
        factor: 'unusual_amount',
        score: 25,
        description: `High transaction amount: ₹${numAmount} (threshold: ₹10,000)`
      });
    } else if (numAmount > 5000) {
      riskScore += 15;
      riskFactors.push({
        factor: 'unusual_amount',
        score: 15,
        description: `Elevated transaction amount: ₹${numAmount} (threshold: ₹5,000)`
      });
    }

    // 2. New Recipient
    const previousCompleted = store.transactions.filter(
      (t) => t.sender === sender._id && t.receiver === receiverId && t.status === 'completed'
    ).length;

    if (previousCompleted === 0) {
      riskScore += 10;
      riskFactors.push({
        factor: 'new_recipient',
        score: 10,
        description: 'First transaction with this recipient'
      });
    }

    // 3. High Frequency (last 1 hour)
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recentCount = store.transactions.filter(
      (t) => t.sender === sender._id && new Date(t.createdAt).getTime() >= oneHourAgo
    ).length;

    if (recentCount > 5) {
      riskScore += 20;
      riskFactors.push({
        factor: 'high_frequency',
        score: 20,
        description: `${recentCount} transactions in the last hour (threshold: 5)`
      });
    }

    // 4. Recipient Fraud Reports
    const activeReports = store.fraudReports.filter(
      (r) => r.reportedUser === receiverId && ['pending', 'investigating'].includes(r.status)
    ).length;

    if (activeReports > 0) {
      const reportScore = Math.min(activeReports * 15, 30);
      riskScore += reportScore;
      riskFactors.push({
        factor: 'recipient_reports',
        score: reportScore,
        description: `Recipient has ${activeReports} active fraud report(s)`
      });
    }

    // 5. Suspicious Merchant
    if (merchantName) {
      const merchant = store.findMerchant(merchantName);
      if (merchant && merchant.trustScore < 30) {
        riskScore += 25;
        riskFactors.push({
          factor: 'suspicious_merchant',
          score: 25,
          description: `Merchant "${merchant.name}" has a low trust score: ${merchant.trustScore}/100`
        });
      }
    }

    // 6. Large Percentage of Available Balance
    const availableBalance = sender.walletBalance - sender.reservedBalance;
    if (availableBalance > 0) {
      const pct = (numAmount / availableBalance) * 100;
      if (pct > 80) {
        riskScore += 20;
        riskFactors.push({
          factor: 'large_balance_percentage',
          score: 20,
          description: `Transaction is ${pct.toFixed(1)}% of available balance (threshold: 80%)`
        });
      } else if (pct > 50) {
        riskScore += 10;
        riskFactors.push({
          factor: 'large_balance_percentage',
          score: 10,
          description: `Transaction is ${pct.toFixed(1)}% of available balance (threshold: 50%)`
        });
      }
    }

    riskScore = Math.min(100, riskScore);
    const decision = riskScore > 70 ? 'block' : riskScore > 40 ? 'flag' : 'allow';

    req.fraudAnalysis = {
      riskScore,
      riskFactors,
      decision,
      analyzedAt: new Date().toISOString()
    };

    next();
  } catch (error) {
    console.error('Fraud middleware error:', error.message);
    req.fraudAnalysis = {
      riskScore: 0,
      riskFactors: [],
      decision: 'allow',
      analyzedAt: new Date().toISOString()
    };
    next();
  }
};

module.exports = fraudCheck;
