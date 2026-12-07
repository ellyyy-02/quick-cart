import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { buildMySqlConfig } from './mysql.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function parseSqlWithDelimiters(sqlText) {
  const lines = sqlText.replace(/^\uFEFF/, '').split(/\r?\n/);
  let delimiter = ';';
  let buffer = '';
  const statements = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!buffer && (trimmed === '' || trimmed.startsWith('--'))) {
      continue;
    }

    const delimMatch = trimmed.match(/^DELIMITER\s+(\S+)$/i);
    if (delimMatch) {
      delimiter = delimMatch[1];
      continue;
    }

    if (trimmed.startsWith('--')) {
      continue;
    }

    buffer += (buffer ? '\n' : '') + rawLine;

    const trimmedEnd = buffer.trimEnd();
    if (trimmedEnd.endsWith(delimiter)) {
      const stmt = trimmedEnd.slice(0, trimmedEnd.length - delimiter.length).trim();
      if (stmt) {
        statements.push(stmt);
      }
      buffer = '';
    }
  }

  const leftover = buffer.trim();
  if (leftover) {
    statements.push(leftover);
  }
  return statements;
}

function findSeedSqlPath() {
  const candidates = [
    path.resolve(__dirname, '../../../../database/QuickCart_M3_Database.sql'),
    path.resolve(__dirname, '../../sql/QuickCart_M3_Database.sql')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export async function ensureMySqlBootstrapped() {
  const cfg = buildMySqlConfig();
  const targetDb = cfg.database || 'quickcart_db';

  // Connect without selecting a database first so we can check/create quickcart_db
  const { database: _omit, waitForConnections: _w, connectionLimit: _c, enableKeepAlive: _k, keepAliveInitialDelay: _d, ...connCfg } = cfg;
  const conn = await mysql.createConnection(connCfg);

  try {
    const [tables] = await conn.query(
      `SELECT COUNT(*) AS cnt
         FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'`,
      [targetDb]
    );

    if (Number(tables[0]?.cnt || 0) > 0) {
      return { seeded: false, database: targetDb };
    }

    const sqlPath = findSeedSqlPath();
    if (!sqlPath) {
      throw new Error('QuickCart_M3_Database.sql not found for initial MySQL bootstrap.');
    }

    console.log(`[MySQL Bootstrap] Database "${targetDb}" not initialized yet. Running ${path.basename(sqlPath)}...`);
    const sqlText = fs.readFileSync(sqlPath, 'utf8');
    const statements = parseSqlWithDelimiters(sqlText);

    for (const stmt of statements) {
      await conn.query(stmt);
    }

    console.log(`[MySQL Bootstrap] Successfully executed ${statements.length} SQL statements into "${targetDb}".`);
    return { seeded: true, statements: statements.length, database: targetDb };
  } finally {
    await conn.end();
  }
}
