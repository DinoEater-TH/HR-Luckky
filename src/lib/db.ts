import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export type UserRow = {
  id: number;
  sub: string;
  email: string;
  name: string;
  picture: string | null;
  created_at: string;
};

export type PrizeRow = {
  id: number;
  name: string;
  total: number;
  remaining: number;
  position: number;
  created_at: string;
};

export type DrawRow = {
  id: number;
  user_id: number;
  prize_id: number | null;
  prize_name: string | null;
  created_at: string;
  created_ms: number;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  picture TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS prizes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  total INTEGER NOT NULL,
  remaining INTEGER NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS draws (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  prize_id INTEGER,
  prize_name TEXT,
  created_at TEXT NOT NULL,
  created_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_draws_created ON draws(created_ms DESC);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO settings(key, value) VALUES ('draw_open', '1');
INSERT OR IGNORE INTO settings(key, value) VALUES ('ball_count', '24');
`;

function createDb(): DatabaseSync {
  const dbPath =
    process.env.LUCKY_DB_PATH ??
    path.join(process.cwd(), "data", "lucky.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const database = new DatabaseSync(dbPath);
  database.exec("PRAGMA journal_mode = WAL;");
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec("PRAGMA busy_timeout = 5000;");
  database.exec(SCHEMA);
  return database;
}

const globalForDb = globalThis as typeof globalThis & {
  __luckyDb?: DatabaseSync;
};

export const db: DatabaseSync =
  globalForDb.__luckyDb ?? (globalForDb.__luckyDb = createDb());
