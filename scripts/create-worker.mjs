// Creates a cafeteria worker account (workers cannot self-register).
// Usage: node scripts/create-worker.mjs "Name" email@school.de 'password' [--remote]
// Prints nothing but runs `wrangler d1 execute` against the local DB, or the remote DB with --remote.
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const [name, emailRaw, password, flag] = process.argv.slice(2);
if (!name || !emailRaw || !password) {
  console.error('Usage: node scripts/create-worker.mjs "Name" email password [--remote]');
  process.exit(1);
}
if (password.length < 8) {
  console.error('Password must be at least 8 characters.');
  process.exit(1);
}

const iterations = 100_000;
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
const passwordHash = `pbkdf2$${iterations}$${salt.toString('base64')}$${hash.toString('base64')}`;

const esc = (s) => s.replaceAll("'", "''");
const sql =
  `INSERT INTO users (id, email, password_hash, role, name, created_at) VALUES ` +
  `('${randomUUID()}', '${esc(emailRaw.trim().toLowerCase())}', '${passwordHash}', 'worker', '${esc(name)}', ${Date.now()});`;

execFileSync('npx', ['wrangler', 'd1', 'execute', 'kantine', flag === '--remote' ? '--remote' : '--local', '--command', sql], {
  stdio: 'inherit',
});
console.log(`Worker account created for ${emailRaw}`);
