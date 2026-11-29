import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { LOCAL_DB_PORT } from './localDb';

/** Локальная PGlite (D-27) держит одно соединение — пул должен быть из одного. */
export function isLocalPglite(url: string): boolean {
  return new RegExp(`@(127\\.0\\.0\\.1|localhost):${LOCAL_DB_PORT}/`).test(url);
}

export function createPrisma(url: string) {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url, ...(isLocalPglite(url) && { max: 1 }) }),
  });
}
