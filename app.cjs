// CommonJS entry point for cPanel "Setup Node.js App" (Phusion Passenger).
// Runs the production ESM bundle after you have executed: npm run build
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'production';
}

import('./dist/server.mjs').catch((err) => {
  console.error('[cpanel] Failed to start travelespapua.com server:', err);
  process.exit(1);
});
