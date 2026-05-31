const express = require('express');
const bcrypt = require('bcryptjs');
const { run, get } = require('../config/database');
const { requireAuth, sanitizeUser, signToken } = require('../middleware/auth');
const audit = require('../middleware/audit');

const router = express.Router();

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/signup', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (name.length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await get('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ message: 'An account already exists with this email.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await run(
      `INSERT INTO users (name, email, password_hash, role, status)
       VALUES (?, ?, ?, 'user', 'active')`,
      [name, email, passwordHash]
    );

    const user = await get(
      'SELECT id, name, email, role, status, last_login_at, created_at FROM users WHERE id = ?',
      [result.id]
    );
    await audit(user.id, 'signup', 'users', user.id, { email });

    res.status(201).json({ token: signToken(user), user: sanitizeUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await get('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ message: 'This account is blocked. Contact admin.' });
    }

    const matched = await bcrypt.compare(password, user.password_hash);
    if (!matched) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    await run('UPDATE users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
    const freshUser = await get(
      'SELECT id, name, email, role, status, last_login_at, created_at FROM users WHERE id = ?',
      [user.id]
    );
    await audit(user.id, 'login', 'users', user.id, { email });

    res.json({ token: signToken(freshUser), user: sanitizeUser(freshUser) });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

module.exports = router;
