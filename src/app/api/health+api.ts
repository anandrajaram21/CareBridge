import { jevConfigured } from '@/server/classify/jev';
import { WHISPER_MODEL } from '@/server/speech/whisper';

export function GET() {
  return Response.json({ ok: true, classification: jevConfigured() ? 'jev' : 'off', speechModel: WHISPER_MODEL });
}
