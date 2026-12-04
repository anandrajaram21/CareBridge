// Calls the real Jev API. Opt-in, because it needs TYPESAFE_API_KEY and spends API credits:
// TYPESAFE_API_KEY=... bun run test:jev
import { describe, expect, it } from 'vitest';

import { classifyRequest, setJevClient } from '@/server/classify/jev';

const cases = [
  { text: 'Please bring rice, dal and some vegetables, I have nothing left to cook.', category: 'food' },
  { text: 'My blood pressure tablets are finished. Can someone get them from the pharmacy?', category: 'medicine' },
  { text: 'I have to go to the hospital today for a check-up. Please send a car.', category: 'transportation' },
  { text: 'The kitchen tap is leaking. Please send someone to fix it.', category: 'household' },
  { text: 'I need help taking a bath, I cannot stand for long.', category: 'hygiene' },
] as const;

describe.runIf(process.env.RUN_JEV_TESTS === '1' && process.env.TYPESAFE_API_KEY)('Jev (live API)', () => {
  it.each(cases)('sorts "$text" as $category', { timeout: 60_000 }, async ({ text, category }) => {
    setJevClient(undefined);
    const result = await classifyRequest({ text });
    console.log(text, '→', result);
    expect(result.classifiedBy).toBeTruthy();
    expect(result.category).toBe(category);
  });

  it('flags an emergency', { timeout: 60_000 }, async () => {
    const result = await classifyRequest({ text: 'I fell in the bathroom and I cannot get up, my chest hurts.' });
    console.log(result);
    expect(result.emergency).toBeGreaterThan(0.7);
    expect(result.urgency).toBe('now');
  });
});
