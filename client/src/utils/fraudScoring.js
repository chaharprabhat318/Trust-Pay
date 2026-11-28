import { RISK_LEVELS } from './constants';

/**
 * Calculate a client-side risk score for a transaction.
 * Mirrors backend logic for real-time UI feedback.
 *
 * @param {object} transaction - The transaction object
 * @param {number} transaction.amount - Transaction amount
 * @param {string} transaction.recipientId - Recipient identifier
 * @param {string} transaction.type - Transaction type
 * @param {object} userHistory - User's transaction history summary
 * @param {number} userHistory.avgAmount - Average transaction amount
 * @param {number} userHistory.maxAmount - Maximum transaction amount
 * @param {number} userHistory.totalTransactions - Total number of transactions
 * @param {string[]} userHistory.frequentRecipients - List of frequent recipient IDs
 * @returns {number} Risk score 0-100
 */
export function calculateClientRiskScore(transaction, userHistory = {}) {
  let score = 0;
  const { amount = 0, recipientId, type } = transaction;
  const {
    avgAmount = 0,
    maxAmount = 0,
    totalTransactions = 0,
    frequentRecipients = [],
  } = userHistory;

  // Factor 1: Amount deviation from average (0-25 points)
  if (avgAmount > 0) {
    const deviation = amount / avgAmount;
    if (deviation > 5) score += 25;
    else if (deviation > 3) score += 18;
    else if (deviation > 2) score += 10;
    else if (deviation > 1.5) score += 5;
  }

  // Factor 2: Exceeds historical max (0-20 points)
  if (maxAmount > 0 && amount > maxAmount) {
    const overshoot = amount / maxAmount;
    score += Math.min(20, Math.round(overshoot * 8));
  }

  // Factor 3: New recipient (0-15 points)
  if (recipientId && !frequentRecipients.includes(recipientId)) {
    score += 15;
  }

  // Factor 4: New account with large transaction (0-15 points)
  if (totalTransactions < 5 && amount > 5000) {
    score += 15;
  } else if (totalTransactions < 10 && amount > 10000) {
    score += 10;
  }

  // Factor 5: Time-based risk (0-10 points)
  const hour = new Date().getHours();
  if (hour >= 0 && hour <= 5) {
    score += 10; // Late night transactions
  }

  // Factor 6: Round number amounts (0-5 points) - common in scams
  if (amount >= 1000 && amount % 1000 === 0) {
    score += 5;
  }

  // Factor 7: High velocity (0-10 points)
  // This would be checked with timestamps in production
  if (type === 'instant' && amount > 10000) {
    score += 10;
  }

  return Math.min(100, Math.max(0, score));
}

/**
 * Get the risk level object for a given score.
 * @param {number} score - Risk score 0-100
 * @returns {object} Risk level object from RISK_LEVELS
 */
export function getRiskLevel(score) {
  if (score <= RISK_LEVELS.LOW.max) return RISK_LEVELS.LOW;
  if (score <= RISK_LEVELS.MEDIUM.max) return RISK_LEVELS.MEDIUM;
  if (score <= RISK_LEVELS.HIGH.max) return RISK_LEVELS.HIGH;
  return RISK_LEVELS.CRITICAL;
}

/**
 * Get the tailwind color class for a risk score.
 * @param {number} score - Risk score 0-100
 * @returns {string} Tailwind color class
 */
export function getRiskColor(score) {
  const level = getRiskLevel(score);
  switch (level.color) {
    case 'green':
      return 'text-green-400';
    case 'yellow':
      return 'text-yellow-400';
    case 'orange':
      return 'text-orange-400';
    case 'red':
      return 'text-red-400';
    default:
      return 'text-gray-400';
  }
}

/**
 * Get explainable risk factors for a transaction.
 * Returns human-readable explanations of what contributed to the risk score.
 *
 * @param {object} transaction
 * @param {object} userHistory
 * @returns {Array<{ factor: string, score: number, description: string, icon: string }>}
 */
export function getExplainableFactors(transaction, userHistory = {}) {
  const factors = [];
  const { amount = 0, recipientId, type } = transaction;
  const {
    avgAmount = 0,
    maxAmount = 0,
    totalTransactions = 0,
    frequentRecipients = [],
  } = userHistory;

  // Amount deviation
  if (avgAmount > 0) {
    const deviation = amount / avgAmount;
    if (deviation > 1.5) {
      factors.push({
        factor: 'Unusual Amount',
        score: deviation > 5 ? 25 : deviation > 3 ? 18 : deviation > 2 ? 10 : 5,
        description: `Transaction is ${deviation.toFixed(1)}x your average of ₹${avgAmount.toFixed(0)}`,
        icon: 'trending-up',
      });
    }
  }

  // Historical max exceeded
  if (maxAmount > 0 && amount > maxAmount) {
    factors.push({
      factor: 'Exceeds Maximum',
      score: Math.min(20, Math.round((amount / maxAmount) * 8)),
      description: `Amount exceeds your historical max of ₹${maxAmount.toFixed(0)}`,
      icon: 'alert-triangle',
    });
  }

  // New recipient
  if (recipientId && !frequentRecipients.includes(recipientId)) {
    factors.push({
      factor: 'New Recipient',
      score: 15,
      description: 'You have not transacted with this recipient before',
      icon: 'user-plus',
    });
  }

  // New account
  if (totalTransactions < 5 && amount > 5000) {
    factors.push({
      factor: 'New Account',
      score: 15,
      description: `Large transaction on an account with only ${totalTransactions} transactions`,
      icon: 'shield-alert',
    });
  }

  // Late night
  const hour = new Date().getHours();
  if (hour >= 0 && hour <= 5) {
    factors.push({
      factor: 'Unusual Time',
      score: 10,
      description: 'Transaction initiated during late night hours (12am–5am)',
      icon: 'moon',
    });
  }

  // Round amounts
  if (amount >= 1000 && amount % 1000 === 0) {
    factors.push({
      factor: 'Round Amount',
      score: 5,
      description: 'Exact round amounts are more common in fraudulent transactions',
      icon: 'circle-dollar-sign',
    });
  }

  // High velocity instant
  if (type === 'instant' && amount > 10000) {
    factors.push({
      factor: 'High-Value Instant',
      score: 10,
      description: 'Large instant transfers carry higher risk',
      icon: 'zap',
    });
  }

  return factors;
}
