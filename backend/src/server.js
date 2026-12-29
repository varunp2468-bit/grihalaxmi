import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieSession from 'cookie-session';
import { config, ROOT } from './config.js';
import { pool, transaction, q } from './db.js';
import { hashPassword, verifyPassword } from './password.js';
import { ApiError, body, text, whole, moneyPaise, pastDate, lines, nowIST } from './validate.js';

const ALL_ROLES = ['OWNER', 'MANAGER', 'STAFF', 'BILLING'];
const MASTER = ['OWNER', 'MANAGER'];
const GODOWN = ['OWNER', 'MANAGER', 'STAFF'];
const BILLS = ['OWNER', 'MANAGER', 'BILLING'];

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.use(cookieSession({
  name: 'grihalaxmi',
  keys: [config.secret],
  maxAge: 10 * 3600 * 1000,
  httpOnly: true,
  sameSite: 'lax',
}));

// Wrap async handlers so errors reach the error handler.
const route = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

// Another website cannot send a JSON request with our cookie without CORS permission.
app.use((req, res, next) => {
  if (req.method === 'POST' && !req.is('application/json')) return next(new ApiError('Requests must be JSON.', 415));
  next();
});

// ---------- security ----------
async function currentUser(req) {
  const id = req.session?.userId;
  if (!id) return null;
  const [user] = await q(pool, 'SELECT id, name, username, role FROM users WHERE id = ? AND active = 1', [id]);
  return user || null;
}

function allowed(roles, handler) {
  return route(async (req, res) => {
    const user = await currentUser(req);
    if (!user) {
      req.session = null;
      throw new ApiError('Please sign in.', 401);
    }
    if (!roles.includes(user.role)) throw new ApiError('Your role does not allow this action.', 403);
    req.user = user;
    return handler(req, res);
  });
}

// ---------- records ----------
const stockStatus = (quantity, reorder) => (quantity === 0 ? 'Out of Stock' : quantity < reorder ? 'Low Stock' : 'Available');
const minutes = (stamp) => (stamp ? stamp.slice(0, 16) : null);

async function findOne(conn, table, id, label, lock = false) {
  const [row] = await q(conn, `SELECT * FROM ${table} WHERE id = ?${lock ? ' FOR UPDATE' : ''}`, [id]);
  if (!row) throw new ApiError(`${label} not found.`, 404);
  return row;
}

async function addHistory(conn, fertilizerId, type, reference, vehicle, qtyIn, qtyOut, userId) {
  await q(conn,
    'INSERT INTO history (fertilizer_id, type, reference, vehicle, qty_in, qty_out, created_at, user_id) VALUES (?,?,?,?,?,?,?,?)',
    [fertilizerId, type, reference, vehicle, qtyIn, qtyOut, nowIST().stamp, userId]);
}

async function changeStock(conn, fertilizerId, delta, type, reference, vehicle, userId) {
  const item = await findOne(conn, 'fertilizers', fertilizerId, 'Fertilizer', true);
  const quantity = item.stock + delta;
  if (quantity < 0) throw new ApiError(`Insufficient stock for ${item.name}. Available: ${item.stock} bags.`, 409);
  await q(conn, 'UPDATE fertilizers SET stock = ? WHERE id = ?', [quantity, fertilizerId]);
  if (delta) await addHistory(conn, fertilizerId, type, reference, vehicle, Math.max(delta, 0), Math.max(-delta, 0), userId);
}

async function createUser(conn, name, username, password, role) {
  const [exists] = await q(conn, 'SELECT id FROM users WHERE username = ?', [username]);
  if (exists) throw new ApiError('That username already exists.', 409);
  const result = await q(conn, 'INSERT INTO users (name, username, role, active, password_hash) VALUES (?,?,?,1,?)',
    [name, username, role, await hashPassword(password)]);
  return result.insertId;
}

// ---------- session ----------
app.get('/api/status', route(async (req, res) => {
  const [{ n }] = await q(pool, 'SELECT COUNT(*) AS n FROM users');
  res.json({ needsSetup: n === 0 });
}));

