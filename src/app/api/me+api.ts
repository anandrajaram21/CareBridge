import { requireUser, toUser } from '@/server/auth';
import { route } from '@/server/http';

export const GET = route(async (request) => {
  const user = await requireUser(request);
  return Response.json({ user: toUser(user) });
});
