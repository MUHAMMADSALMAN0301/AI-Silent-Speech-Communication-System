const express = require('express');
const { all, get, run } = require('../config/database');
const { requireAuth, requireAdmin, sanitizeUser } = require('../middleware/auth');
const audit = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/', async (req, res, next) => {
  try {
    const users = await all(
      `SELECT id, name, email, role, status, last_login_at, created_at,
        (SELECT COUNT(*) FROM session_logs WHERE session_logs.user_id = users.id) AS total_logs
       FROM users
       ORDER BY created_at DESC`
    );
    res.json({ users });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const user = await get(
      `SELECT id, name, email, role, status, last_login_at, created_at
       FROM users WHERE id = ?`,
      [req.params.id]
    );
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ user: sanitizeUser(user) });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const user = await get('SELECT id, role, status FROM users WHERE id = ?', [req.params.id]);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const role = req.body.role || user.role;
    const status = req.body.status || user.status;

    if (!['admin', 'user'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role.' });
    }
    if (!['active', 'blocked'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status.' });
    }

    await run(
      `UPDATE users SET role = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [role, status, req.params.id]
    );
    await audit(req.user.id, 'update_user', 'users', req.params.id, { role, status });

    const updated = await get(
      'SELECT id, name, email, role, status, last_login_at, created_at FROM users WHERE id = ?',
      [req.params.id]
    );
    res.json({ user: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return res.status(400).json({ message: 'Admin cannot delete their own account.' });
    }

    const result = await run('DELETE FROM users WHERE id = ?', [targetId]);
    if (!result.changes) return res.status(404).json({ message: 'User not found.' });

    await audit(req.user.id, 'delete_user', 'users', targetId);
    res.json({ message: 'User deleted successfully.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
