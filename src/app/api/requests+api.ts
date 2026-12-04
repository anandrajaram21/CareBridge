import { z } from 'zod';

import { requireUser } from '@/server/auth';
import { readJson, route } from '@/server/http';
import { createHelpRequest, listHelpRequests, toHelpRequest } from '@/server/requests';

const TextRequestBody = z.object({
  text: z.string().trim().min(3, 'Please say a little more about what you need.').max(2000),
});

export const GET = route(async (request) => {
  const user = await requireUser(request);
  const rows = await listHelpRequests(user.id);
  return Response.json({ requests: rows.map(toHelpRequest) });
});

/** A typed request. Voice requests go to /api/requests/voice. */
export const POST = route(async (request) => {
  const user = await requireUser(request);
  const { text } = await readJson(request, TextRequestBody);
  const row = await createHelpRequest({ userId: user.id, text, source: 'text' });
  return Response.json({ request: toHelpRequest(row) }, { status: 201 });
});
