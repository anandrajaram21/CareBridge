// Optional second translation stage. Whisper-small transcribes Tamil well but its own translation of
// Tamil (and other lower-resource languages) is often unrelated to what was said. With
// TRANSLATION_MODEL set to an NLLB checkpoint, non-English transcripts are translated by NLLB
// instead. Off by default because the model is large (~880 MB for nllb-200-distilled-600M).
import type * as Transformers from '@huggingface/transformers';

/**
 * Whisper language code → NLLB (FLORES-200) code. Hindi and Urdu are left out on purpose: Whisper
 * translates them well from the audio, while NLLB has to work from a transcript with errors in it.
 */
export const NLLB_CODES: Readonly<Record<string, string>> = {
  ta: 'tam_Taml',
  kn: 'kan_Knda',
  te: 'tel_Telu',
  ml: 'mal_Mlym',
  mr: 'mar_Deva',
  bn: 'ben_Beng',
  gu: 'guj_Gujr',
  pa: 'pan_Guru',
  ne: 'npi_Deva',
  si: 'sin_Sinh',
  as: 'asm_Beng',
};

export function translationModel(): string | null {
  return process.env.TRANSLATION_MODEL || null;
}

type Translator = (text: string, options: { src_lang: string; tgt_lang: string }) => Promise<unknown>;

const globalForTranslator = globalThis as typeof globalThis & { __carebridgeTranslator?: Promise<Translator> };

function loadTranslator(t: typeof Transformers, model: string): Promise<Translator> {
  globalForTranslator.__carebridgeTranslator ??= (
    t.pipeline('translation', model, { dtype: 'q8' }) as unknown as Promise<Translator>
  ).catch((error: unknown) => {
    globalForTranslator.__carebridgeTranslator = undefined;
    throw error;
  });
  return globalForTranslator.__carebridgeTranslator;
}

/**
 * Translates a transcript to English with the configured NLLB model, or returns null when no model
 * is configured or the language isn't mapped (the caller then keeps Whisper's own translation).
 */
export async function translateTranscript(
  t: typeof Transformers,
  transcript: string,
  language: string,
): Promise<string | null> {
  const model = translationModel();
  const source = NLLB_CODES[language];
  if (!model || !source || !transcript.trim()) return null;
  const translate = await loadTranslator(t, model);
  const output = (await translate(transcript, { src_lang: source, tgt_lang: 'eng_Latn' })) as {
    translation_text: string;
  }[];
  return output[0]?.translation_text.trim() || null;
}
