/**
 * TrustPay - QR Validator Service (In-Memory Store)
 */

const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const store = require('../store');

function validateQRPayload(payload) {
  const errors = [];
  const requiredFields = ['recipientId', 'amount', 'timestamp'];
  for (const field of requiredFields) {
    if (!payload[field]) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (payload.amount !== undefined) {
    if (typeof payload.amount !== 'number' || payload.amount <= 0) {
      errors.push('Amount must be a positive number');
    }
    if (payload.amount > 100000) {
      errors.push('Amount exceeds maximum QR payment limit (₹1,00,000)');
    }
  }

  if (payload.timestamp) {
    const payloadTime = new Date(payload.timestamp).getTime();
    const now = Date.now();
    const fifteenMinutes = 15 * 60 * 1000;

    if (isNaN(payloadTime)) {
      errors.push('Invalid timestamp format');
    } else if (now - payloadTime > fifteenMinutes && !payload.staticMerchantQR) {
      errors.push('QR code has expired (older than 15 minutes)');
    } else if (payloadTime > now + 60000) {
      errors.push('QR code timestamp is in the future');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldCount: Object.keys(payload).length,
    hasSignature: !!payload.signature
  };
}

function checkSuspiciousPatterns(payload) {
  const warnings = [];
  let suspicionScore = 0;
  const payloadStr = JSON.stringify(payload).toLowerCase();

  const urlPatterns = [/https?:\/\//i, /www\./i, /\.com/i, /\.xyz/i, /\.tk/i, /bit\.ly/i, /tinyurl/i];
  for (const pattern of urlPatterns) {
    if (pattern.test(payloadStr)) {
      warnings.push({
        type: 'url_redirect',
        severity: 'high',
        description: 'QR payload contains a URL — possible phishing redirect'
      });
      suspicionScore += 30;
      break;
    }
  }

  if (/%[0-9a-f]{2}/i.test(payloadStr)) {
    warnings.push({
      type: 'encoded_content',
      severity: 'medium',
      description: 'QR payload contains URL-encoded characters'
    });
    suspicionScore += 15;
  }

  if (payload.merchantName && payload.recipientId) {
    const merchantLower = (payload.merchantName || '').toLowerCase();
    const recipientLower = (payload.recipientId || '').toLowerCase();
    const suspiciousNames = ['test', 'temp', 'fake', 'xxx', 'admin'];
    for (const name of suspiciousNames) {
      if (merchantLower.includes(name) || recipientLower.includes(name)) {
        warnings.push({
          type: 'suspicious_name',
          severity: 'medium',
          description: `Merchant or recipient name contains suspicious keyword: "${name}"`
        });
        suspicionScore += 20;
        break;
      }
    }
  }

  if (payload.amount > 25000) {
    warnings.push({
      type: 'high_amount',
      severity: 'medium',
      description: `QR payment amount ₹${payload.amount} is unusually high`
    });
    suspicionScore += 10;
  }

  if (!payload.signature) {
    warnings.push({
      type: 'unsigned_payload',
      severity: 'low',
      description: 'QR payload is not digitally signed'
    });
    suspicionScore += 5;
  }

  suspicionScore = Math.min(suspicionScore, 100);
  return {
    suspicious: suspicionScore > 25,
    suspicionScore,
    warnings,
    recommendation: suspicionScore > 60 ? 'block' : suspicionScore > 25 ? 'caution' : 'safe'
  };
}

async function verifyMerchant(merchantId) {
  const merchant = store.findMerchant(merchantId);
  if (!merchant) {
    return {
      found: false,
      verified: false,
      message: 'Merchant not found in TrustPay registry',
      recommendation: 'caution'
    };
  }

  const recommendation =
    merchant.verified && merchant.trustScore >= 70
      ? 'trusted'
      : merchant.trustScore >= 40
        ? 'neutral'
        : 'suspicious';

  return {
    found: true,
    verified: merchant.verified,
    merchant: {
      id: merchant._id,
      name: merchant.name,
      upiId: merchant.upiId,
      category: merchant.category,
      trustScore: merchant.trustScore,
      reportCount: merchant.reportCount,
      registeredSince: merchant.registeredSince
    },
    recommendation
  };
}

async function generateSecureQRPayload(merchantId, amount, metadata = {}) {
  const paymentRequestId = `PR-${uuidv4()}`;
  const timestamp = new Date().toISOString();
  const merchantInfo = await verifyMerchant(merchantId);

  const payload = {
    recipientId: merchantId,
    merchantName: merchantInfo.found ? merchantInfo.merchant.name : metadata.recipientName || 'TrustPay User',
    amount,
    paymentRequestId,
    timestamp,
    metadata: {
      ...metadata,
      version: '1.0',
      platform: 'TrustPay'
    }
  };

  const signatureData = `${payload.recipientId}:${payload.amount}:${payload.paymentRequestId}:${payload.timestamp}`;
  payload.signature = crypto
    .createHmac('sha256', process.env.JWT_SECRET || 'trustpay_default_key')
    .update(signatureData)
    .digest('hex');

  return {
    payload,
    merchantVerified: merchantInfo.found && merchantInfo.verified,
    merchantTrustScore: merchantInfo.found ? merchantInfo.merchant.trustScore : null
  };
}

module.exports = {
  validateQRPayload,
  checkSuspiciousPatterns,
  verifyMerchant,
  generateSecureQRPayload
};
