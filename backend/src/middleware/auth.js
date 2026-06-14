const jwt = require('jsonwebtoken');
const { queryOne } = require('../models/db');

async function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  console.log(`[DEBUG] Auth header: ${authHeader}`);
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access token required' });

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    console.error('[Auth] Token Verification Failed:', err.message);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  try {
    const user = await queryOne('SELECT id, name, email, plan FROM users WHERE id = ?', [decoded.userId]);
    if (!user) {
      console.warn('[Auth] Valid token but user not found in DB:', decoded.userId);
      return res.status(401).json({ error: 'User session no longer valid' });
    }
    req.user = user;
    next();
  } catch (err) {
    console.error('[Auth] Database error during authentication:', err.message);
    return res.status(500).json({ error: 'Internal server error during authentication' });
  }
}

function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
  } catch {}
  next();
}

module.exports = { authenticate, optionalAuth };
