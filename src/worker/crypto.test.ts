import { describe, expect, it } from 'vitest';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from './crypto';

describe('password hashing', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(hash.startsWith('pbkdf2$100000$')).toBe(true);
    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });

  it('uses a fresh salt each time', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('rejects malformed stored hashes', async () => {
    expect(await verifyPassword('x', 'garbage')).toBe(false);
  });
});

describe('jwt', () => {
  const payload = { sub: 'u1', role: 'teacher' as const, name: 'Frau Beispiel', exp: 2_000_000_000 };

  it('round-trips a valid token', async () => {
    const token = await signJwt(payload, 'secret');
    expect(await verifyJwt(token, 'secret', 1_900_000_000)).toEqual(payload);
  });

  it('rejects a wrong secret, a tampered payload and an expired token', async () => {
    const token = await signJwt(payload, 'secret');
    expect(await verifyJwt(token, 'other', 1_900_000_000)).toBeNull();
    const [h, , s] = token.split('.');
    const forged = btoa(JSON.stringify({ ...payload, role: 'worker' })).replace(/=+$/, '');
    expect(await verifyJwt(`${h}.${forged}.${s}`, 'secret', 1_900_000_000)).toBeNull();
    expect(await verifyJwt(token, 'secret', 2_000_000_001)).toBeNull();
  });

  it('rejects alg none and junk', async () => {
    const none = `${btoa('{"alg":"none"}')}.${btoa(JSON.stringify(payload))}.`;
    expect(await verifyJwt(none, 'secret', 1)).toBeNull();
    expect(await verifyJwt('a.b', 'secret', 1)).toBeNull();
  });
});
