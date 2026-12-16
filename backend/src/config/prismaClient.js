// backend/src/config/prismaClient.js
// Singleton Prisma client using the PostgreSQL driver adapter with resilient pool settings
// for remote PostgreSQL hosts (e.g. db.prisma.io:5432).
import 'dotenv/config';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/index.js';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

pool.on('error', (err) => {
  console.warn('[PrismaPool] Idle PostgreSQL client error (pool will reconnect):', err.message);
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({
  adapter,
  log:
    process.env.NODE_ENV === 'development'
      ? ['info', 'warn', 'error']
      : ['error'],
});

process.on('beforeExit', async () => {
  await prisma.$disconnect();
  await pool.end().catch(() => {});
});

export default prisma;
