import { File } from 'expo-file-system';
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useReducer, useRef } from 'react';

import { loadEngine, ON_DEVICE_SPEECH } from './engine';
import {
  checkModel,
  downloadModel,
  initialModelState,
  modelReducer,
  type ModelState,
  WHISPER_MODEL,
} from './model';
import { fileModelStore } from './model-store';
import { type SpeechStage, type SpokenRequest, understandSpeech } from './pipeline';

type SpeechState = {
  /** False on web: whisper.rn needs the phone app. */
  supported: boolean;
  model: ModelState;
  /** Starts the model download, or resumes it after a failure. */
  download(): void;
  /** Recognises and translates a WAV recording on the phone. */
  understand(uri: string, onStage?: (stage: SpeechStage) => void): Promise<SpokenRequest & { millis: number }>;
};

const SpeechContext = createContext<SpeechState | null>(null);

const store = fileModelStore(WHISPER_MODEL.fileName);

export function SpeechProvider({ children }: { children: ReactNode }) {
  const [model, dispatch] = useReducer(modelReducer, initialModelState);
  const running = useRef(false);
  const modelPath = model.status === 'ready' ? model.path : null;

  useEffect(() => {
    if (!ON_DEVICE_SPEECH) return dispatch({ type: 'checked', ready: false, received: 0, total: WHISPER_MODEL.bytes });
    dispatch(checkModel(store, WHISPER_MODEL));
  }, []);

  // Load the model into memory as soon as it's on the phone, so the first request is quicker.
  useEffect(() => {
    if (modelPath) loadEngine(modelPath).catch(() => undefined);
  }, [modelPath]);

  const download = useCallback(() => {
    if (!ON_DEVICE_SPEECH || running.current) return;
    running.current = true;
    dispatch({ type: 'start' });
    // Progress arrives for every network chunk; a few updates a second are plenty for the bar.
    let last = 0;
    downloadModel(store, WHISPER_MODEL, {
      onProgress: (received) => {
        const now = Date.now();
        if (now - last < 250 && received < WHISPER_MODEL.bytes) return;
        last = now;
        dispatch({ type: 'progress', received });
      },
    })
      .then((path) => dispatch({ type: 'done', path }))
      .catch((error: Error) => dispatch({ type: 'failed', message: error.message }))
      .finally(() => {
        running.current = false;
      });
  }, []);

  const understand = useCallback(
    async (uri: string, onStage?: (stage: SpeechStage) => void) => {
      if (!modelPath) throw new Error('Voice is still being set up. Please wait for the download to finish.');
      const started = Date.now();
      const wav = await new File(uri).bytes();
      const result = await understandSpeech({ path: uri, wav }, () => loadEngine(modelPath), onStage);
      const millis = Date.now() - started;
      if (__DEV__) console.log(`[speech] on-device ${millis} ms (${result.language})`, result);
      return { ...result, millis };
    },
    [modelPath],
  );

  const value = useMemo<SpeechState>(
    () => ({ supported: ON_DEVICE_SPEECH, model, download, understand }),
    [model, download, understand],
  );
  return <SpeechContext value={value}>{children}</SpeechContext>;
}

export function useSpeech(): SpeechState {
  const value = use(SpeechContext);
  if (!value) throw new Error('useSpeech must be used inside <SpeechProvider>.');
  return value;
}
