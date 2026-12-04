import { type SystemOneRequest, type SystemOneResult, TypeSafeClient } from '@typesafe-ai/sdk';

import {
  type Classification,
  classificationFailed,
  HELP_QUESTIONS,
  interpretAnswers,
  NOT_CONFIGURED,
  type RequestForJev,
  requestState,
} from './questions';

type HelpQuestions = typeof HELP_QUESTIONS;

/** The slice of TypeSafeClient this app uses, so tests can pass a fake. */
export type JevClient = {
  systemOne(request: SystemOneRequest<HelpQuestions>): PromiseLike<SystemOneResult<HelpQuestions>>;
};

let client: JevClient | null | undefined;

/** The Jev client, or null when TYPESAFE_API_KEY isn't set. Created on first use. */
export function getJevClient(): JevClient | null {
  if (client === undefined) {
    client = process.env.TYPESAFE_API_KEY ? new TypeSafeClient({ timeout: 20_000 }) : null;
  }
  return client;
}

/** Tests: replace the client (null = not configured, undefined = read the environment again). */
export function setJevClient(next: JevClient | null | undefined) {
  client = next;
}

export function jevConfigured() {
  return getJevClient() !== null;
}

/**
 * Sorts a request with one Jev call. Never throws: a missing key or a failed call gives an
 * `unclassified` result with a note for the user, never a guessed category.
 */
export async function classifyRequest(input: RequestForJev): Promise<Classification> {
  const jev = getJevClient();
  if (!jev) return NOT_CONFIGURED;
  const request = { state: requestState(input), questions: HELP_QUESTIONS };
  try {
    const { answers, model } = await jev.systemOne(request);
    return interpretAnswers(answers, model);
  } catch (error) {
    console.error('[jev] classification failed', error, JSON.stringify(request));
    return classificationFailed();
  }
}
