import { format, formatDistanceToNow } from 'date-fns';

// ─── Risk Levels ─────────────────────────────────────────────────────────────

export const RISK_LEVELS = {
  LOW: { max: 25, label: 'Low Risk', color: 'green', bgClass: 'bg-green-500/20', textClass: 'text-green-400' },
  MEDIUM: { max: 50, label: 'Medium Risk', color: 'yellow', bgClass: 'bg-yellow-500/20', textClass: 'text-yellow-400' },
  HIGH: { max: 75, label: 'High Risk', color: 'orange', bgClass: 'bg-orange-500/20', textClass: 'text-orange-400' },
  CRITICAL: { max: 100, label: 'Critical Risk', color: 'red', bgClass: 'bg-red-500/20', textClass: 'text-red-400' },
};

// ─── QR Status ───────────────────────────────────────────────────────────────

export const QR_STATUS = {
  VERIFIED: 'verified',
  CAUTION: 'caution',
  SUSPICIOUS: 'suspicious',
  BLOCKED: 'blocked',
};

// ─── Transaction Status ──────────────────────────────────────────────────────

export const TRANSACTION_STATUS = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  FLAGGED: 'flagged',
  HELD: 'held',
};

// ─── Status Colors ───────────────────────────────────────────────────────────

export const STATUS_COLORS = {
  [TRANSACTION_STATUS.PENDING]: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/30' },
  [TRANSACTION_STATUS.COMPLETED]: { bg: 'bg-green-500/20', text: 'text-green-400', border: 'border-green-500/30' },
  [TRANSACTION_STATUS.FAILED]: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/30' },
  [TRANSACTION_STATUS.FLAGGED]: { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/30' },
  [TRANSACTION_STATUS.HELD]: { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30' },
};

// ─── Format Functions ────────────────────────────────────────────────────────

/**
 * Format a number as currency (INR by default).
 * @param {number} amount
 * @param {string} currency
 * @returns {string}
 */
export function formatCurrency(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format a date string.
 * @param {string|Date} date
 * @param {string} formatStr
 * @returns {string}
 */
export function formatDate(date, formatStr = 'MMM dd, yyyy HH:mm') {
  if (!date) return 'N/A';
  try {
    return format(new Date(date), formatStr);
  } catch {
    return 'Invalid Date';
  }
}

/**
 * Format a date as relative time (e.g., "2 hours ago").
 * @param {string|Date} date
 * @returns {string}
 */
export function formatRelativeDate(date) {
  if (!date) return 'N/A';
  try {
    return formatDistanceToNow(new Date(date), { addSuffix: true });
  } catch {
    return 'Invalid Date';
  }
}

/**
 * Truncate a wallet address or ID for display.
 * @param {string} addr
 * @param {number} start
 * @param {number} end
 * @returns {string}
 */
export function truncateAddress(addr, start = 6, end = 4) {
  if (!addr) return '';
  if (addr.length <= start + end) return addr;
  return `${addr.slice(0, start)}...${addr.slice(-end)}`;
}
