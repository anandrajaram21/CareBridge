import type { ModelStore } from './model';

/** The browser can't run whisper.rn, so there is never a model on web. */
export function fileModelStore(_fileName: string): ModelStore {
  const unsupported = () => Promise.reject(new Error('Speaking a request needs the CareBridge phone app.'));
  return {
    finishedSize: () => 0,
    finishedPath: () => '',
    partialSize: () => 0,
    discardPartial: () => undefined,
    finish: () => undefined,
    appendFrom: unsupported,
  };
}
