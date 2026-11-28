/**
 * TrustPay - Merchant Model
 * Stores merchant profiles with verification status, trust scoring,
 * and fraud-related counters for risk assessment.
 */

const mongoose = require('mongoose');

const merchantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Merchant name is required'],
    trim: true,
    maxlength: [200, 'Name cannot exceed 200 characters']
  },

  upiId: {
    type: String,
    unique: true,
    required: [true, 'UPI ID is required'],
    trim: true,
    lowercase: true
  },

  category: {
    type: String,
    trim: true,
    default: 'general'
  },

  verified: {
    type: Boolean,
    default: false
  },

  trustScore: {
    type: Number,
    default: 50,
    min: 0,
    max: 100
  },

  reportCount: {
    type: Number,
    default: 0,
    min: 0
  },

  totalTransactions: {
    type: Number,
    default: 0,
    min: 0
  },

  flaggedTransactions: {
    type: Number,
    default: 0,
    min: 0
  },

  registeredSince: {
    type: Date,
    default: Date.now
  },

  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
});

// Index for quick lookups by UPI ID and trust score
merchantSchema.index({ upiId: 1 });
merchantSchema.index({ trustScore: 1 });

module.exports = mongoose.model('Merchant', merchantSchema);
