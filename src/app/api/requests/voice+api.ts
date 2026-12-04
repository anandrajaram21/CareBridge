import { requireUser } from '@/server/auth';
import { HttpError, route } from '@/server/http';
import { createHelpRequest, toHelpRequest } from '@/server/requests';
import { AudioFormatError, decodeAudio } from '@/server/speech/decode';
import { SpeechInputError, transcribe } from '@/server/speech/whisper';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Reads the audio from a multipart `audio` field, or from a raw audio body. */
async function readAudio(request: Request): Promise<Uint8Array> {
  const contentType = request.headers.get('content-type') ?? '';
  let bytes: Uint8Array;
  if (contentType.startsWith('multipart/form-data')) {
    // React Native's global FormData type lacks get(); this runs on the server's standard FormData.
    const form = (await request.formData()) as unknown as { get(name: string): Blob | string | null };
    const audio = form.get('audio');
    if (!audio || typeof audio === 'string') {
      throw new HttpError(400, 'missing_audio', 'Send the recording in a form field named "audio".');
    }
    bytes = new Uint8Array(await audio.arrayBuffer());
  } else {
    bytes = new Uint8Array(await request.arrayBuffer());
  }
  if (bytes.length > MAX_UPLOAD_BYTES) throw new HttpError(413, 'too_large', 'The recording is too large.');
  return bytes;
}

/** A spoken request: decode → Whisper (detect language, translate to English) → Jev → store. */
export const POST = route(async (request) => {
  const user = await requireUser(request);
  const bytes = await readAudio(request);
  try {
    const samples = await decodeAudio(bytes);
    const speech = await transcribe(samples);
    if (speech.text.length < 2) {
      throw new HttpError(422, 'no_speech', "We couldn't hear any words. Please try again a little closer to the phone.");
    }
    const row = await createHelpRequest({
      userId: user.id,
      text: speech.text,
      transcript: speech.transcript,
      language: speech.language,
      source: 'voice',
    });
    return Response.json({ request: toHelpRequest(row) }, { status: 201 });
  } catch (error) {
    if (error instanceof AudioFormatError || error instanceof SpeechInputError) {
      throw new HttpError(422, 'bad_audio', error.message);
    }
    throw error;
  }
});
