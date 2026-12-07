import mysql from 'mysql2/promise';

export function buildMySqlConfig() {
  let host = process.env.MYSQL_HOST || process.env.MYSQLHOST || '127.0.0.1';
  let port = Number(process.env.MYSQL_PORT || process.env.MYSQLPORT || 3306);
  let user = process.env.MYSQL_USER || process.env.MYSQLUSER || 'root';
  let password = process.env.MYSQL_PASSWORD ?? process.env.MYSQLPASSWORD ?? '';
  const database = process.env.MYSQL_DATABASE || 'quickcart_db';

  if (process.env.MYSQL_URL && !process.env.MYSQL_HOST && !process.env.MYSQLHOST) {
    try {
      const parsed = new URL(process.env.MYSQL_URL);
      host = parsed.hostname || host;
      port = Number(parsed.port || port);
      user = decodeURIComponent(parsed.username || user);
      password = decodeURIComponent(parsed.password || password);
    } catch {
      // Fall back to discrete environment variables
    }
  }

  return {
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    namedPlaceholders: false,
    decimalNumbers: true,
    ...(process.env.MYSQL_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {})
  };
}

const pool = mysql.createPool(buildMySqlConfig());

export async function testMySqlConnection() {
  const [rows] = await pool.query('SELECT DATABASE() AS db, VERSION() AS version');
  return rows[0];
}

export default pool;
