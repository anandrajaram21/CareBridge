import { bearerToken, deleteSession } from '@/server/auth';
import { route } from '@/server/http';

export const POST = route(async (request) => {
  const token = bearerToken(request);
  if (token) await deleteSession(token);
  return new Response(null, { status: 204 });
});
