import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { SystemOneResult } from '@typesafe-ai/sdk';

import type { JevClient } from '@/server/classify/jev';
import type { HELP_QUESTIONS } from '@/server/classify/questions';
import { closeDb } from '@/server/db/client';

type Result = SystemOneResult<typeof HELP_QUESTIONS>;

/** Points the app at a fresh SQLite file for one test file. Returns a cleanup function. */
export function useTempDatabase() {
  const dir = mkdtempSync(path.join(tmpdir(), 'carebridge-test-'));
  process.env.DATABASE_PATH = path.join(dir, 'test.db');
  closeDb();
  return () => {
    closeDb();
    rmSync(dir, { recursive: true, force: true });
  };
}

type FakeAnswers = {
  asksForHelp?: number;
  category?: 'food' | 'medicine' | 'transportation' | 'household' | 'hygiene';
  fits?: number;
  urgency?: [number, number, number];
  emergency?: number;
};

/** A Jev result with the given judgments; anything unspecified is a clear, calm food request. */
export function jevResult({
  asksForHelp = 0.95,
  category = 'food',
  fits = 0.9,
  urgency = [0.7, 0.2, 0.1],
  emergency = 0.02,
}: FakeAnswers = {}): Result {
  const choiceProbs = { food: 0, medicine: 0, transportation: 0, household: 0, hygiene: 0, [category]: 0.9 };
  const answers = {
    asks_for_help: { type: 'noul', noul: asksForHelp },
    category: { type: 'choice', choice: category, confidence: 0.9, probabilities: choiceProbs },
    fits_category: { type: 'noul', noul: fits },
    urgency: {
      type: 'score',
      score: urgency[1] + 2 * urgency[2],
      confidence: 0.8,
      legend: { 0: '', 1: '', 2: '' },
      probabilities: { 0: urgency[0], 1: urgency[1], 2: urgency[2] },
    },
    emergency: { type: 'noul', noul: emergency },
  };
  return {
    model: 'jev-test',
    answers,
    usage: {},
  } as unknown as Result;
}

/** A fake Jev client that records each request and answers with `result`. */
export function fakeJev(result: Result | (() => Promise<Result>)) {
  const calls: Parameters<JevClient['systemOne']>[0][] = [];
  const client: JevClient = {
    systemOne: async (request) => {
      calls.push(request);
      return typeof result === 'function' ? result() : result;
    },
  };
  return { client, calls };
}
