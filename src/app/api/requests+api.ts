import { z } from 'zod';

import { requireUser } from '@/server/auth';
import { HttpError, readJson, route } from '@/server/http';
import { createHelpRequest, listHelpRequests, toHelpRequest } from '@/server/requests';

const MORE_PLEASE = 'Please say a little more about what you need.';

/**
 * A typed request is just `text`. A spoken request was recognised and translated on the phone: it
 * sends the English `text` plus the `transcript` in the person's own language and the detected
 * Whisper `language` code. Audio never reaches the server.
 */
const CreateRequestBody = z.object({
  text: z.string().trim().min(3, MORE_PLEASE).max(2000),
  source: z.enum(['text', 'voice']).default('text'),
  transcript: z.string().trim().max(2000).nullish(),
  language: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z]{2,3}$/, 'Use a language code such as "hi".')
    .nullish(),
});

export const GET = route(async (request) => {
  const user = await requireUser(request);
  const rows = await listHelpRequests(user.id);
  return Response.json({ requests: rows.map(toHelpRequest) });
});

export const POST = route(async (request) => {
  const user = await requireUser(request);
  const body = await readJson(request, CreateRequestBody);
  if (body.source === 'text' && (body.transcript || body.language)) {
    throw new HttpError(400, 'invalid_input', 'A typed request has no transcript or language.');
  }
  const english = !body.language || body.language === 'en';
  const row = await createHelpRequest({
    userId: user.id,
    text: body.text,
    // Keep the original words only when they differ from the English text.
    transcript: english ? null : body.transcript || null,
    language: body.source === 'voice' ? (body.language ?? null) : null,
    source: body.source,
  });
  return Response.json({ request: toHelpRequest(row) }, { status: 201 });
});
