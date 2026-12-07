import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../generated/client'

let prisma: PrismaClient;

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL

  if (!connectionString) {
    throw new Error('DATABASE_URL must be set')
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  })
}

if (process.env.NODE_ENV === 'production') {
  prisma = createPrismaClient();
} else {
  // Ensure we don't instantiate PrismaClient multiple times during development
  if (!global.prisma) {
    global.prisma = createPrismaClient();
  }
  prisma = global.prisma;
}

export { prisma };

declare global {
  var prisma: PrismaClient | undefined;
}
