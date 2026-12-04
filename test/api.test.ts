// Calls the Expo Router API route handlers directly with standard Request objects, against a
// temporary SQLite database and a fake Jev client. Speech is recognised on the phone, so spoken
// requests arrive here as text.
import { existsSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { fakeJev, jevResult, useTempDatabase } from './helpers';

import * as login from '@/app/api/auth/login+api';
import * as logout from '@/app/api/auth/logout+api';
import * as signup from '@/app/api/auth/signup+api';
import * as health from '@/app/api/health+api';
import * as me from '@/app/api/me+api';
import * as requests from '@/app/api/requests+api';
import * as requestById from '@/app/api/requests/[id]+api';
import { setJevClient } from '@/server/classify/jev';
import type { AuthResponse, HelpRequest } from '@/shared/requests';

const BASE = 'http://localhost:8081';

function call(
  handler: (request: Request, params: never) => Promise<Response> | Response,
  init: { method?: string; path?: string; body?: unknown; token?: string; params?: Record<string, string> } = {},
) {
  const headers = new Headers();
  if (init.token) headers.set('Authorization', `Bearer ${init.token}`);
  let body: BodyInit | undefined;
  if (init.body instanceof FormData) body = init.body;
  else if (init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.body);
  }
  const request = new Request(`${BASE}${init.path ?? '/api/test'}`, { method: init.method ?? 'POST', headers, body });
  return handler(request, (init.params ?? {}) as never);
}

let cleanup: () => void;
beforeAll(() => {
  cleanup = useTempDatabase();
});
afterAll(() => cleanup());
beforeEach(() => setJevClient(null));

async function signUp(email = `user${Math.random().toString(36).slice(2)}@example.com`) {
  const response = await call(signup.POST, { body: { name: 'Asha Rao', email, password: 'correct horse' } });
  expect(response.status).toBe(201);
  return (await response.json()) as AuthResponse;
}

