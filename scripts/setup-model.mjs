// Downloads the Whisper weights the server uses into ./models (or MODELS_DIR), so the first voice
// request doesn't wait for a ~240 MB download. Also downloads TRANSLATION_MODEL when set. Defaults match src/server/speech/whisper.ts.
import path from 'node:path';

import { AutoProcessor, AutoTokenizer, env, pipeline, WhisperForConditionalGeneration } from '@huggingface/transformers';

const model = process.env.WHISPER_MODEL ?? 'onnx-community/whisper-small';
const dtype = process.env.WHISPER_DTYPE ?? 'q8';
env.cacheDir = process.env.MODELS_DIR ?? path.join(process.cwd(), 'models');

console.log(`Downloading ${model} (${dtype}) into ${env.cacheDir} ...`);
await AutoProcessor.from_pretrained(model);
await AutoTokenizer.from_pretrained(model);
const loaded = await WhisperForConditionalGeneration.from_pretrained(model, { dtype });
await loaded.dispose();

// Optional NLLB translation model (see src/server/speech/translate.ts).
const translation = process.env.TRANSLATION_MODEL;
if (translation) {
  console.log(`Downloading ${translation} (q8) ...`);
  const translator = await pipeline('translation', translation, { dtype: 'q8' });
  await translator.dispose();
}
console.log('Done.');
