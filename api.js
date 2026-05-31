const express = require('express');
const { all, get, run } = require('../config/database');
const { requireAuth } = require('../middleware/auth');
const audit = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

router.post('/', async (req, res, next) => {
  try {
    const intent = String(req.body.intent || '').trim();
    const language = String(req.body.language || '').trim();
    const translatedText = String(req.body.translated_text || '').trim();
    const confidence = Number(req.body.confidence || 0);
    const mouthRatio = Number(req.body.mouth_ratio || 0);
    const source = String(req.body.source || 'camera').trim();
    const metadata = req.body.metadata ? JSON.stringify(req.body.metadata) : null;

    if (!intent || !language) {
      return res.status(400).json({ message: 'Intent and language are required.' });
    }

    const result = await run(
      `INSERT INTO session_logs (user_id, intent, language, translated_text, confidence, mouth_ratio, source, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, intent, language, translatedText, confidence, mouthRatio, source, metadata]
    );
    await audit(req.user.id, 'create_log', 'session_logs', result.id, { intent, language, confidence, mouthRatio });

    const log = await get('SELECT * FROM session_logs WHERE id = ?', [result.id]);
    res.status(201).json({ log });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit || 100), 500);
    const offset = Math.max(Number(req.query.offset || 0), 0);
    const userFilter = req.user.role === 'admin' ? '' : 'WHERE session_logs.user_id = ?';
    const params = req.user.role === 'admin' ? [limit, offset] : [req.user.id, limit, offset];

    const logs = await all(
      `SELECT session_logs.*, users.name AS user_name, users.email AS user_email
       FROM session_logs
       LEFT JOIN users ON users.id = session_logs.user_id
       ${userFilter}
       ORDER BY session_logs.created_at DESC
       LIMIT ? OFFSET ?`,
      params
    );

    res.json({ logs });
  } catch (error) {
    next(error);
  }
});

router.get('/summary', async (req, res, next) => {
  try {
    const where = req.user.role === 'admin' ? '' : 'WHERE user_id = ?';
    const params = req.user.role === 'admin' ? [] : [req.user.id];

    const totals = await get(
      `SELECT COUNT(*) AS total_logs,
              ROUND(AVG(confidence), 2) AS avg_confidence,
              ROUND(AVG(mouth_ratio), 4) AS avg_mouth_ratio
       FROM session_logs ${where}`,
      params
    );

    const languages = await all(
      `SELECT language, COUNT(*) AS count FROM session_logs ${where}
       GROUP BY language ORDER BY count DESC LIMIT 10`,
      params
    );

    const intents = await all(
      `SELECT intent, COUNT(*) AS count FROM session_logs ${where}
       GROUP BY intent ORDER BY count DESC LIMIT 10`,
      params
    );

    res.json({ totals, languages, intents });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const log = await get('SELECT * FROM session_logs WHERE id = ?', [req.params.id]);
    if (!log) return res.status(404).json({ message: 'Session log not found.' });
    if (req.user.role !== 'admin' && log.user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can only delete your own logs.' });
    }

    await run('DELETE FROM session_logs WHERE id = ?', [req.params.id]);
    await audit(req.user.id, 'delete_log', 'session_logs', req.params.id);
    res.json({ message: 'Session log deleted.' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