app.post('/api/setup', route(async (req, res) => {
  const data = body(req);
  const name = text(data, 'name', 'Full name', 100);
  const username = text(data, 'username', 'Username', 60).toLowerCase();
  const password = String(data.password ?? '');
  if (password.length < 8) throw new ApiError('Password must be at least 8 characters.');
  const userId = await transaction(async (conn) => {
    const [{ n }] = await q(conn, 'SELECT COUNT(*) AS n FROM users FOR UPDATE');
    if (n > 0) throw new ApiError('Setup is already done. Please sign in.', 409);
    const id = await createUser(conn, name, username, password, 'OWNER');
    const [{ f }] = await q(conn, 'SELECT COUNT(*) AS f FROM fertilizers');
    if (data.sample && f === 0) await loadSample(conn, id);
    return id;
  });
  req.session = { userId };
  res.status(201).json({ ok: true });
}));

async function loadSample(conn, userId) {
  const sample = JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'database', 'sample_data.json'), 'utf8'));
  for (const r of sample.retailers) {
    await q(conn, 'INSERT INTO retailers (id, name, contact, address) VALUES (?,?,?,?)', [r.id, r.name, r.contact, r.address]);
  }
  for (const f of sample.fertilizers) {
    await q(conn, 'INSERT INTO fertilizers (id, code, name, weight, combination, reorder_level, stock) VALUES (?,?,?,?,?,?,?)',
      [f.id, f.code, f.name, f.weight, f.combination, f.reorderLevel, f.stock]);
    await addHistory(conn, f.id, 'OPENING', 'Opening stock', null, f.stock, 0, userId);
  }
  for (const b of sample.bills) {
    await q(conn, 'INSERT INTO bills (id, bill_date, total, outward_id) VALUES (?,?,?,NULL)', [b.id, b.date, b.total]);
    for (const i of b.items) {
      await q(conn, 'INSERT INTO bill_items (bill_id, fertilizer_id, qty, rate, amount, retailer_id) VALUES (?,?,?,?,?,?)',
        [b.id, i.fertilizerId, i.qty, i.rate, i.amount, i.retailerId]);
    }
  }
}

app.post('/api/login', route(async (req, res) => {
  const data = body(req);
  const username = String(data.username ?? '').trim().toLowerCase();
  const [user] = await q(pool, 'SELECT id, password_hash FROM users WHERE username = ? AND active = 1', [username]);
  if (!user || !(await verifyPassword(String(data.password ?? ''), user.password_hash))) {
    throw new ApiError('Wrong username or password.', 401);
  }
  req.session = { userId: user.id };
  res.json({ ok: true });
}));

app.post('/api/logout', (req, res) => {
  req.session = null;
  res.json({ ok: true });
});

