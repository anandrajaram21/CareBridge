import { File } from 'expo-file-system';

/**
 * Wraps a recording file for upload. iOS records 16 kHz mono WAV, so the server can read it
 * directly. The global fetch is expo/fetch, which uploads expo-file-system `File`s (they implement
 * the Blob interface) but not React Native's `{ uri, name, type }` form parts.
 */
export async function audioFormData(uri: string): Promise<FormData> {
  const file = new File(uri);
  const form = new FormData();
  form.append('audio', file as unknown as Blob, file.name || 'request.wav');
  return form;
}
