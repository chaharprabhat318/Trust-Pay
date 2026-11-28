/**
 * TrustPay - Fraud Report Model
 * Tracks user-submitted fraud reports against users or merchants,
 * linked to specific transactions with evidence and investigation status.
 */

const mongoose = require('mongoose');

const fraudReportSchema = new mongoose.Schema({
  reporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Reporter is required']
  },

  reportedUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  reportedMerchant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Merchant',
    default: null
  },

  transaction: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction',
    default: null
  },

  type: {
    type: String,
    enum: {
      values: ['fake_qr', 'phishing', 'impersonation', 'overcharge', 'unauthorized'],
      message: '{VALUE} is not a valid fraud report type'
    },
    required: [true, 'Report type is required']
  },

  description: {
    type: String,
    required: [true, 'Description is required'],
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },

  status: {
    type: String,
    enum: {
      values: ['pending', 'investigating', 'resolved', 'dismissed'],
      message: '{VALUE} is not a valid status'
    },
    default: 'pending'
  },

  evidence: {
    type: [String],
    default: []
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes for efficient fraud report queries
fraudReportSchema.index({ reporter: 1 });
fraudReportSchema.index({ reportedUser: 1 });
fraudReportSchema.index({ reportedMerchant: 1 });
fraudReportSchema.index({ status: 1 });

module.exports = mongoose.model('FraudReport', fraudReportSchema);
