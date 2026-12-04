import type { SpeechEngine } from './pipeline';

/** whisper.rn is native-only; the web version of CareBridge offers typing instead. */
export const ON_DEVICE_SPEECH = false;

export function loadEngine(_modelPath: string): Promise<SpeechEngine> {
  return Promise.reject(new Error('Speaking a request needs the CareBridge phone app.'));
}

export async function releaseEngine() {}
