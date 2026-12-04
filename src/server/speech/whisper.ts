// Local, multilingual speech-to-text with Whisper running on ONNX Runtime through
// @huggingface/transformers. One pass detects the language and one transcribes it. Non-English speech
// is then translated to English, by Whisper itself or, when TRANSLATION_MODEL is set, by NLLB (see
// translate.ts). Weights download on first use (or with `bun run setup:model`) into MODELS_DIR and
// are never committed.
import { createRequire } from 'node:module';
import path from 'node:path';

import type * as Transformers from '@huggingface/transformers';

import { translateTranscript } from './translate';

import { MAX_RECORDING_SECONDS } from '@/shared/requests';
import { WHISPER_SAMPLE_RATE } from '@/shared/wav';

export const WHISPER_MODEL = process.env.WHISPER_MODEL ?? 'onnx-community/whisper-small';
export const WHISPER_DTYPE = process.env.WHISPER_DTYPE ?? 'q8';

export function modelsDir() {
  return process.env.MODELS_DIR ?? path.join(process.cwd(), 'models');
}

export type Transcription = {
  /** What was said, translated to English. */
  text: string;
  /** What was said in the detected language; null when that language is English. */
  transcript: string | null;
  /** Whisper language code, such as `hi`. */
  language: string;
  durationSeconds: number;
};

export class SpeechInputError extends Error {}

type Loaded = {
  processor: Transformers.Processor;
  tokenizer: Transformers.PreTrainedTokenizer;
  model: Transformers.WhisperForConditionalGeneration;
  Tensor: typeof Transformers.Tensor;
  transformers: typeof Transformers;
};

const globalForWhisper = globalThis as typeof globalThis & { __carebridgeWhisper?: Promise<Loaded> };

// Loaded with Node's own require at runtime, so Metro doesn't try to bundle ONNX Runtime's
// native addon into the server bundle.
function loadTransformers(): typeof Transformers {
  const nodeRequire = createRequire(path.join(process.cwd(), 'package.json'));
  return nodeRequire('@huggingface/transformers') as typeof Transformers;
}

/** Loads (downloading if needed) the Whisper processor, tokenizer and model once per process. */
export function loadWhisper(): Promise<Loaded> {
  globalForWhisper.__carebridgeWhisper ??= (async () => {
    const t = loadTransformers();
    t.env.cacheDir = modelsDir();
    t.env.allowRemoteModels = process.env.WHISPER_OFFLINE !== '1';
    const [processor, tokenizer, model] = await Promise.all([
      t.AutoProcessor.from_pretrained(WHISPER_MODEL),
      t.AutoTokenizer.from_pretrained(WHISPER_MODEL),
      t.WhisperForConditionalGeneration.from_pretrained(WHISPER_MODEL, {
        dtype: WHISPER_DTYPE as Transformers.DataType,
      }) as Promise<Transformers.WhisperForConditionalGeneration>,
    ]);
    return { processor, tokenizer, model, Tensor: t.Tensor, transformers: t };
  })().catch((error: unknown) => {
    globalForWhisper.__carebridgeWhisper = undefined;
    throw error;
  });
  return globalForWhisper.__carebridgeWhisper;
}

// ONNX sessions are not re-entrant-friendly and each run uses all cores; run one job at a time.
let queue: Promise<unknown> = Promise.resolve();
function serially<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job, job);
  queue = next.catch(() => undefined);
  return next;
}

type GenerationConfig = {
  decoder_start_token_id: number;
  lang_to_id: Record<string, number>;
};

/** Whisper's language-detection step: the most likely language token after <|startoftranscript|>. */
async function detectLanguage(whisper: Loaded, inputFeatures: Transformers.Tensor): Promise<string> {
  const config = whisper.model.generation_config as unknown as GenerationConfig;
  const start = BigInt(config.decoder_start_token_id);
  const decoderInputIds = new whisper.Tensor('int64', BigInt64Array.from([start]), [1, 1]);
  const { logits } = (await whisper.model({ input_features: inputFeatures, decoder_input_ids: decoderInputIds })) as {
    logits: Transformers.Tensor;
  };
  const vocab = logits.dims.at(-1)!;
  const data = logits.data as Float32Array;
  const last = data.subarray(data.length - vocab);
  let best = { token: '<|en|>', logit: -Infinity };
  for (const [token, id] of Object.entries(config.lang_to_id)) {
    if (last[id]! > best.logit) best = { token, logit: last[id]! };
  }
  return best.token.slice(2, -2);
}

async function generate(
  whisper: Loaded,
  inputFeatures: Transformers.Tensor,
  language: string,
  task: 'transcribe' | 'translate',
  durationSeconds: number,
) {
  // Caps runaway repetition, which Whisper can fall into on languages it knows less well.
  const maxNewTokens = Math.min(440, Math.ceil(48 + durationSeconds * 16));
  const ids = (await whisper.model.generate({
    inputs: inputFeatures,
    language,
    task,
    max_new_tokens: maxNewTokens,
  } as Parameters<Transformers.WhisperForConditionalGeneration['generate']>[0])) as Transformers.Tensor;
  return whisper.tokenizer.batch_decode(ids, { skip_special_tokens: true })[0]?.trim() ?? '';
}

/** Root-mean-square level of the loudest 100 ms window, in [0, 1]. */
export function loudness(samples: Float32Array): number {
  const window = WHISPER_SAMPLE_RATE / 10;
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

/** Detects the language of 16 kHz mono audio and transcribes and translates it to English. */
export function transcribe(samples: Float32Array): Promise<Transcription> {
  const durationSeconds = samples.length / WHISPER_SAMPLE_RATE;
  if (durationSeconds < 0.3) return Promise.reject(new SpeechInputError('The recording is too short.'));
  if (durationSeconds > MAX_RECORDING_SECONDS + 1) {
    return Promise.reject(
      new SpeechInputError(`Please keep your message under ${MAX_RECORDING_SECONDS} seconds.`),
    );
  }
  // Whisper invents sentences for silence ("Thank you.", "I'll put it in the freezer."), so
  // near-silent recordings are rejected before they reach the model.
  if (loudness(samples) < SILENCE_RMS) {
    return Promise.reject(
      new SpeechInputError("We couldn't hear anything. Please hold the phone closer and speak a little louder."),
    );
  }
  return serially(async () => {
    const whisper = await loadWhisper();
    const { input_features: inputFeatures } = (await whisper.processor(samples)) as {
      input_features: Transformers.Tensor;
    };
    const language = await detectLanguage(whisper, inputFeatures);
    if (language === 'en') {
      const text = await generate(whisper, inputFeatures, language, 'transcribe', durationSeconds);
      return { text, transcript: null, language, durationSeconds };
    }
    const transcript = await generate(whisper, inputFeatures, language, 'transcribe', durationSeconds);
    const text =
      (await translateTranscript(whisper.transformers, transcript, language)) ??
      (await generate(whisper, inputFeatures, language, 'translate', durationSeconds));
    return { text, transcript, language, durationSeconds };
  });
}

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });

export function languageName(code: string | null): string | null {
  if (!code) return null;
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}
