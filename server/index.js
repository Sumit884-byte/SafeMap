import { loadConfig } from './config.js';
import { createServer } from './app.js';

const config = loadConfig();
const { server } = createServer(config);
server.listen(config.port, config.host, () => {
  console.log(`SafeMap server listening on http://localhost:${config.port}`);
  console.log(`  database: ${config.dbPath}`);
  console.log(`  generative assistant: ${config.llm ? `enabled (${config.llm.model})` : 'not configured (built-in guide assistant only)'}`);
  console.log(`  admin emails configured: ${config.adminEmails.length}`);
  if (config.demo) console.log(`  demo mode: on (shared account ${config.demo.email}; data resets when the server restarts on hosts without a persistent disk)`);
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.close(() => process.exit(0)));
