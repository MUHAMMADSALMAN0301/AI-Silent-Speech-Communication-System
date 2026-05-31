const { run } = require('../config/database');

async function audit(userId, action, entity, entityId = null, meta = null) {
  try {
    await run(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, meta)
       VALUES (?, ?, ?, ?, ?)`,
      [userId || null, action, entity, entityId || null, meta ? JSON.stringify(meta) : null]
    );
  } catch (error) {
    console.warn('Audit log failed:', error.message);
  }
}

module.exports = audit;
