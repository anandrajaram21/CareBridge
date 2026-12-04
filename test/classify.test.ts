import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeJev, jevResult } from './helpers';

import { classifyRequest, setJevClient } from '@/server/classify/jev';
import { HELP_QUESTIONS, interpretAnswers, NOT_CONFIGURED, requestState } from '@/server/classify/questions';
import { HELP_CATEGORIES } from '@/shared/requests';

afterEach(() => setJevClient(undefined));

describe('interpretAnswers', () => {
  it.each(HELP_CATEGORIES)('maps a clear %s request to its category', (category) => {
    const result = interpretAnswers(jevResult({ category }).answers, 'jev-test');
    expect(result).toMatchObject({ category, note: null, classifiedBy: 'jev-test' });
  });

  it('uses the top choice when Jev is unsure the request fits a category', () => {
    expect(interpretAnswers(jevResult({ category: 'medicine', fits: 0.5 }).answers, 'm').category).toBe('medicine');
  });

  it('files requests that fit no category under other', () => {
    expect(interpretAnswers(jevResult({ category: 'household', fits: 0.1 }).answers, 'm')).toMatchObject({
      category: 'other',
      note: null,
    });
  });

  it('marks messages that ask for nothing as other, with a note and no urgency', () => {
    const result = interpretAnswers(jevResult({ asksForHelp: 0.05, urgency: [0, 0, 1] }).answers, 'm');
    expect(result.category).toBe('other');
    expect(result.urgency).toBeNull();
    expect(result.note).toMatch(/didn't sound like a request/);
  });

  it.each([
    [[0.8, 0.15, 0.05], 'later'],
    [[0.1, 0.7, 0.2], 'today'],
    [[0.05, 0.15, 0.8], 'now'],
  ] as const)('reads urgency probabilities %j as %s', (urgency, expected) => {
    expect(interpretAnswers(jevResult({ urgency: [...urgency] }).answers, 'm').urgency).toBe(expected);
  });

  it('keeps the emergency probability', () => {
    expect(interpretAnswers(jevResult({ emergency: 0.93 }).answers, 'm').emergency).toBe(0.93);
  });
});

describe('requestState', () => {
  it('includes the original words only for translated speech', () => {
    expect(requestState({ text: 'I need rice' })).not.toHaveProperty('original_words');
    expect(requestState({ text: 'I need rice', transcript: 'मुझे चावल चाहिए', languageName: 'Hindi' })).toMatchObject({
      request: 'I need rice',
      original_words: { language: 'Hindi', text: 'मुझे चावल चाहिए' },
    });
  });
});

describe('classifyRequest', () => {
  it('returns unclassified with a visible note when TYPESAFE_API_KEY is missing', async () => {
    setJevClient(null);
    expect(await classifyRequest({ text: 'Please bring milk' })).toEqual(NOT_CONFIGURED);
    expect(NOT_CONFIGURED.note).toMatch(/TYPESAFE_API_KEY/);
  });

  it('sends one systemOne call with all questions and maps the answers', async () => {
    const jev = fakeJev(jevResult({ category: 'transportation', urgency: [0.1, 0.8, 0.1] }));
    setJevClient(jev.client);
    const result = await classifyRequest({ text: 'I need a ride to the clinic this afternoon' });
    expect(result).toMatchObject({ category: 'transportation', urgency: 'today', classifiedBy: 'jev-test' });
    expect(jev.calls).toHaveLength(1);
    expect(jev.calls[0]?.questions).toBe(HELP_QUESTIONS);
    expect(jev.calls[0]?.state).toMatchObject({ request: 'I need a ride to the clinic this afternoon' });
  });

  it('degrades to unclassified when Jev fails, without throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setJevClient(fakeJev(() => Promise.reject(new Error('503'))).client);
    const result = await classifyRequest({ text: 'Please bring milk' });
    expect(result.category).toBe('unclassified');
    expect(result.note).toMatch(/couldn't sort/);
  });
});
