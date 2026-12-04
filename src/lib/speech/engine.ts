import { initWhisper, type WhisperContext } from 'whisper.rn/index';

import type { SpeechEngine } from './pipeline';

export const ON_DEVICE_SPEECH = true;

let context: Promise<WhisperContext> | null = null;

/**
 * Loads the model once per app session. Metal (GPU) is used where available; whisper.cpp falls
 * back to the CPU (for example in some simulators). Core ML is not used: it needs a separate
 * encoder download.
 */
export function loadEngine(modelPath: string): Promise<SpeechEngine> {
  const loading = (context ??= initWhisper({ filePath: modelPath, useGpu: true, useCoreMLIos: false }).catch(
    (error: unknown) => {
      context = null;
      throw error;
    },
  ));
  return loading.then((whisper) => ({
    async transcribe(audioPath, { language, translate }) {
      const started = Date.now();
      const { promise } = whisper.transcribe(audioPath, {
        language,
        translate,
        // Greedy decoding with whisper.cpp's temperature fallback keeps it quick on a phone.
        maxThreads: 4,
      });
      const result = await promise;
      if (__DEV__) {
        const where = whisper.gpu ? 'GPU' : `CPU (${whisper.reasonNoGPU})`;
        console.log(`[speech] ${translate ? 'translate' : 'transcribe'} pass: ${Date.now() - started} ms on ${where}`);
      }
      return { text: result.result, language: result.language };
    },
  }));
}

export async function releaseEngine() {
  const current = context;
  context = null;
  if (current) await (await current).release().catch(() => undefined);
}
