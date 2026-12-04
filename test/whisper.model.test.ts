// Runs the real Whisper model. Opt-in, because the first run downloads ~240 MB of weights and
// inference uses every CPU core: bun run test:model. With TRANSLATION_MODEL set, the Tamil test also
// checks the NLLB translation.
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { decodeAudio } from '@/server/speech/decode';
import { transcribe } from '@/server/speech/whisper';

const audio = (file: string) => decodeAudio(new Uint8Array(readFileSync(file)));

describe.runIf(process.env.RUN_MODEL_TESTS === '1')('whisper (real model)', () => {
  it('transcribes English speech', { timeout: 600_000 }, async () => {
    const result = await transcribe(await audio(path.join(__dirname, 'fixtures', 'en.wav')));
    console.log('[en]', result);
    expect(result.language).toBe('en');
    expect(result.transcript).toBeNull();
    expect(result.text.toLowerCase()).toMatch(/medicine|tablet|pharmacy/);
  });

  it('translates Hindi speech to English', { timeout: 600_000 }, async () => {
    const result = await transcribe(await audio(path.join(__dirname, '..', 'assets', 'samples', 'request-hi.wav')));
    console.log('[hi]', result);
    expect(result.language).toBe('hi');
    expect(result.transcript).toBeTruthy();
    expect(result.text).toMatch(/[a-z]{3}/i);
  });

  it('transcribes Tamil speech in Tamil script', { timeout: 900_000 }, async () => {
    const result = await transcribe(await audio(path.join(__dirname, 'fixtures', 'ta.wav')));
    console.log('[ta]', result);
    expect(result.language).toBe('ta');
    expect(result.transcript).toMatch(/[\u0B80-\u0BFF]{4}/);
    // Whisper-small's own Tamil translation is unreliable; NLLB's is checked when configured.
    if (process.env.TRANSLATION_MODEL) expect(result.text.toLowerCase()).toMatch(/rice|vegetable/);
  });
});
