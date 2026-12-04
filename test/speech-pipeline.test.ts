// The on-device pipeline with a fake whisper.rn context: silence guard, the two Whisper passes and
// how their output becomes the request payload.
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
  checkRecording,
  cleanText,
  loudness,
  MESSAGES,
  shapeResult,
  SILENCE_RMS,
  type SpeechEngine,
  SpeechInputError,
  understandSpeech,
} from '@/lib/speech/pipeline';
import { decodeWav, encodeWav, isWav, WHISPER_SAMPLE_RATE } from '@/lib/speech/wav';

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, 'fixtures', name)));
const speechWav = fixture('en.wav');
const silentWav = encodeWav(
  new Float32Array(WHISPER_SAMPLE_RATE * 2).map(() => (Math.random() - 0.5) * 0.001),
  WHISPER_SAMPLE_RATE,
);

/** A fake whisper.rn context: answers each pass from `answers` and records the calls. */
function fakeEngine(answers: { transcribe: { text: string; language: string }; translate?: string }) {
  const transcribe = vi.fn<SpeechEngine['transcribe']>(async (_path, options) =>
    options.translate
      ? { text: answers.translate ?? '', language: options.language }
      : answers.transcribe,
  );
  const getEngine = vi.fn(async (): Promise<SpeechEngine> => ({ transcribe }));
  return { transcribe, getEngine };
}

describe('wav', () => {
  it('decodes the 16 kHz speech fixture and round-trips encodeWav', () => {
    const { samples, sampleRate } = decodeWav(speechWav);
    expect(sampleRate).toBe(16_000);
    expect(samples.length / sampleRate).toBeGreaterThan(2);
    const tone = Float32Array.from({ length: 1600 }, (_, i) => Math.sin(i / 5) * 0.5);
    expect(decodeWav(encodeWav(tone, 16_000)).samples[10]).toBeCloseTo(tone[10]!, 3);
  });

  it('mixes stereo down to mono', () => {
    const bytes = encodeWav(new Float32Array(4800 * 2).fill(0.25), 48_000);
    const view = new DataView(bytes.buffer);
    view.setUint16(22, 2, true);
    view.setUint32(28, 48_000 * 4, true);
    view.setUint16(32, 4, true);
    const decoded = decodeWav(bytes);
    expect(decoded.samples.length).toBe(4800);
    expect(decoded.samples[100]).toBeCloseTo(0.25, 3);
  });

  it('rejects non-WAV bytes', () => {
    expect(isWav(new TextEncoder().encode('hello world!'))).toBe(false);
    expect(() => decodeWav(new Uint8Array(20))).toThrow();
  });
});

describe('silence and length guard', () => {
  it('measures speech well above the silence threshold', () => {
    const { samples, sampleRate } = decodeWav(speechWav);
    expect(loudness(samples, sampleRate)).toBeGreaterThan(SILENCE_RMS * 4);
    expect(checkRecording(speechWav).durationSeconds).toBeGreaterThan(2);
  });

  it('rejects silence, very short, very long and unreadable recordings', () => {
    expect(() => checkRecording(silentWav)).toThrow(MESSAGES.silent);
    expect(() => checkRecording(encodeWav(new Float32Array(1600).fill(0.3), 16_000))).toThrow(MESSAGES.tooShort);
    expect(() => checkRecording(encodeWav(new Float32Array(16_000 * 40).fill(0.3), 16_000))).toThrow(MESSAGES.tooLong);
    expect(() => checkRecording(new TextEncoder().encode('not audio'))).toThrow(MESSAGES.unreadable);
  });

  it('never loads or runs the model for a silent recording', async () => {
    const engine = fakeEngine({ transcribe: { text: 'Thank you.', language: 'en' } });
    await expect(understandSpeech({ path: 'silent.wav', wav: silentWav }, engine.getEngine)).rejects.toThrow(
      "We couldn't hear anything",
    );
    expect(engine.getEngine).not.toHaveBeenCalled();
    expect(engine.transcribe).not.toHaveBeenCalled();
  });
});

describe('understandSpeech', () => {
  it('transcribes, then translates non-English speech in a second pass', async () => {
    const engine = fakeEngine({
      transcribe: { text: ' मुझे आज अस्पताल जाना है। ', language: 'hi' },
      translate: ' I need to go to the hospital today. ',
    });
    const stages: string[] = [];
    const result = await understandSpeech({ path: 'file:///rec.wav', wav: speechWav }, engine.getEngine, (s) =>
      stages.push(s),
    );
    expect(result).toEqual({
      text: 'I need to go to the hospital today.',
      transcript: 'मुझे आज अस्पताल जाना है।',
      language: 'hi',
      source: 'voice',
    });
    expect(engine.transcribe.mock.calls.map((call) => call[1])).toEqual([
      { language: 'auto', translate: false },
      { language: 'hi', translate: true },
    ]);
    expect(engine.transcribe.mock.calls[0]?.[0]).toBe('file:///rec.wav');
    expect(stages).toEqual(['transcribing', 'translating']);
  });

  it('uses a single pass for English', async () => {
    const engine = fakeEngine({ transcribe: { text: 'Please bring some bread.', language: 'en' } });
    const result = await understandSpeech({ path: 'a.wav', wav: speechWav }, engine.getEngine);
    expect(result).toEqual({ text: 'Please bring some bread.', transcript: null, language: 'en', source: 'voice' });
    expect(engine.transcribe).toHaveBeenCalledTimes(1);
  });

  it('reports a recording where Whisper found no words, without translating', async () => {
    const engine = fakeEngine({ transcribe: { text: ' [BLANK_AUDIO] ', language: 'ta' } });
    await expect(understandSpeech({ path: 'a.wav', wav: speechWav }, engine.getEngine)).rejects.toThrow(
      SpeechInputError,
    );
    expect(engine.transcribe).toHaveBeenCalledTimes(1);
  });
});

describe('shapeResult and cleanText', () => {
  it('strips whisper.cpp non-speech tags', () => {
    expect(cleanText(' (music) Hello  [BLANK_AUDIO] there ♪ ')).toBe('Hello there');
  });

  it('keeps words in any script and refuses empty translations', () => {
    expect(shapeResult({ transcript: 'ಅಕ್ಕಿ ಬೇಕು', language: 'KN', translation: 'I need rice' })).toMatchObject({
      language: 'kn',
      transcript: 'ಅಕ್ಕಿ ಬೇಕು',
      text: 'I need rice',
    });
    expect(() => shapeResult({ transcript: 'ಅಕ್ಕಿ ಬೇಕು', language: 'kn', translation: '[BLANK_AUDIO]' })).toThrow(
      MESSAGES.noWords,
    );
    expect(() => shapeResult({ transcript: '...', language: 'en' })).toThrow(MESSAGES.noWords);
  });
});
