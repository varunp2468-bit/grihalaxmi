// Same format as Werkzeug ("scrypt:N:r:p$salt$hex"), so users exported from the old
// Flask app (data.json) can sign in here without resetting passwords.
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const N = 32768, R = 8, P = 1, KEYLEN = 64;
const derive = (password, salt, n, r, p) =>
  scrypt(password.normalize('NFC'), salt, KEYLEN, { N: n, r, p, maxmem: 132 * n * r * p });

export async function hashPassword(password) {
  const salt = crypto.randomBytes(8).toString('hex');
  const key = await derive(password, salt, N, R, P);
  return `scrypt:${N}:${R}:${P}$${salt}$${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  try {
    const [method, salt, hash] = String(stored).split('$');
    const [name, n, r, p] = method.split(':');
    if (name !== 'scrypt') return false;
    const key = await derive(password, salt, Number(n), Number(r), Number(p));
    const expected = Buffer.from(hash, 'hex');
    return expected.length === key.length && crypto.timingSafeEqual(key, expected);
  } catch {
    return false;
  }
}