// ---------- read ----------
app.get('/api/data', allowed(ALL_ROLES, async (req, res) => {
  const user = req.user;
  const [fertRows, retailers, inwardRows, outwardRows, itemRows, historyRows, billRows, billItemRows] = await Promise.all([
    q(pool, 'SELECT * FROM fertilizers ORDER BY LOWER(name)'),
    q(pool, 'SELECT id, name, contact, address FROM retailers ORDER BY LOWER(name)'),
    q(pool, 'SELECT * FROM inward ORDER BY id DESC'),
    q(pool, 'SELECT o.*, r.name AS retailer, b.id AS bill_id FROM outward o JOIN retailers r ON r.id = o.retailer_id LEFT JOIN bills b ON b.outward_id = o.id ORDER BY o.id DESC'),
    q(pool, 'SELECT outward_id, fertilizer_id, qty FROM outward_items ORDER BY id'),
    q(pool, 'SELECT * FROM history ORDER BY id DESC'),
    BILLS.includes(user.role) ? q(pool, 'SELECT b.*, o.reference FROM bills b LEFT JOIN outward o ON o.id = b.outward_id ORDER BY b.id DESC') : [],
    BILLS.includes(user.role) ? q(pool, 'SELECT bi.*, r.name AS retailer FROM bill_items bi JOIN retailers r ON r.id = bi.retailer_id ORDER BY bi.id') : [],
  ]);

  const itemsOf = new Map();
  for (const i of itemRows) {
    if (!itemsOf.has(i.outward_id)) itemsOf.set(i.outward_id, []);
    itemsOf.get(i.outward_id).push({ fertilizerId: i.fertilizer_id, qty: i.qty });
  }
  const billItems = new Map();
  for (const i of billItemRows) {
    if (!billItems.has(i.bill_id)) billItems.set(i.bill_id, []);
    billItems.get(i.bill_id).push({
      fertilizerId: i.fertilizer_id, qty: i.qty, rate: i.rate, amount: i.amount, retailerId: i.retailer_id, retailer: i.retailer,
    });
  }

  const result = {
    user,
    today: nowIST().date,
    fertilizers: fertRows.map((f) => ({
      id: f.id, code: f.code, name: f.name, weight: f.weight, combination: f.combination,
      reorderLevel: f.reorder_level, stock: f.stock, status: stockStatus(f.stock, f.reorder_level),
    })),
    retailers,
    inward: inwardRows.map((x) => ({
      id: x.id, invoice: x.invoice, vehicle: x.vehicle, date: x.received_date, fertilizerId: x.fertilizer_id,
      received: x.received, unloaded: x.unloaded, status: x.status, confirmedAt: minutes(x.confirmed_at),
    })),
    outward: outwardRows.map((o) => ({
      id: o.id, reference: o.reference, vehicle: o.vehicle, date: o.out_date, retailerId: o.retailer_id,
      items: itemsOf.get(o.id) || [], retailer: o.retailer, billId: o.bill_id ?? null,
    })),
    history: historyRows.map((t) => ({
      id: t.id, fertilizerId: t.fertilizer_id, type: t.type, reference: t.reference, vehicle: t.vehicle,
      qtyIn: t.qty_in, qtyOut: t.qty_out, date: minutes(t.created_at), userId: t.user_id,
    })),
    bills: billRows.map((b) => ({
      id: b.id, date: b.bill_date, total: b.total, outwardId: b.outward_id, reference: b.reference ?? null,
      items: billItems.get(b.id) || [],
    })),
    users: [],
  };
  if (user.role === 'OWNER') {
    const users = await q(pool, 'SELECT id, name, username, role, active FROM users ORDER BY id');
    result.users = users.map((u) => ({ ...u, active: !!u.active }));
  }
  res.json(result);
}));

// ---------- write ----------
app.post('/api/fertilizers', allowed(MASTER, async (req, res) => {
  const data = body(req);
  const code = text(data, 'code', 'Product code', 40).toUpperCase();
  const name = text(data, 'name', 'Fertilizer name', 100);
  const weight = text(data, 'weight', 'Weight', 20);
  const combination = text(data, 'combination', 'Combination', 30);
  const reorder = whole(data.reorderLevel ?? 100, 'Reorder level', 0);
  const stock = whole(data.opening ?? 0, 'Opening stock', 0);
  const id = await transaction(async (conn) => {
    const [dup] = await q(conn, 'SELECT id FROM fertilizers WHERE code = ?', [code]);
    if (dup) throw new ApiError('That product code already exists.', 409);
    const r = await q(conn, 'INSERT INTO fertilizers (code, name, weight, combination, reorder_level, stock) VALUES (?,?,?,?,?,?)',
      [code, name, weight, combination, reorder, stock]);
    if (stock) await addHistory(conn, r.insertId, 'OPENING', 'Opening stock', null, stock, 0, req.user.id);
    return r.insertId;
  });
  res.status(201).json({ id });
}));

app.post('/api/retailers', allowed(BILLS, async (req, res) => {
  const data = body(req);
  const name = text(data, 'name', 'Retailer name', 50);
  const contact = text(data, 'contact', 'Contact number', 15);
  const address = text(data, 'address', 'Address', 100);
  const digits = contact.replace(/^\++/, '');
  if (!/^\d+$/.test(digits) || digits.length < 10) throw new ApiError('Enter a valid contact number.');
  const r = await q(pool, 'INSERT INTO retailers (name, contact, address) VALUES (?,?,?)', [name, contact, address]);
  res.status(201).json({ id: r.insertId });
}));

