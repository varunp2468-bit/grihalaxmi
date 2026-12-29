// Creates the database and tables from database/schema.sql.   Run:  npm run db:init
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config, ROOT } from './config.js';

const { database, ...server } = config.db;
const sql = fs.readFileSync(path.join(ROOT, '..', 'database', 'schema.sql'), 'utf8')
  .replace(/CREATE DATABASE IF NOT EXISTS grihalaxmi/i, `CREATE DATABASE IF NOT EXISTS \`${database}\``)
  .replace(/^USE grihalaxmi;/im, `USE \`${database}\`;`);

try {
  const conn = await mysql.createConnection({ ...server, multipleStatements: true });
  await conn.query(sql);
  await conn.end();
  console.log(`Database "${database}" is ready.`);
} catch (error) {
  console.error('Could not set up the database:', error.message);
  console.error('Check DB_HOST / DB_USER / DB_PASSWORD in backend/.env and that MySQL is running.');
  process.exit(1);
}
