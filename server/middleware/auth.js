/**
 * TrustPay - Zero-Gate Demo Auth Middleware
 * Automatically attaches the default demo user (Alice Sharma) so the app
 * lands directly on the dashboard without a login wall.
 */

const store = require('../store');

const auth = (req, res, next) => {
  const user = store.findUserById('user_alice') || store.users[0];
  req.user = user;
  req.userId = user._id;
  next();
};

module.exports = auth;