app.post('/api/inward', allowed(GODOWN, async (req, res) => {
  const data = body(req);
  const invoice = text(data, 'invoice', 'Invoice number', 60).toUpperCase();
  const vehicle = text(data, 'vehicle', 'Vehicle number', 30).toUpperCase();
  const received = pastDate(data, 'date', 'Received date');
  const items = lines(data);
  await transaction(async (conn) => {
    const [dup] = await q(conn, 'SELECT id FROM inward WHERE invoice = ? LIMIT 1 FOR UPDATE', [invoice]);
    if (dup) throw new ApiError('That invoice number already exists.', 409);
    for (const [fertilizerId, quantity] of items) {
      await findOne(conn, 'fertilizers', fertilizerId, 'Fertilizer');
      await q(conn,
        "INSERT INTO inward (invoice, vehicle, received_date, fertilizer_id, received, unloaded, status, confirmed_at) VALUES (?,?,?,?,?,NULL,'PENDING',NULL)",
        [invoice, vehicle, received, fertilizerId, quantity]);
    }
  });
  res.status(201).json({ ok: true });
}));

app.post('/api/unloading/:id/confirm', allowed(GODOWN, async (req, res) => {
  const data = body(req);
  const id = Number(req.params.id);
  await transaction(async (conn) => {
    const row = await findOne(conn, 'inward', id, 'Unloading record', true);
    if (row.status === 'CONFIRMED') throw new ApiError('This unloading is already confirmed.', 409);
    const unloaded = whole(data.unloaded, 'Unloaded quantity', 0, row.received);
    await q(conn, "UPDATE inward SET unloaded = ?, status = 'CONFIRMED', confirmed_at = ? WHERE id = ?", [unloaded, nowIST().stamp, id]);
    await changeStock(conn, row.fertilizer_id, unloaded, 'INWARD', row.invoice, row.vehicle, req.user.id);
  });
  res.json({ ok: true });
}));

app.post('/api/outward', allowed(GODOWN, async (req, res) => {
  const data = body(req);
  const reference = text(data, 'reference', 'Reference number', 60).toUpperCase();
  const vehicle = text(data, 'vehicle', 'Vehicle number', 30).toUpperCase();
  const outDate = pastDate(data, 'date', 'Dispatch date');
  const retailerId = whole(data.retailerId, 'Retailer', 1, 2_147_483_647);
  const items = lines(data);
  const id = await transaction(async (conn) => {
    await findOne(conn, 'retailers', retailerId, 'Retailer');
    const [dup] = await q(conn, 'SELECT id FROM outward WHERE reference = ? FOR UPDATE', [reference]);
    if (dup) throw new ApiError('That reference number already exists.', 409);
    // Lock fertilizers in id order so two simultaneous dispatches cannot deadlock.
    for (const [fertilizerId, quantity] of [...items].sort((a, b) => a[0] - b[0])) {
      await changeStock(conn, fertilizerId, -quantity, 'OUTWARD', reference, vehicle, req.user.id);
    }
    const r = await q(conn, 'INSERT INTO outward (reference, vehicle, out_date, retailer_id) VALUES (?,?,?,?)',
      [reference, vehicle, outDate, retailerId]);
    for (const [fertilizerId, quantity] of items) {
      await q(conn, 'INSERT INTO outward_items (outward_id, fertilizer_id, qty) VALUES (?,?,?)', [r.insertId, fertilizerId, quantity]);
    }
    return r.insertId;
  });
  res.status(201).json({ id });
}));

