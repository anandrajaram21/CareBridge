import { jevConfigured } from '@/server/classify/jev';

export function GET() {
  // Speech is recognised and translated on the phone; the server only sorts and stores text.
  return Response.json({ ok: true, classification: jevConfigured() ? 'jev' : 'off' });
}
