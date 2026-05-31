const bcrypt = require('bcryptjs');
const { run, get } = require('../config/database');
require('dotenv').config();

const defaultPhrases = [
  {
    key: 'hello',
    intent: 'Hello, how are you?',
    translations: {
      'en-US': 'Hello, how are you?',
      'ur-PK': 'السلام علیکم، آپ کیسے ہیں؟',
      'hi-IN': 'नमस्ते, आप कैसे हैं?',
      'ar-SA': 'مرحبا، كيف حالك؟',
      'fr-FR': 'Bonjour, comment allez-vous ?',
      'es-ES': 'Hola, ¿cómo estás?',
      'de-DE': 'Hallo, wie geht es Ihnen?'
    }
  },
  {
    key: 'help',
    intent: 'I need assistance please.',
    translations: {
      'en-US': 'I need assistance please.',
      'ur-PK': 'براہ کرم میری مدد کریں۔',
      'hi-IN': 'कृपया मेरी मदद करें।',
      'ar-SA': 'أحتاج إلى المساعدة من فضلك.',
      'fr-FR': 'Veuillez m’aider, s’il vous plaît.',
      'es-ES': 'Necesito ayuda, por favor.',
      'de-DE': 'Ich brauche bitte Hilfe.'
    }
  },
  {
    key: 'water',
    intent: 'I need water.',
    translations: {
      'en-US': 'I need water.',
      'ur-PK': 'مجھے پانی چاہیے۔',
      'hi-IN': 'मुझे पानी चाहिए।',
      'ar-SA': 'أحتاج إلى الماء.',
      'fr-FR': 'J’ai besoin d’eau.',
      'es-ES': 'Necesito agua.',
      'de-DE': 'Ich brauche Wasser.'
    }
  },
  {
    key: 'doctor',
    intent: 'Please call the doctor.',
    translations: {
      'en-US': 'Please call the doctor.',
      'ur-PK': 'براہ کرم ڈاکٹر کو بلائیں۔',
      'hi-IN': 'कृपया डॉक्टर को बुलाइए।',
      'ar-SA': 'يرجى استدعاء الطبيب.',
      'fr-FR': 'Veuillez appeler le médecin.',
      'es-ES': 'Por favor llame al doctor.',
      'de-DE': 'Bitte rufen Sie den Arzt.'
    }
  },
  {
    key: 'family',
    intent: 'Please call my family.',
    translations: {
      'en-US': 'Please call my family.',
      'ur-PK': 'براہ کرم میرے گھر والوں کو بلائیں۔',
      'hi-IN': 'कृपया मेरे परिवार को बुलाइए।',
      'ar-SA': 'يرجى الاتصال بعائلتي.',
      'fr-FR': 'Veuillez appeler ma famille.',
      'es-ES': 'Por favor llame a mi familia.',
      'de-DE': 'Bitte rufen Sie meine Familie an.'
    }
  },
  {
    key: 'pain',
    intent: 'I am feeling pain.',
    translations: {
      'en-US': 'I am feeling pain.',
      'ur-PK': 'مجھے درد ہو رہا ہے۔',
      'hi-IN': 'मुझे दर्द हो रहा है।',
      'ar-SA': 'أشعر بالألم.',
      'fr-FR': 'Je ressens de la douleur.',
      'es-ES': 'Siento dolor.',
      'de-DE': 'Ich habe Schmerzen.'
    }
  },
  {
    key: 'thanks',
    intent: 'Thank you very much.',
    translations: {
      'en-US': 'Thank you very much.',
      'ur-PK': 'آپ کا بہت شکریہ۔',
      'hi-IN': 'आपका बहुत धन्यवाद।',
      'ar-SA': 'شكرا جزيلا لك.',
      'fr-FR': 'Merci beaucoup.',
      'es-ES': 'Muchas gracias.',
      'de-DE': 'Vielen Dank.'
    }
  },
  {
    key: 'emergency',
    intent: 'This is an emergency.',
    translations: {
      'en-US': 'This is an emergency.',
      'ur-PK': 'یہ ایمرجنسی ہے۔',
      'hi-IN': 'यह आपातकाल है।',
      'ar-SA': 'هذه حالة طارئة.',
      'fr-FR': 'C’est une urgence.',
      'es-ES': 'Esto es una emergencia.',
      'de-DE': 'Das ist ein Notfall.'
    }
  }
];

async function createTables() {
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin', 'user')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'blocked')),
    last_login_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS session_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    intent TEXT NOT NULL,
    language TEXT NOT NULL,
    translated_text TEXT,
    confidence REAL NOT NULL DEFAULT 0,
    mouth_ratio REAL NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'camera',
    metadata TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
  )`);

  await run(`CREATE TABLE IF NOT EXISTS phrases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phrase_key TEXT NOT NULL UNIQUE,
    intent TEXT NOT NULL,
    translations_json TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by INTEGER,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
  )`);

  await run(`CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
  )`);

  await run(`CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'read', 'resolved')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
  )`);

  await run(`CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entity_id INTEGER,
    meta TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
  )`);
}

async function seedAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@voicelesstalk.ai').toLowerCase();
  const existing = await get('SELECT id FROM users WHERE email = ?', [adminEmail]);
  if (existing) return existing.id;

  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin@12345', 12);
  const result = await run(
    `INSERT INTO users (name, email, password_hash, role, status)
     VALUES (?, ?, ?, 'admin', 'active')`,
    [process.env.ADMIN_NAME || 'Project Admin', adminEmail, passwordHash]
  );
  return result.id;
}

async function seedPhrases(adminId) {
  for (const phrase of defaultPhrases) {
    const existing = await get('SELECT id FROM phrases WHERE phrase_key = ?', [phrase.key]);
    if (existing) continue;
    await run(
      `INSERT INTO phrases (phrase_key, intent, translations_json, created_by)
       VALUES (?, ?, ?, ?)`,
      [phrase.key, phrase.intent, JSON.stringify(phrase.translations), adminId || null]
    );
  }
}

async function ensureDatabase() {
  await createTables();
  const adminId = await seedAdmin();
  await seedPhrases(adminId);
}

if (require.main === module) {
  ensureDatabase()
    .then(() => {
      console.log('Database initialized successfully.');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database initialization failed:', error);
      process.exit(1);
    });
}

module.exports = {
  ensureDatabase,
  defaultPhrases
};
