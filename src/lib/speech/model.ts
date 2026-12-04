// The Whisper model download: which file, a pure state machine for the onboarding screen, and a
// resumable downloader that works against a small storage interface (expo-file-system in the app,
// an in-memory fake in tests). No React Native imports here.

/** whisper.cpp's multilingual Whisper small, 5-bit quantized (~190 MB). Pinned to a commit. */
export const WHISPER_MODEL = {
  name: 'Whisper small (multilingual, q5_1)',
  fileName: 'ggml-small-q5_1.bin',
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-q5_1.bin',
  bytes: 190_085_487,
  sha256: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb',
} as const;

export type ModelSpec = { fileName: string; url: string; bytes: number };

export type ModelState =
  | { status: 'checking' }
  /** Not downloaded. `received` > 0 means a partial download can be resumed. */
  | { status: 'missing'; received: number; total: number }
  | { status: 'downloading'; received: number; total: number }
  | { status: 'failed'; received: number; total: number; message: string }
  | { status: 'ready'; path: string };

export type ModelEvent =
  | { type: 'checked'; ready: true; path: string }
  | { type: 'checked'; ready: false; received: number; total: number }
  | { type: 'start' }
  | { type: 'progress'; received: number }
  | { type: 'failed'; message: string }
  | { type: 'done'; path: string };

export const initialModelState: ModelState = { status: 'checking' };

/** Pure transitions. Events that don't apply in the current state are ignored. */
export function modelReducer(state: ModelState, event: ModelEvent): ModelState {
  switch (event.type) {
    case 'checked':
      if (state.status !== 'checking') return state;
      return event.ready
        ? { status: 'ready', path: event.path }
        : { status: 'missing', received: event.received, total: event.total };
    case 'start':
      if (state.status === 'missing' || state.status === 'failed') {
        return { status: 'downloading', received: state.received, total: state.total };
      }
      return state;
    case 'progress':
      if (state.status !== 'downloading') return state;
      return { ...state, received: Math.min(state.total, Math.max(state.received, event.received)) };
    case 'failed':
      if (state.status !== 'downloading') return state;
      return { status: 'failed', received: state.received, total: state.total, message: event.message };
    case 'done':
      return state.status === 'downloading' ? { status: 'ready', path: event.path } : state;
  }
}

/** 0–1 for the progress bar. */
export function modelProgress(state: ModelState): number {
  if (state.status === 'ready') return 1;
  if (state.status === 'checking' || state.total <= 0) return 0;
  return Math.min(1, state.received / state.total);
}

/** "84 of 190 MB" */
export function formatProgress(received: number, total: number): string {
  const mb = (n: number) => Math.round(n / 1_000_000);
  return `${mb(received)} of ${mb(total)} MB`;
}

/** Where the model lives on the phone. `partial` grows as bytes arrive and survives restarts. */
export type ModelStore = {
  /** Size of the finished model file, or 0 if there is none. */
  finishedSize(): number;
  finishedPath(): string;
  /** Size of the partial download, or 0. */
  partialSize(): number;
  /** Deletes the partial download. */
  discardPartial(): void;
  /** Renames the partial download to the finished model. */
  finish(): void;
  /**
   * Requests `url` from byte `offset` onwards (HTTP Range) and appends what arrives to the partial
   * file, calling `onBytes` with the running total for this request. Resolves at the end of the
   * response; rejects on network errors or when the server ignores the range.
   */
  appendFrom(url: string, offset: number, onBytes: (written: number) => void, signal?: AbortSignal): Promise<void>;
};

export function checkModel(store: ModelStore, spec: ModelSpec): ModelEvent {
  if (store.finishedSize() === spec.bytes) return { type: 'checked', ready: true, path: store.finishedPath() };
  return { type: 'checked', ready: false, received: Math.min(store.partialSize(), spec.bytes), total: spec.bytes };
}

export class DownloadError extends Error {}

const FRIENDLY_FAILURE =
  "The download stopped. Please check that you're connected to Wi-Fi, then tap Try again. It will carry on where it left off.";

/**
 * Downloads (or resumes) the model. Each network request continues from the bytes already on the
 * phone, and a dropped connection is retried a few times before giving up with a friendly message.
 * A partial file larger than the model is thrown away.
 */
export async function downloadModel(
  store: ModelStore,
  spec: ModelSpec,
  options: {
    onProgress?: (received: number) => void;
    signal?: AbortSignal;
    retries?: number;
    wait?: (ms: number) => Promise<void>;
  } = {},
): Promise<string> {
  const { onProgress, signal, retries = 3 } = options;
  const wait = options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  if (store.finishedSize() === spec.bytes) return store.finishedPath();
  let failures = 0;
  for (;;) {
    let offset = store.partialSize();
    if (offset > spec.bytes) {
      store.discardPartial();
      offset = 0;
    }
    if (offset === spec.bytes) {
      store.finish();
      onProgress?.(spec.bytes);
      return store.finishedPath();
    }
    onProgress?.(offset);
    const before = offset;
    try {
      await store.appendFrom(spec.url, offset, (written) => onProgress?.(offset + written), signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      // Progress resets the retry budget: only consecutive failures count.
      failures = store.partialSize() > before ? 1 : failures + 1;
      if (failures > retries) throw new DownloadError(FRIENDLY_FAILURE, { cause: error });
      await wait(1000 * 2 ** (failures - 1));
      continue;
    }
    if (store.partialSize() === before) {
      failures += 1;
      if (failures > retries) throw new DownloadError(FRIENDLY_FAILURE);
    }
  }
}
