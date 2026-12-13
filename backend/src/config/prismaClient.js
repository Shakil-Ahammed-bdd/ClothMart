// backend/src/config/prismaClient.js
// Singleton Prisma client.
// Import this file everywhere you need database access.
// Using a singleton prevents opening too many DB connections.

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === 'development'
      ? ['query', 'info', 'warn', 'error']
      : ['error'],
});

// Graceful teardown (useful in tests and serverless)
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

export default prisma;
