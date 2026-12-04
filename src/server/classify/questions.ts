// What Jev is asked about each help request, and how code reads the answers. All question wording
// and thresholds live here. Pure (no SDK client, no I/O), so it's unit-tested directly.
import { choice, noul, type Questions, score, type SystemOneResult } from '@typesafe-ai/sdk';

import type { Category, HelpCategory, Urgency } from '@/shared/requests';

export const HELP_QUESTIONS = {
  asks_for_help: noul('Is the person in `request` asking for help with something?', {
    true: 'The person asks for something to be brought, done, arranged or checked for them.',
    false:
      'The message is a greeting, a thank-you, a test, silence transcribed as a few stray words, or general chat with nothing asked for.',
  }),
  // Asked speculatively; only read when asks_for_help is not a clear no.
  category: choice('What kind of help does the person in `request` need?', {
    food: 'Groceries, cooked meals, drinking water, or food shopping',
    medicine: 'Picking up or refilling medicines, or help taking them',
    transportation: 'A ride or someone to go with them to a hospital, clinic, bank, temple or other place',
    household: 'Chores and repairs at home, such as cleaning, laundry, a broken fan or tap, or paying a bill',
    hygiene: 'Personal care, such as bathing, dressing, using the toilet, or cutting nails or hair',
  }),
  // Companion to the Choice: a Choice always picks an option, even when none fits.
  fits_category: noul(
    'Is the help asked for in `request` about food, medicine, transport, household chores, or personal care?',
    {
      true: 'The request is clearly one of these kinds of help.',
      false: 'The request is about something else, such as wanting company, a phone call, or help with a form.',
    },
  ),
  urgency: score('How soon does the person in `request` need the help?', [
    'The person mentions no time, or says it can wait a few days.',
    'The person wants the help today or by tonight.',
    'The person needs help right now, for example they are hungry with no food, out of a daily medicine, or unwell.',
  ]),
  emergency: noul('Does `request` describe a medical emergency or immediate danger to the person?', {
    true: 'A fall, chest pain, trouble breathing, heavy bleeding, fainting, a fire, or someone threatening them.',
    false: 'An ordinary errand or chore, even if the person wants it done soon.',
  }),
} as const satisfies Questions;

export type HelpAnswers = SystemOneResult<typeof HELP_QUESTIONS>['answers'];

// Starting points from the TypeSafe docs. Between them a Noul is "not settled".
export const YES = 0.7;
export const NO = 0.3;

const URGENCY_BY_LEVEL: readonly Urgency[] = ['later', 'today', 'now'];

export type RequestForJev = {
  /** The request in English (Whisper's translation, or typed text). */
  text: string;
  /** The person's own words in their language, when they did not speak English. */
  transcript?: string | null;
  languageName?: string | null;
};

/** What Jev sees: what a volunteer reading the request would look at. */
export function requestState(input: RequestForJev) {
  return {
    context: 'An older person living at home sent this request for help through the CareBridge app.',
    request: input.text,
    // Left out for English and typed requests, so an empty field isn't read as a signal.
    ...(input.transcript &&
      input.languageName && {
        original_words: { language: input.languageName, text: input.transcript },
      }),
  };
}

export type Classification = {
  category: Category;
  urgency: Urgency | null;
  emergency: number | null;
  note: string | null;
  classifiedBy: string | null;
};

/** The truth table: Jev's judgments in, the stored classification out. */
export function interpretAnswers(answers: HelpAnswers, model: string): Classification {
  const asksForHelp = answers.asks_for_help.noul;
  const fits = answers.fits_category.noul;
  const emergency = answers.emergency.noul;

  const urgencyProbs = answers.urgency.probabilities as Readonly<Record<string, number>>;
  const level = Object.entries(urgencyProbs).reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
  const urgency = URGENCY_BY_LEVEL[Number(level)] ?? null;

  let category: Category;
  let note: string | null = null;
  if (asksForHelp <= NO) {
    category = 'other';
    note = "This didn't sound like a request for help. If you need something, please try again.";
  } else if (fits <= NO) {
    category = 'other';
  } else {
    // A clear yes, or unsure: the top option is the best guess either way.
    category = answers.category.choice as HelpCategory;
  }

  return { category, urgency: asksForHelp <= NO ? null : urgency, emergency, note, classifiedBy: model };
}

export const NOT_CONFIGURED: Classification = {
  category: 'unclassified',
  urgency: null,
  emergency: null,
  note: 'Automatic sorting is turned off on this server (TYPESAFE_API_KEY is not set). Your request was still sent.',
  classifiedBy: null,
};

export function classificationFailed(): Classification {
  return {
    category: 'unclassified',
    urgency: null,
    emergency: null,
    note: "We couldn't sort this request automatically right now. It was still sent.",
    classifiedBy: null,
  };
}
