import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { createSession, normalizeEmail, toUser, verifyPassword } from '@/server/auth';
import { getDb } from '@/server/db/client';
import { users } from '@/server/db/schema';
import { HttpError, readJson, route } from '@/server/http';
import type { AuthResponse } from '@/shared/requests';

const LoginBody = z.object({
  email: z.string().trim().min(1, 'Please enter your email.'),
  password: z.string().min(1, 'Please enter your password.'),
});

export const POST = route(async (request) => {
  const body = await readJson(request, LoginBody);
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, normalizeEmail(body.email))).limit(1);
  // Same message for unknown email and wrong password, so the form doesn't reveal which accounts exist.
  if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
    throw new HttpError(401, 'invalid_credentials', 'That email and password do not match. Please try again.');
  }
  const token = await createSession(user.id);
  return Response.json({ token, user: toUser(user) } satisfies AuthResponse);
});