describe('auth routes', () => {
  it('signs up, reads the profile, logs out and back in', async () => {
    const { token, user } = await signUp('Asha@Example.com');
    expect(user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', phone: null });
    expect(token.length).toBeGreaterThan(30);

    const profile = await call(me.GET, { method: 'GET', token });
    expect(await profile.json()).toEqual({ user });

    expect((await call(logout.POST, { token })).status).toBe(204);
    expect((await call(me.GET, { method: 'GET', token })).status).toBe(401);

    const again = await call(login.POST, { body: { email: ' ASHA@example.com ', password: 'correct horse' } });
    expect(again.status).toBe(200);
    const { token: second } = (await again.json()) as AuthResponse;
    expect((await call(me.GET, { method: 'GET', token: second })).status).toBe(200);
  });

  it('rejects a duplicate email, weak password and bad JSON', async () => {
    await signUp('dup@example.com');
    const dup = await call(signup.POST, { body: { name: 'B', email: 'DUP@example.com', password: 'longenough' } });
    expect(dup.status).toBe(409);
    const weak = await call(signup.POST, { body: { name: 'B', email: 'b@example.com', password: 'short' } });
    expect(weak.status).toBe(400);
    expect(((await weak.json()) as { error: { message: string } }).error.message).toMatch(/8 characters/);
    const broken = await signup.POST(new Request(`${BASE}/x`, { method: 'POST', body: '{nope' }), {});
    expect(broken.status).toBe(400);
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await signUp('pw@example.com');
    const wrong = await call(login.POST, { body: { email: 'pw@example.com', password: 'wrong password' } });
    const unknown = await call(login.POST, { body: { email: 'nobody@example.com', password: 'wrong password' } });
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it('rejects missing and forged tokens', async () => {
    expect((await call(requests.GET, { method: 'GET' })).status).toBe(401);
    expect((await call(requests.GET, { method: 'GET', token: 'forged' })).status).toBe(401);
  });

  it('stores only a hash of the session token', async () => {
    const { token } = await signUp();
    const { getDb } = await import('@/server/db/client');
    const { sessions } = await import('@/server/db/schema');
    const rows = await (await getDb()).select().from(sessions);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((row) => row.id === token)).toBe(false);
  });
});

describe('request routes', () => {
  it('creates an unclassified request with a note when Jev is not configured', async () => {
    const { token } = await signUp();
    const response = await call(requests.POST, { token, body: { text: 'Please bring some milk and bread' } });
    expect(response.status).toBe(201);
    const { request } = (await response.json()) as { request: HelpRequest };
    expect(request).toMatchObject({ category: 'unclassified', status: 'open', source: 'text', emergency: false });
    expect(request.classificationNote).toMatch(/TYPESAFE_API_KEY/);
  });

  it('classifies with Jev, lists, reads and updates only the owner’s requests', async () => {
    const jev = fakeJev(jevResult({ category: 'medicine', urgency: [0.1, 0.2, 0.7], emergency: 0.9 }));
    setJevClient(jev.client);
    const owner = await signUp();
    const other = await signUp();

    const created = await call(requests.POST, { token: owner.token, body: { text: 'I fell and my tablets ran out' } });
    const { request } = (await created.json()) as { request: HelpRequest };
    expect(request).toMatchObject({ category: 'medicine', urgency: 'now', emergency: true, classificationNote: null });

    const list = (await (await call(requests.GET, { method: 'GET', token: owner.token })).json()) as {
      requests: HelpRequest[];
    };
    expect(list.requests.map((r) => r.id)).toEqual([request.id]);
    const othersList = (await (await call(requests.GET, { method: 'GET', token: other.token })).json()) as {
      requests: HelpRequest[];
    };
    expect(othersList.requests).toEqual([]);

    const params = { id: request.id };
    expect((await call(requestById.GET, { method: 'GET', token: other.token, params })).status).toBe(404);
    const patched = await call(requestById.PATCH, {
      method: 'PATCH',
      token: owner.token,
      params,
      body: { status: 'fulfilled' },
    });
    expect(((await patched.json()) as { request: HelpRequest }).request.status).toBe('fulfilled');
    const forbidden = await call(requestById.PATCH, {
      method: 'PATCH',
      token: other.token,
      params,
      body: { status: 'cancelled' },
    });
    expect(forbidden.status).toBe(404);
    const invalid = await call(requestById.PATCH, { method: 'PATCH', token: owner.token, params, body: { status: 'x' } });
    expect(invalid.status).toBe(400);
  });

  it('rejects a text request that is too short', async () => {
    const { token } = await signUp();
    expect((await call(requests.POST, { token, body: { text: 'hi' } })).status).toBe(400);
  });
});

describe('spoken requests (recognised on the phone)', () => {
  it('stores the English text, the original words and the language, and classifies them', async () => {
    const jev = fakeJev(jevResult({ category: 'transportation', urgency: [0.1, 0.8, 0.1] }));
    setJevClient(jev.client);
    const { token } = await signUp();
    const response = await call(requests.POST, {
      token,
      body: {
        source: 'voice',
        text: 'I need to go to the hospital today. Please send a car.',
        transcript: 'मुझे आज अस्पताल जाना है। कृपया गाड़ी भेज दीजिए।',
        language: 'HI',
      },
    });
    expect(response.status).toBe(201);
    const { request } = (await response.json()) as { request: HelpRequest };
    expect(request).toMatchObject({
      source: 'voice',
      language: 'hi',
      languageName: 'Hindi',
      transcript: 'मुझे आज अस्पताल जाना है। कृपया गाड़ी भेज दीजिए।',
      category: 'transportation',
      urgency: 'today',
    });
    expect(jev.calls[0]?.state).toMatchObject({
      request: 'I need to go to the hospital today. Please send a car.',
      original_words: { language: 'Hindi' },
    });
  });

  it('drops the transcript of an English request', async () => {
    const { token } = await signUp();
    const response = await call(requests.POST, {
      token,
      body: { source: 'voice', text: 'Please bring bread.', transcript: 'Please bring bread.', language: 'en' },
    });
    const { request } = (await response.json()) as { request: HelpRequest };
    expect(request).toMatchObject({ source: 'voice', language: 'en', transcript: null });
  });

  it('rejects a bad language code, empty text and a typed request with a transcript', async () => {
    const { token } = await signUp();
    const bad = await call(requests.POST, { token, body: { source: 'voice', text: 'Need rice', language: 'hindi!' } });
    expect(bad.status).toBe(400);
    const empty = await call(requests.POST, { token, body: { source: 'voice', text: '  ', language: 'hi' } });
    expect(empty.status).toBe(400);
    const typed = await call(requests.POST, { token, body: { text: 'Need rice please', transcript: 'x' } });
    expect(typed.status).toBe(400);
  });

  it('has no audio upload route any more', async () => {
    const voiceRoute = path.join(__dirname, '..', 'src', 'app', 'api', 'requests', 'voice+api.ts');
    expect(existsSync(voiceRoute)).toBe(false);
  });
});

describe('health route', () => {
  it('reports whether classification is configured', async () => {
    const body = (await health.GET().json()) as { classification: string };
    expect(body.classification).toBe('off');
  });
});
