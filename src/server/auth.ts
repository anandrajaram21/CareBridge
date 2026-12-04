// Passwords are hashed with scrypt. Sessions are random opaque bearer tokens: the client keeps the
// token, the database keeps only its SHA-256, so a leaked database can't be used to log in, and
// logging out (or deleting the row) revokes a session immediately.
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';

import { and, eq, gt, lt } from 'drizzle-orm';

import { getDb } from './db/client';
import { sessions, type UserRow, users } from './db/schema';
import { HttpError } from './http';

import type { User } from '@/shared/requests';

const SCRYPT = { N: 16384, r: 8, p: 1, keyLength: 64 } as const;
export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

function scryptAsync(password: string, salt: Buffer, keyLength: number, options: { N: number; r: number; p: number }) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, keyLength, options, (error, key) => (error ? reject(error) : resolve(key))),
  );
}

/** `scrypt$N$r$p$salt$hash`, with salt and hash in base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const { N, r, p, keyLength } = SCRYPT;
  const key = await scryptAsync(password, salt, keyLength, { N, r, p });
  return ['scrypt', N, r, p, salt.toString('base64url'), key.toString('base64url')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, n, r, p, salt, hash] = stored.split('$');
  if (algorithm !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const key = await scryptAsync(password, Buffer.from(salt, 'base64url'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(key, expected);
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('base64url');
}

export async function createSession(userId: string): Promise<string> {
  const db = await getDb();
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  // Housekeeping: drop this user's expired sessions.
  await db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date(now))));
  await db.insert(sessions).values({
    id: hashToken(token),
    userId,
    createdAt: new Date(now),
    expiresAt: new Date(now + SESSION_MS),
  });
  return token;
}

export async function deleteSession(token: string) {
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
}

export function bearerToken(request: Request): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '');
  return match?.[1] ?? null;
}

/** The signed-in user, or a 401. */
export async function requireUser(request: Request): Promise<UserRow> {
  const token = bearerToken(request);
  if (!token) throw new HttpError(401, 'unauthorized', 'Please sign in.');
  const db = await getDb();
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row) throw new HttpError(401, 'unauthorized', 'Your session has expired. Please sign in again.');
  return row.user;
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function newId() {
  return randomUUID();
}

export function toUser(row: UserRow): User {
  return { id: row.id, name: row.name, email: row.email, phone: row.phone };
}
