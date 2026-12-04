import { fetch } from 'expo/fetch';
import { Directory, File, FileMode, Paths } from 'expo-file-system';

import type { ModelStore } from './model';

/**
 * Keeps the Whisper model in the app's document directory (backed up by neither git nor the app
 * binary). Downloads stream straight into `<name>.part` with HTTP Range requests, so a dropped
 * connection or a closed app resumes where it stopped.
 */
export function fileModelStore(fileName: string): ModelStore {
  const dir = new Directory(Paths.document, 'models');
  const finished = new File(dir, fileName);
  const partial = new File(dir, `${fileName}.part`);
  const size = (file: File) => (file.exists ? (file.size ?? 0) : 0);

  return {
    finishedSize: () => size(finished),
    finishedPath: () => finished.uri,
    partialSize: () => size(partial),
    discardPartial: () => {
      if (partial.exists) partial.delete();
    },
    finish: () => {
      if (finished.exists) finished.delete();
      partial.move(finished);
    },
    async appendFrom(url, offset, onBytes, signal) {
      if (!dir.exists) dir.create({ intermediates: true });
      if (!partial.exists) partial.create();
      const response = await fetch(url, { headers: { Range: `bytes=${offset}-` }, signal });
      if (offset > 0 && response.status !== 206) {
        throw new Error(`Expected a partial response, got HTTP ${response.status}`);
      }
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
      const handle = partial.open(FileMode.Append);
      let written = 0;
      try {
        const reader = response.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          handle.writeBytesSync(value);
          written += value.byteLength;
          onBytes(written);
        }
      } finally {
        handle.close();
      }
    },
  };
}
