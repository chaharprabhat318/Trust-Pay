/**
 * TrustPay - Transaction Model
 * Records all payment transactions with full risk assessment data,
 * offline sync support, and merchant tracking.
 */

const mongoose = require('mongoose');

const riskFactorSchema = new mongoose.Schema({
  factor: {
    type: String,
    required: true
  },
  score: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  description: {
    type: String,
    default: ''
  }
}, { _id: false });

const transactionSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Sender is required']
  },

  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Receiver is required']
  },

  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0.01, 'Amount must be greater than 0']
  },

  type: {
    type: String,
    enum: {
      values: ['payment', 'transfer', 'refund'],
      message: '{VALUE} is not a valid transaction type'
    },
    default: 'payment'
  },

  status: {
    type: String,
    enum: {
      values: ['pending', 'completed', 'failed', 'flagged', 'held'],
      message: '{VALUE} is not a valid status'
    },
    default: 'pending'
  },

  riskScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },

  riskFactors: {
    type: [riskFactorSchema],
    default: []
  },

  merchantName: {
    type: String,
    trim: true,
    default: ''
  },

  paymentRequestId: {
    type: String,
    default: ''
  },

  qrVerified: {
    type: Boolean,
    default: false
  },

  offlineTransaction: {
    type: Boolean,
    default: false
  },

  syncStatus: {
    type: String,
    enum: {
      values: ['synced', 'pending', 'failed'],
      message: '{VALUE} is not a valid sync status'
    },
    default: 'synced'
  },

  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for efficient querying of user transactions
transactionSchema.index({ sender: 1, createdAt: -1 });
transactionSchema.index({ receiver: 1, createdAt: -1 });
transactionSchema.index({ status: 1 });
transactionSchema.index({ paymentRequestId: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
