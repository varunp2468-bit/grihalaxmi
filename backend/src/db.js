import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,      // DATE/DATETIME come back as plain strings, no timezone surprises
  decimalNumbers: true,   // DECIMAL columns come back as numbers
  namedPlaceholders: false,
});

/** Run fn(conn) inside a transaction. Commits on success, rolls back on any error. */
export async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback().catch(() => {});
    throw error;
  } finally {
    conn.release();
  }
}

export const q = async (conn, sql, params = []) => (await conn.query(sql, params))[0];
