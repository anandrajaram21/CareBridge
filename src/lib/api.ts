import type { ApiError, AuthResponse, HelpRequest, RequestStatus, User } from '@/shared/requests';

/**
 * Where the API lives. Empty means "same server as the app": in development Expo Router sends
 * relative URLs to the dev server, on web to the page's origin. Set EXPO_PUBLIC_API_URL for a
 * native build that talks to a deployed server.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch (error) {
    if (__DEV__) console.warn(`[api] ${init.method ?? 'GET'} ${path} failed`, error);
    throw new ApiRequestError(0, 'network', "Can't reach CareBridge. Please check your internet connection.");
  }
  if (response.status === 204) return undefined as T;
  const body = (await response.json().catch(() => null)) as (T & Partial<ApiError>) | null;
  if (!response.ok) {
    if (response.status === 401 && authToken) onUnauthorized?.();
    throw new ApiRequestError(
      response.status,
      body?.error?.code ?? 'http_error',
      body?.error?.message ?? 'Something went wrong. Please try again.',
    );
  }
  return body as T;
}

const json = (value: unknown) => JSON.stringify(value);

export const api = {
  signUp: (input: { name: string; email: string; password: string; phone?: string }) =>
    request<AuthResponse>('/api/auth/signup', { method: 'POST', body: json(input) }),
  signIn: (input: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: json(input) }),
  signOut: () => request<void>('/api/auth/logout', { method: 'POST' }),
  me: () => request<{ user: User }>('/api/me'),
  listRequests: () => request<{ requests: HelpRequest[] }>('/api/requests'),
  getRequest: (id: string) => request<{ request: HelpRequest }>(`/api/requests/${encodeURIComponent(id)}`),
  createTextRequest: (text: string) =>
    request<{ request: HelpRequest }>('/api/requests', { method: 'POST', body: json({ text }) }),
  /** A spoken request, already recognised and translated on the phone. No audio is sent. */
  createVoiceRequest: (input: { text: string; transcript: string | null; language: string }) =>
    request<{ request: HelpRequest }>('/api/requests', {
      method: 'POST',
      body: json({ ...input, source: 'voice' }),
    }),
  setStatus: (id: string, status: RequestStatus) =>
    request<{ request: HelpRequest }>(`/api/requests/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: json({ status }),
    }),
};
