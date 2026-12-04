// The on-device speech pipeline, kept free of React Native imports so it can be unit-tested with a
// fake Whisper. Flow: check the recording is long enough and not silent (without touching the model)
// → transcribe in the spoken language (Whisper detects it) → if it isn't English, a second pass with
// Whisper's `translate` task → the payload for POST /api/requests.
import { decodeWav } from './wav';

import { MAX_RECORDING_SECONDS } from '@/shared/requests';

/** The slice of a whisper.rn context the pipeline needs. */
export type SpeechEngine = {
  transcribe(
    audioPath: string,
    options: { language: string; translate: boolean },
  ): Promise<{ text: string; language: string }>;
};

/** A recording: its file (for Whisper) and its bytes (for the silence check). */
export type Recording = { path: string; wav: Uint8Array };

export type SpokenRequest = {
  /** In English, for helpers and for classification. */
  text: string;
  /** In the speaker's own language; null when they spoke English. */
  transcript: string | null;
  /** Whisper's language code, such as `hi`. */
  language: string;
  source: 'voice';
};

export type SpeechStage = 'transcribing' | 'translating';

/** Problems the person can fix by recording again. `message` is shown to them as-is. */
export class SpeechInputError extends Error {}

export const MESSAGES = {
  tooShort: 'That was very short. Please hold the button, say what you need, then tap to finish.',
  tooLong: `Please keep your message under ${MAX_RECORDING_SECONDS} seconds.`,
  silent: "We couldn't hear anything. Please hold the phone closer and speak a little louder.",
  noWords: "We couldn't make out any words. Please try again a little closer to the phone.",
  unreadable: 'The recording could not be read. Please try again.',
} as const;

/** Root-mean-square level of the loudest 100 ms window, in [0, 1]. */
export function loudness(samples: Float32Array, sampleRate: number): number {
  const window = Math.max(1, Math.round(sampleRate / 10));
  let loudest = 0;
  for (let start = 0; start < samples.length; start += window) {
    const end = Math.min(samples.length, start + window);
    let sum = 0;
    for (let i = start; i < end; i++) sum += samples[i]! * samples[i]!;
    loudest = Math.max(loudest, Math.sqrt(sum / Math.max(1, end - start)));
  }
  return loudest;
}

/** Below this, a recording is treated as silence. Quiet speech peaks well above 0.01. */
export const SILENCE_RMS = 0.005;

/**
 * Throws a SpeechInputError for recordings Whisper shouldn't see: too short, too long, or near
 * silent (Whisper invents sentences such as "Thank you." for silence).
 */
export function checkRecording(wav: Uint8Array): { durationSeconds: number } {
  let audio;
  try {
    audio = decodeWav(wav);
  } catch {
    throw new SpeechInputError(MESSAGES.unreadable);
  }
  const durationSeconds = audio.samples.length / audio.sampleRate;
  if (durationSeconds < 0.5) throw new SpeechInputError(MESSAGES.tooShort);
  if (durationSeconds > MAX_RECORDING_SECONDS + 1) throw new SpeechInputError(MESSAGES.tooLong);
  if (loudness(audio.samples, audio.sampleRate) < SILENCE_RMS) throw new SpeechInputError(MESSAGES.silent);
  return { durationSeconds };
}

// whisper.cpp marks non-speech with tags like [BLANK_AUDIO], [Music], (coughs) or ♪.
const NON_SPEECH = /\[[^\]]*\]|\([^)]*\)|[♪♫]/g;

/** Whisper output without non-speech tags and extra spaces. */
export function cleanText(text: string): string {
  return text.replace(NON_SPEECH, ' ').replace(/\s+/g, ' ').trim();
}

/** True when cleaned text has at least one letter or digit in any script. */
function hasWords(text: string) {
  return /[\p{L}\p{N}]/u.test(text);
}

/** Turns the two Whisper passes into the request payload. Pure; throws when nothing was said. */
export function shapeResult(pass: { transcript: string; language: string; translation?: string }): SpokenRequest {
  const transcript = cleanText(pass.transcript);
  const language = (pass.language || 'en').toLowerCase();
  if (!hasWords(transcript)) throw new SpeechInputError(MESSAGES.noWords);
  if (language === 'en') return { text: transcript, transcript: null, language, source: 'voice' };
  const translation = cleanText(pass.translation ?? '');
  if (!hasWords(translation)) throw new SpeechInputError(MESSAGES.noWords);
  return { text: translation, transcript, language, source: 'voice' };
}

/**
 * Runs the whole pipeline. The silence check happens before the model is touched, and `getEngine`
 * is only called for recordings worth transcribing (it may load the model).
 */
export async function understandSpeech(
  recording: Recording,
  getEngine: () => Promise<SpeechEngine>,
  onStage?: (stage: SpeechStage) => void,
): Promise<SpokenRequest> {
  checkRecording(recording.wav);
  const engine = await getEngine();
  onStage?.('transcribing');
  const heard = await engine.transcribe(recording.path, { language: 'auto', translate: false });
  const language = (heard.language || 'en').toLowerCase();
  if (language === 'en' || !hasWords(cleanText(heard.text))) {
    return shapeResult({ transcript: heard.text, language });
  }
  onStage?.('translating');
  const translated = await engine.transcribe(recording.path, { language, translate: true });
  return shapeResult({ transcript: heard.text, language, translation: translated.text });
}
