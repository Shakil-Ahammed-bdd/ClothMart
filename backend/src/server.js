// backend/src/server.js
// Entry point – loads env, starts the Express HTTP server locally,
// and exports the Express app cleanly for Vercel Serverless Functions.

import 'dotenv/config';
import app, { allowedOrigins } from './app.js';
import { initSocketServer } from './realtime/socketServer.js';
import { releaseExpiredReservations } from './services/reservation.service.js';
import { initializeAdmin } from './scripts/initAdmin.js';
import { verifySmtpConnection } from './services/email/email.service.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  const adminResult = await initializeAdmin();
  if (adminResult.status === 'CONFLICT' || adminResult.status === 'DB_ERROR') {
    throw new Error(adminResult.message);
  }

  // Clean up any reservations that expired while the server was offline
  releaseExpiredReservations().catch(() => {});
  // Non-blocking SMTP startup diagnostic (logs success or failure without exposing secrets)
  verifySmtpConnection().catch(() => {});

  const cleanupTimer = setInterval(() => {
    releaseExpiredReservations().catch(() => {});
  }, 60 * 1000);
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  const server = app.listen(PORT, () => {
    console.log('\n╔══════════════════════════════════════════╗');
    console.log('║          ClothMart API Server            ║');
    console.log('╠══════════════════════════════════════════╣');
    console.log(`║  🚀 Running on  : http://localhost:${PORT}  ║`);
    console.log(`║  🌍 Environment : ${(process.env.NODE_ENV || 'development').padEnd(20)}║`);
    console.log('║  Press Ctrl+C to stop                    ║');
    console.log('╚══════════════════════════════════════════╝\n');
  });

  // Attach authenticated Socket.IO server for real-time live support chat
  initSocketServer(server, { allowedOrigins });

  // Graceful shutdown
  process.on('SIGTERM', () => { server.close(() => process.exit(0)); });
  process.on('SIGINT',  () => { server.close(() => process.exit(0)); });
}

if (!process.env.VERCEL) {
  startServer().catch((error) => {
    console.error('Failed to start ClothMart API:', error.message);
    process.exit(1);
  });
}

export default app;
