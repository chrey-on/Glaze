import { createServer } from './app.js';
import { isLoopbackHost, loadServerConfig } from './config.js';

const config = loadServerConfig();
const { app } = await createServer({ config, enableWatcher: true });

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  app.log.info({ signal }, 'Shutting down glaze server');
  try {
    await app.close();
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ port: config.port, host: config.host });
console.log(`[glaze-server] listening on http://${config.host}:${config.port}`);
console.log(`[glaze-server] watching drop folder: ${config.watchDir}`);
if (!isLoopbackHost(config.host) && config.authToken) {
  console.log(`[glaze-server] non-loopback bind active — Bearer token: ${config.authToken}`);
}
