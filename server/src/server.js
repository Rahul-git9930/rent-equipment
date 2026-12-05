import { config } from './config/env.js';
import { createServer } from 'node:http';
import app from './app.js';
import { connectDatabase } from './config/db.js';
import { attachRealtime } from './realtime/socket.js';

try {
  await connectDatabase();
  const server = createServer(app);
  attachRealtime(server, config.clientOrigin);
  server.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}`);
  });
} catch (error) {
  console.error(`Startup failed: ${error.message}`);
  process.exit(1);
}
