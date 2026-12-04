import { z } from 'zod';

import { createSession, hashPassword, newId, normalizeEmail, toUser } from '@/server/auth';
import { getDb } from '@/server/db/client';
import { users } from '@/server/db/schema';
import { HttpError, readJson, route } from '@/server/http';
import type { AuthResponse } from '@/shared/requests';

const SignupBody = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(100),
  email: z.email('Please enter a valid email address.').max(200),
  password: z.string().min(8, 'Use at least 8 characters.').max(200),
  phone: z.string().trim().max(30).optional(),
});

export const POST = route(async (request) => {
  const body = await readJson(request, SignupBody);
  const db = await getDb();
  const row = {
    id: newId(),
    name: body.name,
    email: normalizeEmail(body.email),
    phone: body.phone || null,
    passwordHash: await hashPassword(body.password),
    createdAt: new Date(),
  };
  const inserted = await db.insert(users).values(row).onConflictDoNothing().returning({ id: users.id });
  if (inserted.length === 0) {
    throw new HttpError(409, 'email_taken', 'An account with this email already exists. Please sign in.');
  }
  const token = await createSession(row.id);
  return Response.json({ token, user: toUser(row) } satisfies AuthResponse, { status: 201 });
});
