// Copies a data.json from the old Flask app into MySQL (users keep their passwords).
//   npm run db:import                       -> uses ../database/data.json
//   npm run db:import -- path/to/data.json  -> another file
//   add --force to replace data that is already in MySQL
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import { pool, transaction, q } from './db.js';

const args = process.argv.slice(2);
const force = args.includes('--force');
const file = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(ROOT, '..', 'database', 'data.json'));
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const stamp = (s) => (s ? (s.length === 16 ? `${s}:00` : s) : null);

try {
  const [{ n }] = await q(pool, 'SELECT COUNT(*) AS n FROM users');
  if (n > 0 && !force) {
    console.error('MySQL already has data. Use --force to replace it.');
    process.exit(1);
  }
  await transaction(async (conn) => {
    await q(conn, 'SET FOREIGN_KEY_CHECKS = 0');
    for (const t of ['history', 'bill_items', 'bills', 'outward_items', 'outward', 'inward', 'fertilizers', 'retailers', 'users']) {
      await q(conn, `DELETE FROM ${t}`);
    }
    await q(conn, 'SET FOREIGN_KEY_CHECKS = 1');
    for (const u of data.users) {
      await q(conn, 'INSERT INTO users (id, name, username, role, active, password_hash) VALUES (?,?,?,?,?,?)',
        [u.id, u.name, u.username, u.role, u.active ? 1 : 0, u.passwordHash]);
    }
    for (const r of data.retailers) {
      await q(conn, 'INSERT INTO retailers (id, name, contact, address) VALUES (?,?,?,?)', [r.id, r.name, r.contact, r.address]);
    }
    for (const f of data.fertilizers) {
      await q(conn, 'INSERT INTO fertilizers (id, code, name, weight, combination, reorder_level, stock) VALUES (?,?,?,?,?,?,?)',
        [f.id, f.code, f.name, f.weight, f.combination, f.reorderLevel, f.stock]);
    }
    for (const x of data.inward) {
      await q(conn, 'INSERT INTO inward (id, invoice, vehicle, received_date, fertilizer_id, received, unloaded, status, confirmed_at) VALUES (?,?,?,?,?,?,?,?,?)',
        [x.id, x.invoice, x.vehicle, x.date, x.fertilizerId, x.received, x.unloaded, x.status, stamp(x.confirmedAt)]);
    }
    for (const o of data.outward) {
      await q(conn, 'INSERT INTO outward (id, reference, vehicle, out_date, retailer_id) VALUES (?,?,?,?,?)',
        [o.id, o.reference, o.vehicle, o.date, o.retailerId]);
      for (const i of o.items) {
        await q(conn, 'INSERT INTO outward_items (outward_id, fertilizer_id, qty) VALUES (?,?,?)', [o.id, i.fertilizerId, i.qty]);
      }
    }
    for (const b of data.bills) {
      await q(conn, 'INSERT INTO bills (id, bill_date, total, outward_id) VALUES (?,?,?,?)', [b.id, b.date, b.total, b.outwardId]);
      for (const i of b.items) {
        await q(conn, 'INSERT INTO bill_items (bill_id, fertilizer_id, qty, rate, amount, retailer_id) VALUES (?,?,?,?,?,?)',
          [b.id, i.fertilizerId, i.qty, i.rate, i.amount, i.retailerId]);
      }
    }
    for (const h of data.history) {
      await q(conn, 'INSERT INTO history (id, fertilizer_id, type, reference, vehicle, qty_in, qty_out, created_at, user_id) VALUES (?,?,?,?,?,?,?,?,?)',
        [h.id, h.fertilizerId, h.type, h.reference, h.vehicle, h.qtyIn, h.qtyOut, stamp(h.date), h.userId]);
    }
  });
  console.log(`Imported ${data.users.length} users, ${data.retailers.length} retailers, ${data.fertilizers.length} fertilizers, `
    + `${data.inward.length} inward, ${data.outward.length} outward, ${data.bills.length} bills, ${data.history.length} history rows.`);
} catch (error) {
  console.error('Import failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
