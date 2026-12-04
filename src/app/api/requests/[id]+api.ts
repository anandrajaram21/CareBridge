import { z } from 'zod';

import { requireUser } from '@/server/auth';
import { HttpError, readJson, route } from '@/server/http';
import { getHelpRequest, setHelpRequestStatus, toHelpRequest } from '@/server/requests';
import { REQUEST_STATUSES } from '@/shared/requests';

type Params = { id: string };

const UpdateBody = z.object({ status: z.enum(REQUEST_STATUSES) });

function notFound(): never {
  throw new HttpError(404, 'not_found', 'This request was not found.');
}

export const GET = route<Params>(async (request, { id }) => {
  const user = await requireUser(request);
  const row = (await getHelpRequest(user.id, id)) ?? notFound();
  return Response.json({ request: toHelpRequest(row) });
});

export const PATCH = route<Params>(async (request, { id }) => {
  const user = await requireUser(request);
  const { status } = await readJson(request, UpdateBody);
  const row = (await setHelpRequestStatus(user.id, id, status)) ?? notFound();
  return Response.json({ request: toHelpRequest(row) });
});
