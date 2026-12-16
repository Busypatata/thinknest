import { PrismaClient, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from './env';

export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.databaseUrl }) });
export type Tx = Prisma.TransactionClient;
