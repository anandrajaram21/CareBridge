// Turns uploaded audio into 16 kHz mono float samples. WAV is decoded in TypeScript. Anything else
// (m4a/caf from older clients, Android's m4a, curl uploads) goes through ffmpeg when it's on PATH,
// or macOS's built-in afconvert.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { AudioFormatError, decodeWav, isWav, resample, WHISPER_SAMPLE_RATE } from '@/shared/wav';

export { AudioFormatError };

function run(command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    execFile(command, args, { timeout: 30_000 }, (error) => (error ? reject(error) : resolve()));
  });
}

type Converter = { name: string; args: (input: string, output: string) => string[] };

const FFMPEG: Converter = {
  name: process.env.FFMPEG_PATH ?? 'ffmpeg',
  args: (input, output) => ['-nostdin', '-loglevel', 'error', '-y', '-i', input, '-ac', '1', '-ar', '16000', '-f', 'wav', output],
};

const AFCONVERT: Converter = {
  name: '/usr/bin/afconvert',
  args: (input, output) => ['-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', input, output],
};

function isMissing(error: unknown) {
  return (error as NodeJS.ErrnoException)?.code === 'ENOENT';
}

/** Converts any container ffmpeg/afconvert understands to 16 kHz mono WAV bytes. */
async function convertToWav(bytes: Uint8Array): Promise<Uint8Array> {
  const dir = await mkdtemp(path.join(tmpdir(), 'carebridge-audio-'));
  const input = path.join(dir, 'input');
  const output = path.join(dir, 'output.wav');
  try {
    await writeFile(input, bytes);
    const converters = process.platform === 'darwin' ? [FFMPEG, AFCONVERT] : [FFMPEG];
    for (const converter of converters) {
      try {
        await run(converter.name, converter.args(input, output));
        return new Uint8Array(await readFile(output));
      } catch (error) {
        // Try the next converter only when this one isn't installed.
        if (!isMissing(error)) throw new AudioFormatError("Couldn't read this audio file. Please record it again.");
      }
    }
    throw new AudioFormatError('This audio format needs ffmpeg on the server. Install ffmpeg, or upload WAV audio.');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Decodes an upload to the 16 kHz mono samples Whisper needs. */
export async function decodeAudio(bytes: Uint8Array): Promise<Float32Array> {
  if (bytes.length === 0) throw new AudioFormatError('The recording is empty.');
  const wav = isWav(bytes) ? bytes : await convertToWav(bytes);
  const { samples, sampleRate } = decodeWav(wav);
  return resample(samples, sampleRate, WHISPER_SAMPLE_RATE);
}
