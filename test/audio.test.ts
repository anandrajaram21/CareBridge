import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { AudioFormatError, decodeAudio } from '@/server/speech/decode';
import { decodeWav, encodeWav, isWav, resample, WHISPER_SAMPLE_RATE } from '@/shared/wav';

const fixture = (name: string) => new Uint8Array(readFileSync(path.join(__dirname, 'fixtures', name)));
const rms = (s: Float32Array) => Math.sqrt(s.reduce((sum, x) => sum + x * x, 0) / s.length);

describe('wav', () => {
  it('decodes the 16 kHz speech fixture', () => {
    const { samples, sampleRate } = decodeWav(fixture('en.wav'));
    expect(sampleRate).toBe(16_000);
    expect(samples.length / sampleRate).toBeGreaterThan(2);
    expect(rms(samples)).toBeGreaterThan(0.01);
  });

  it('round-trips through encodeWav', () => {
    const tone = Float32Array.from({ length: 1600 }, (_, i) => Math.sin(i / 5) * 0.5);
    const { samples, sampleRate } = decodeWav(encodeWav(tone, 16_000));
    expect(sampleRate).toBe(16_000);
    expect(samples.length).toBe(1600);
    expect(samples[10]).toBeCloseTo(tone[10]!, 3);
  });

  it('mixes stereo down and resamples 48 kHz to 16 kHz', () => {
    const frames = 4800;
    const bytes = encodeWav(new Float32Array(frames * 2).fill(0.25), 48_000);
    // Patch the header into a 2-channel file at 48 kHz with the same data.
    const view = new DataView(bytes.buffer);
    view.setUint16(22, 2, true);
    view.setUint32(28, 48_000 * 4, true);
    view.setUint16(32, 4, true);
    const decoded = decodeWav(bytes);
    expect(decoded.samples.length).toBe(frames);
    const out = resample(decoded.samples, decoded.sampleRate, WHISPER_SAMPLE_RATE);
    expect(out.length).toBe(1600);
    expect(out[100]).toBeCloseTo(0.25, 3);
  });

  it('rejects non-WAV bytes', () => {
    expect(isWav(new TextEncoder().encode('hello world!'))).toBe(false);
    expect(() => decodeWav(new Uint8Array(20))).toThrow(AudioFormatError);
  });
});

describe('decodeAudio', () => {
  it('passes WAV through to 16 kHz samples', async () => {
    const samples = await decodeAudio(fixture('en.wav'));
    expect(samples.length).toBeGreaterThan(32_000);
  });

  // m4a needs ffmpeg, or afconvert on macOS.
  it.runIf(process.platform === 'darwin' || process.env.FFMPEG_PATH)('converts m4a to 16 kHz mono', async () => {
    const samples = await decodeAudio(fixture('en.m4a'));
    expect(samples.length / WHISPER_SAMPLE_RATE).toBeGreaterThan(2);
    expect(rms(samples)).toBeGreaterThan(0.01);
  });

  it('rejects empty and unreadable uploads', async () => {
    await expect(decodeAudio(new Uint8Array())).rejects.toThrow(AudioFormatError);
    await expect(decodeAudio(new TextEncoder().encode('not audio at all'))).rejects.toThrow(AudioFormatError);
  });
});

describe('silence guard', () => {
  it('rejects a silent recording before loading the model', async () => {
    const { transcribe, loudness, SILENCE_RMS } = await import('@/server/speech/whisper');
    const silence = new Float32Array(WHISPER_SAMPLE_RATE * 2).map(() => (Math.random() - 0.5) * 0.001);
    expect(loudness(silence)).toBeLessThan(SILENCE_RMS);
    await expect(transcribe(silence)).rejects.toThrow(/couldn't hear anything/);
    expect(loudness(decodeWav(fixture('en.wav')).samples)).toBeGreaterThan(SILENCE_RMS * 4);
  });
});

describe('translateTranscript', () => {
  it('is skipped without TRANSLATION_MODEL or for unmapped languages', async () => {
    const { translateTranscript } = await import('@/server/speech/translate');
    const fakeTransformers = {} as Parameters<typeof translateTranscript>[0];
    delete process.env.TRANSLATION_MODEL;
    expect(await translateTranscript(fakeTransformers, 'வணக்கம்', 'ta')).toBeNull();
    process.env.TRANSLATION_MODEL = 'Xenova/nllb-200-distilled-600M';
    expect(await translateTranscript(fakeTransformers, 'Bonjour', 'fr')).toBeNull();
    expect(await translateTranscript(fakeTransformers, 'नमस्ते', 'hi')).toBeNull();
    delete process.env.TRANSLATION_MODEL;
  });
});
