/**
 * TrustPay - QR Verification & Generation Routes (In-Memory Store)
 */

const express = require('express');
const crypto = require('crypto');
const auth = require('../middleware/auth');
const store = require('../store');
const {
  validateQRPayload,
  checkSuspiciousPatterns,
  verifyMerchant,
  generateSecureQRPayload
} = require('../services/qrValidator');

const router = express.Router();

router.post('/generate', auth, async (req, res) => {
  try {
    const { recipientId, amount, description = '' } = req.body;
    const targetId = recipientId || req.user.upiId;
    const parsedAmount = Number(amount) || 0;

    if (parsedAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'A positive amount is required to generate a payment QR.'
      });
    }

    const result = await generateSecureQRPayload(targetId, parsedAmount, {
      description,
      recipientName: req.user.name
    });

    res.json({ success: true, ...result });
  } catch (error) {
    console.error('QR generate error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate QR payload.' });
  }
});

async function evaluateQRPayload(rawInput) {
  let payload = rawInput;
  let isRawUrl = false;

  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (/^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed)) {
      isRawUrl = true;
      payload = { rawUrl: trimmed };
    } else {
      try {
        payload = JSON.parse(trimmed);
      } catch {
        return {
          result: 0,
          status: 'blocked',
          isFraud: true,
          tag: 'Fraud',
          checks: [
            { label: 'Payload Format', passed: false, detail: 'QR code does not contain valid TrustPay payment JSON.' }
          ],
          warnings: [
            { type: 'invalid_format', severity: 'high', description: 'Unrecognized QR format — blocked for safety.' }
          ],
          payload: { raw: trimmed }
        };
      }
    }
  }

  if (isRawUrl) {
    return {
      result: 0,
      status: 'blocked',
      isFraud: true,
      tag: 'Fraud',
      checks: [
        { label: 'Payload Format', passed: false, detail: 'QR contains an external URL instead of payment data.' },
        { label: 'Phishing Protection', passed: false, detail: 'Auto-opening URLs is disabled to prevent phishing.' }
      ],
      warnings: [
        { type: 'url_redirect', severity: 'high', description: `External URL detected (${payload.rawUrl}). Never auto-opened.` }
      ],
      payload
    };
  }

  const checks = [];
  let riskScore = 0;

  const validation = validateQRPayload(payload);
  checks.push({
    label: 'Payment Structure',
    passed: validation.valid,
    detail: validation.valid ? 'All required payment fields present and valid.' : validation.errors.join('; ')
  });
  if (!validation.valid) riskScore += 25;

  if (payload.signature && payload.paymentRequestId && payload.timestamp) {
    const sigData = `${payload.recipientId}:${payload.amount}:${payload.paymentRequestId}:${payload.timestamp}`;
    const expected = crypto
      .createHmac('sha256', process.env.JWT_SECRET || 'trustpay_default_key')
      .update(sigData)
      .digest('hex');
    const sigMatch = payload.signature === expected;
    checks.push({
      label: 'Cryptographic Signature',
      passed: sigMatch,
      detail: sigMatch ? 'HMAC-SHA256 signature verified.' : 'Signature mismatch — payload may have been tampered with.'
    });
    if (!sigMatch) riskScore += 35;
  } else {
    checks.push({
      label: 'Cryptographic Signature',
      passed: true,
      detail: 'Standard merchant QR payload (demo unsigned).'
    });
  }

  const patterns = checkSuspiciousPatterns(payload);
  riskScore += patterns.suspicionScore;
  checks.push({
    label: 'URL & Pattern Scan',
    passed: !patterns.suspicious,
    detail: patterns.suspicious
      ? `${patterns.warnings.length} suspicious pattern(s) detected.`
      : 'No phishing URLs or obfuscated content found.'
  });

  const recipientLookup = payload.recipientId || payload.upiId || '';
  const merchantInfo = recipientLookup ? await verifyMerchant(recipientLookup) : { found: false, verified: false };

  let nameMismatch = false;
  if (merchantInfo.found && payload.merchantName) {
    const dbName = merchantInfo.merchant.name.toLowerCase();
    const qrName = payload.merchantName.toLowerCase();
    if (!dbName.includes(qrName) && !qrName.includes(dbName)) {
      nameMismatch = true;
      riskScore += 35;
    }
  }

  checks.push({
    label: 'Merchant Registry & Name Match',
    passed: merchantInfo.found && merchantInfo.verified && !nameMismatch,
    detail: nameMismatch
      ? `Merchant name mismatch! QR claims "${payload.merchantName}" but registry says "${merchantInfo.merchant.name}". Payment held.`
      : merchantInfo.found
        ? `${merchantInfo.merchant.name} (Trust Score: ${merchantInfo.merchant.trustScore}/100, Verified: ${merchantInfo.verified ? 'Yes' : 'No'})`
        : 'Recipient is not a registered TrustPay merchant.'
  });

  let reportCount = merchantInfo.found ? merchantInfo.merchant.reportCount : 0;
  if (merchantInfo.found) {
    const activeReports = store.fraudReports.filter(
      (r) => r.reportedMerchant === merchantInfo.merchant.id && ['pending', 'investigating'].includes(r.status)
    ).length;
    reportCount = Math.max(reportCount, activeReports);
  }

  if (reportCount > 0) riskScore += Math.min(reportCount * 20, 40);
  checks.push({
    label: 'Community Fraud Reports',
    passed: reportCount === 0,
    detail: reportCount > 0
      ? `${reportCount} active fraud report(s) filed against this recipient.`
      : 'No fraud reports found.'
  });

  if (riskScore >= 45 || (merchantInfo.found && merchantInfo.merchant.trustScore < 25)) {
    return {
      result: 0,
      status: 'blocked',
      isFraud: true,
      tag: 'Fraud',
      nameMismatch,
      merchant: merchantInfo.found ? merchantInfo.merchant : null,
      checks,
      warnings: patterns.warnings,
      payload
    };
  }

  return {
    result: 1,
    status: 'verified',
    isFraud: false,
    tag: 'Safe',
    nameMismatch,
    merchant: merchantInfo.found ? merchantInfo.merchant : null,
    checks,
    warnings: patterns.warnings,
    payload
  };
}

router.post('/verify', auth, async (req, res) => {
  const rawPayload = req.body.payload !== undefined ? req.body.payload : req.body;
  const analysis = await evaluateQRPayload(rawPayload);
  res.json({ success: true, ...analysis });
});

router.post('/scan', auth, async (req, res) => {
  const rawPayload = req.body.payload !== undefined ? req.body.payload : req.body.rawData || req.body;
  const analysis = await evaluateQRPayload(rawPayload);
  res.json({ success: true, ...analysis });
});

router.post('/scan-result', auth, async (req, res) => {
  const rawPayload = req.body.payload !== undefined ? req.body.payload : req.body.rawData || req.body;
  const analysis = await evaluateQRPayload(rawPayload);
  res.json({ success: true, ...analysis });
});

module.exports = router;
