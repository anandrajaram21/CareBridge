import { and, desc, eq } from 'drizzle-orm';

import { newId } from './auth';
import { classifyRequest } from './classify/jev';
import { getDb } from './db/client';
import { type HelpRequestRow, helpRequests } from './db/schema';
import { languageName } from './speech/whisper';

import { EMERGENCY_THRESHOLD, type HelpRequest, type RequestSource, type RequestStatus } from '@/shared/requests';

export type NewHelpRequest = {
  userId: string;
  text: string;
  transcript?: string | null;
  language?: string | null;
  source: RequestSource;
};

/** Classifies the request with Jev (or degrades to `unclassified`) and stores it. */
export async function createHelpRequest(input: NewHelpRequest): Promise<HelpRequestRow> {
  const language = input.language ?? null;
  const classification = await classifyRequest({
    text: input.text,
    transcript: input.transcript,
    languageName: languageName(language),
  });
  const now = new Date();
  const row: HelpRequestRow = {
    id: newId(),
    userId: input.userId,
    text: input.text,
    transcript: input.transcript ?? null,
    language,
    source: input.source,
    category: classification.category,
    urgency: classification.urgency,
    emergency: classification.emergency,
    classificationNote: classification.note,
    classifiedBy: classification.classifiedBy,
    status: 'open',
    createdAt: now,
    updatedAt: now,
  };
  const db = await getDb();
  await db.insert(helpRequests).values(row);
  return row;
}

export async function listHelpRequests(userId: string): Promise<HelpRequestRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(helpRequests)
    .where(eq(helpRequests.userId, userId))
    .orderBy(desc(helpRequests.createdAt))
    .limit(200);
}

export async function getHelpRequest(userId: string, id: string): Promise<HelpRequestRow | undefined> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(helpRequests)
    .where(and(eq(helpRequests.id, id), eq(helpRequests.userId, userId)))
    .limit(1);
  return row;
}

export async function setHelpRequestStatus(userId: string, id: string, status: RequestStatus) {
  const db = await getDb();
  await db
    .update(helpRequests)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(helpRequests.id, id), eq(helpRequests.userId, userId)));
  return getHelpRequest(userId, id);
}

export function toHelpRequest(row: HelpRequestRow): HelpRequest {
  return {
    id: row.id,
    text: row.text,
    transcript: row.transcript,
    language: row.language,
    languageName: languageName(row.language),
    source: row.source,
    category: row.category,
    urgency: row.urgency,
    emergency: (row.emergency ?? 0) >= EMERGENCY_THRESHOLD,
    classificationNote: row.classificationNote,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
