/**
 * Small admin CLI:
 *   node server/cli.js keygen                    print a new DATA_ENCRYPTION_KEY
 *   node server/cli.js grant <email> <role>      set a user's role (user | moderator | admin)
 */
import crypto from 'node:crypto';
import { loadConfig } from './config.js';
import { openDb, audit } from './db.js';

const [cmd, email, role] = process.argv.slice(2);

if (cmd === 'keygen') {
  console.log(crypto.randomBytes(32).toString('base64'));
} else if (cmd === 'grant' && email && ['user', 'moderator', 'admin'].includes(role)) {
  const config = loadConfig();
  const db = openDb(config.dbPath);
  const res = db.prepare('UPDATE users SET role = ? WHERE email = ?').run(role, email.toLowerCase());
  if (!res.changes) { console.error('No account with that email. Register in the app first.'); process.exit(1); }
  audit(db, 'cli', `role.${role}`, email);
  console.log(`${email} is now ${role}`);
} else {
  console.error('Usage: node server/cli.js keygen | grant <email> <user|moderator|admin>');
  process.exit(1);
}
