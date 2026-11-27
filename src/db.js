const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DEFAULT_DB = path.join(__dirname, '..', 'cleaning.db');

function openDb(dbPath = process.env.DB_PATH || DEFAULT_DB) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tariffs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price REAL NOT NULL CHECK (price >= 0),
      hours INTEGER NOT NULL DEFAULT 2 CHECK (hours > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_name TEXT NOT NULL,
      address TEXT NOT NULL,
      client_phone TEXT,
      tariff_id INTEGER NOT NULL,
      due_date TEXT NOT NULL, -- ISO: YYYY-MM-DD
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'done', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (tariff_id) REFERENCES tariffs(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_orders_due ON orders(due_date);
  `);
  return db;
}

function seed(db) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM tariffs').get().c;
  if (count === 0) {
    const insert = db.prepare(
      'INSERT INTO tariffs (name, price, hours) VALUES (?, ?, ?)'
    );
    const data = [
      ['Поддерживающая уборка', 3000, 2],
      ['Генеральная уборка', 7000, 5],
      ['Уборка после ремонта', 12000, 8],
      ['Мытьё окон', 4000, 3],
      ['Экспресс-уборка', 1500, 1],
    ];
    const tx = db.transaction((rows) => {
      for (const r of rows) insert.run(...r);
    });
    tx(data);
  }
}

if (require.main === module) {
  const db = openDb();
  migrate(db);
  seed(db);
  console.log('База данных готова: тарифы и таблицы созданы.');
}

module.exports = { openDb, migrate, seed };