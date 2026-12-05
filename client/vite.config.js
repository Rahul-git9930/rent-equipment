import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const serverEnvPath = fileURLToPath(new URL('../server/.env', import.meta.url));
let serverPort = '5000';
try {
  const match = readFileSync(serverEnvPath, 'utf8').match(/^PORT\s*=\s*['"]?(\d+)/m);
  if (match) serverPort = match[1];
} catch {
  // Keep the conventional API port when the server-local .env is absent.
}
const apiTarget = process.env.VITE_API_PROXY_TARGET || `http://localhost:${serverPort}`;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': apiTarget,
      '/uploads': apiTarget
    }
  }
});
