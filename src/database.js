const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'rumble.db'));

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS linked_accounts (
    discord_id TEXT PRIMARY KEY,
    x_user_id TEXT NOT NULL,
    x_username TEXT NOT NULL,
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    linked_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS rumbles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tweet_id TEXT,
    tweet_url TEXT,
    requires_x BOOLEAN DEFAULT 1,
    status TEXT DEFAULT 'open',
    created_by TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    ended_at DATETIME,
    winner_discord_id TEXT,
    winner_x_username TEXT
  );

  CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rumble_id INTEGER NOT NULL,
    discord_id TEXT NOT NULL,
    x_username TEXT,
    entered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(rumble_id, discord_id),
    FOREIGN KEY (rumble_id) REFERENCES rumbles(id)
  );

  CREATE TABLE IF NOT EXISTS oauth_states (
    state TEXT PRIMARY KEY,
    discord_id TEXT NOT NULL,
    rumble_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

module.exports = db;
