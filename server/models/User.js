/**
 * TrustPay - User Model
 * Stores user account data with wallet balance, security scoring, and UPI identity.
 * Passwords are automatically hashed before save via pre-save hook.
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },

  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
  },

  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false // Don't return password by default in queries
  },

  phone: {
    type: String,
    trim: true,
    default: ''
  },

  walletBalance: {
    type: Number,
    default: 10000,
    min: [0, 'Balance cannot be negative']
  },

  reservedBalance: {
    type: Number,
    default: 0,
    min: [0, 'Reserved balance cannot be negative']
  },

  securityScore: {
    type: Number,
    default: 85,
    min: 0,
    max: 100
  },

  upiId: {
    type: String,
    unique: true,
    required: [true, 'UPI ID is required'],
    trim: true,
    lowercase: true
  },

  createdAt: {
    type: Date,
    default: Date.now
  }
});

/**
 * Pre-save hook: hash password before persisting to the database.
 * Only hashes if the password field has been modified (or is new).
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

/**
 * Instance method: compare a candidate password against the stored hash.
 * @param {string} candidatePassword - The plaintext password to verify
 * @returns {Promise<boolean>} True if the password matches
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