app.post('/api/bills', allowed(BILLS, async (req, res) => {
  const data = body(req);
  const outwardId = whole(data.outwardId, 'Dispatch', 1, 2_147_483_647);
  const billDate = pastDate(data, 'date', 'Bill date');
  const items = data.items;
  if (!Array.isArray(items) || !items.every((i) => i && typeof i === 'object' && !Array.isArray(i))) {
    throw new ApiError('Enter the billing lines.');
  }
  const id = await transaction(async (conn) => {
    const dispatch = await findOne(conn, 'outward', outwardId, 'Dispatch', true);
    const [billed] = await q(conn, 'SELECT id FROM bills WHERE outward_id = ?', [outwardId]);
    if (billed) throw new ApiError('That dispatch is already billed.', 409);
    if (billDate < dispatch.out_date) throw new ApiError('Bill date cannot be before the dispatch date.');
    const dispatched = new Map((await q(conn, 'SELECT fertilizer_id, qty FROM outward_items WHERE outward_id = ?', [outwardId]))
      .map((i) => [i.fertilizer_id, i.qty]));
    const sold = new Map();
    for (const item of items) {
      const fertilizerId = whole(item.fertilizerId, 'Fertilizer', 1, 2_147_483_647);
      if (!dispatched.has(fertilizerId) || sold.has(fertilizerId)) throw new ApiError('Bill lines must match the dispatch.');
      const qty = whole(item.qty, 'Billable quantity', 1, dispatched.get(fertilizerId));
      sold.set(fertilizerId, { qty, ratePaise: moneyPaise(item.rate, 'Rate') });
    }
    if (sold.size !== dispatched.size) throw new ApiError('Every dispatched fertilizer needs a billing line.');
    const totalPaise = [...sold.values()].reduce((sum, s) => sum + s.qty * s.ratePaise, 0);
    if (totalPaise >= 10_000_000_000 * 100) throw new ApiError('Bill total is too large.');
    const r = await q(conn, 'INSERT INTO bills (bill_date, total, outward_id) VALUES (?,?,?)', [billDate, totalPaise / 100, outwardId]);
    for (const [fertilizerId, s] of sold) {
      await q(conn, 'INSERT INTO bill_items (bill_id, fertilizer_id, qty, rate, amount, retailer_id) VALUES (?,?,?,?,?,?)',
        [r.insertId, fertilizerId, s.qty, s.ratePaise / 100, (s.qty * s.ratePaise) / 100, dispatch.retailer_id]);
    }
    return r.insertId;
  });
  res.status(201).json({ id });
}));

app.post('/api/users', allowed(['OWNER'], async (req, res) => {
  const data = body(req);
  const name = text(data, 'name', 'Full name', 100);
  const username = text(data, 'username', 'Username', 60).toLowerCase();
  const password = String(data.password ?? '');
  const role = data.role;
  if (password.length < 8) throw new ApiError('Password must be at least 8 characters.');
  if (!ALL_ROLES.includes(role)) throw new ApiError('Choose a valid role.');
  const id = await transaction((conn) => createUser(conn, name, username, password, role));
  res.status(201).json({ id });
}));

app.post('/api/users/:id/active', allowed(['OWNER'], async (req, res) => {
  const id = Number(req.params.id);
  const active = body(req).active;
  if (typeof active !== 'boolean') throw new ApiError('Invalid request.');
  if (id === req.user.id) throw new ApiError('You cannot disable your own account.');
  await findOne(pool, 'users', id, 'User');
  await q(pool, 'UPDATE users SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
  res.json({ ok: true });
}));

// ---------- unknown API routes, errors ----------
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Serve the built React app (frontend/dist) when it exists.
const dist = path.join(ROOT, '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((error, req, res, next) => {
  if (error instanceof ApiError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
    return res.status(400).json({ error: 'Invalid request.' });
  }
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That record already exists.' });
  console.error(error);
  if (error.code === 'ECONNREFUSED' || error.code === 'ER_ACCESS_DENIED_ERROR' || error.code === 'ER_BAD_DB_ERROR') {
    return res.status(500).json({ error: 'Cannot reach the MySQL database. Check backend/.env and run: npm run db:init' });
  }
  res.status(500).json({ error: 'Something went wrong on the server. Check the terminal window for details.' });
});

app.listen(config.port, config.host, () => {
  console.log(`Open http://${config.host}:${config.port} in your browser. Keep this window open.`);
});
