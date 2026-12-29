export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const IST_OFFSET_MS = 5.5 * 3600 * 1000;
const pad = (n) => String(n).padStart(2, '0');
/** Current time in India (IST) as a plain object. */
export function nowIST() {
  const d = new Date(Date.now() + IST_OFFSET_MS);
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return { date, stamp: `${date} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` };
}

export function body(req) {
  const data = req.body;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ApiError('Invalid request.');
  return data;
}

export function text(data, key, label, limit, required = true) {
  const value = String(data[key] ?? '').trim();
  if (required && !value) throw new ApiError(`${label} is required.`);
  if (value.length > limit) throw new ApiError(`${label} can be at most ${limit} characters.`);
  return value;
}

export function whole(value, label, minimum = 1, maximum = 1_000_000) {
  const s = String(value ?? '').trim();
  if (!/^[+-]?\d+(\.0*)?$/.test(s)) throw new ApiError(`${label} must be a whole number.`);
  const n = Number(s);
  if (!(n >= minimum && n <= maximum)) throw new ApiError(`${label} must be between ${minimum} and ${maximum}.`);
  return n;
}

/** Returns the rate in paise (integer) so that money maths is exact. */
export function moneyPaise(value, label) {
  const s = String(value ?? '').trim();
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) throw new ApiError(`${label} must be a number.`);
  const paise = Math.round(Number(s) * 100);
  if (!(paise > 0 && paise <= 100_000_000)) throw new ApiError(`${label} must be more than 0 and at most 1000000.`);
  return paise;
}

export function pastDate(data, key, label) {
  const s = String(data[key] ?? '');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!d || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw new ApiError(`${label} is not a valid date.`);
  if (s > nowIST().date) throw new ApiError(`${label} cannot be in the future.`);
  return s;
}

/** Validate the fertilizer lines of a vehicle. Returns a Map(fertilizerId -> qty). */
export function lines(data) {
  const items = data.items;
  if (!Array.isArray(items) || !items.length) throw new ApiError('Add at least one fertilizer.');
  const result = new Map();
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new ApiError('Invalid fertilizer line.');
    const id = whole(item.fertilizerId, 'Fertilizer', 1, 2_147_483_647);
    if (result.has(id)) throw new ApiError('Each fertilizer can appear only once per record.');
    result.set(id, whole(item.qty, 'Quantity'));
  }
  return result;
}
