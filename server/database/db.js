const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'app.db');

// Ensure the directory for the DB file exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const rawDb = new DatabaseSync(DB_PATH);
rawDb.exec('PRAGMA journal_mode = WAL;');
rawDb.exec('PRAGMA foreign_keys = ON;');

// Thin wrapper so the rest of the app can use a better-sqlite3-like API
// (db.prepare(sql).run(...params) / .get(...params) / .all(...params))
// while the underlying implementation is Node's built-in node:sqlite.
const db = {
  exec: (sql) => rawDb.exec(sql),
  prepare: (sql) => {
    const stmt = rawDb.prepare(sql);
    return {
      run: (...params) => stmt.run(...params),
      get: (...params) => stmt.get(...params),
      all: (...params) => stmt.all(...params),
    };
  },
};

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      linkedin_id TEXT,
      linkedin_name TEXT,
      linkedin_email TEXT,
      linkedin_picture TEXT,
      access_token TEXT,
      refresh_token TEXT,
      token_expiry DATETIME,
      linkedin_connected INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Simple table to hold short-lived OAuth "state" values for CSRF protection
  db.exec(`
    CREATE TABLE IF NOT EXISTS oauth_states (
      state TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Phase 2 — LinkedIn Publishing Studio
  db.exec(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      linkedin_post_id TEXT,
      content TEXT NOT NULL,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'scheduled', 'publishing', 'published', 'failed')),
      scheduled_for DATETIME,
      published_at DATETIME,
      error_message TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_posts_user_id ON posts(user_id);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_posts_status_scheduled ON posts(status, scheduled_for);`);

  // Phase 2.6 — AI Content Automation. AI-generated posts are stored as
  // ordinary rows in this same `posts` table (status still moves through
  // 'scheduled' -> 'published'/'failed' exactly as Phase 2/2.5 posts do, so
  // the existing scheduler and publishPost() need no changes at all). These
  // two columns just let us tell them apart and link back to their source
  // article. Added via ALTER TABLE (guarded) so an existing Phase 2.5
  // database upgrades in place without losing data.
  const postColumns = db.prepare(`PRAGMA table_info(posts)`).all().map((c) => c.name);
  if (!postColumns.includes('origin')) {
    db.exec(`ALTER TABLE posts ADD COLUMN origin TEXT NOT NULL DEFAULT 'user';`);
  }
  if (!postColumns.includes('source_url')) {
    db.exec(`ALTER TABLE posts ADD COLUMN source_url TEXT;`);
  }
  db.exec(`CREATE INDEX IF NOT EXISTS idx_posts_origin_status ON posts(origin, status);`);

  console.log(`SQLite database ready at: ${DB_PATH}`);
}

module.exports = { db, initDb };
