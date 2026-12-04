// Pure-TypeScript WAV handling, shared by the server and the web client: parse PCM/float WAV, mix
// down to mono, resample to the 16 kHz Whisper expects, and encode 16-bit WAV. The iOS and web apps
// both upload WAV, so this is the common path.

export const WHISPER_SAMPLE_RATE = 16_000;

export class AudioFormatError extends Error {}

export function isWav(bytes: Uint8Array) {
  return (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.subarray(8, 12)) === 'WAVE'
  );
}

export type DecodedAudio = { samples: Float32Array; sampleRate: number };

/** Mono float samples in [-1, 1] at the file's own sample rate. */
export function decodeWav(bytes: Uint8Array): DecodedAudio {
  if (!isWav(bytes)) throw new AudioFormatError('Not a WAV file.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let format: { tag: number; channels: number; sampleRate: number; bits: number } | null = null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = String.fromCharCode(...bytes.subarray(offset, offset + 4));
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === 'fmt ') {
      let tag = view.getUint16(body, true);
      // WAVE_FORMAT_EXTENSIBLE: the real format is the first two bytes of the sub-format GUID.
      if (tag === 0xfffe && size >= 26) tag = view.getUint16(body + 24, true);
      format = {
        tag,
        channels: view.getUint16(body + 2, true),
        sampleRate: view.getUint32(body + 4, true),
        bits: view.getUint16(body + 14, true),
      };
    } else if (id === 'data') {
      if (!format) throw new AudioFormatError('WAV file has no format chunk before its data.');
      // Recorders that are stopped abruptly can leave a size of 0 or larger than the file.
      const end = size === 0 || body + size > bytes.length ? bytes.length : body + size;
      return { samples: readSamples(view, body, end, format), sampleRate: format.sampleRate };
    }
    offset = body + size + (size % 2);
  }
  throw new AudioFormatError('WAV file has no audio data.');
}

function readSamples(
  view: DataView,
  start: number,
  end: number,
  { tag, channels, bits }: { tag: number; channels: number; bits: number },
): Float32Array {
  const bytesPerSample = bits / 8;
  const frameSize = bytesPerSample * channels;
  if (channels < 1 || frameSize < 1) throw new AudioFormatError('WAV file has an invalid format.');
  let read: (at: number) => number;
  if (tag === 1 && bits === 16) read = (at) => view.getInt16(at, true) / 32768;
  else if (tag === 1 && bits === 24)
    read = (at) => ((view.getUint8(at) | (view.getUint8(at + 1) << 8) | (view.getInt8(at + 2) << 16)) / 8388608);
  else if (tag === 1 && bits === 32) read = (at) => view.getInt32(at, true) / 2147483648;
  else if (tag === 1 && bits === 8) read = (at) => (view.getUint8(at) - 128) / 128;
  else if (tag === 3 && bits === 32) read = (at) => view.getFloat32(at, true);
  else throw new AudioFormatError(`Unsupported WAV encoding (format ${tag}, ${bits}-bit).`);

  const frames = Math.floor((end - start) / frameSize);
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += read(start + i * frameSize + c * bytesPerSample);
    out[i] = sum / channels;
  }
  return out;
}

/**
 * Resamples mono audio. Downsampling averages the source samples each output sample covers (a
 * simple low-pass, enough to keep speech intelligible); upsampling interpolates linearly.
 */
export function resample(samples: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return samples;
  const ratio = from / to;
  const length = Math.floor(samples.length / ratio);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const position = i * ratio;
    if (ratio > 1) {
      const startIndex = Math.floor(position);
      const endIndex = Math.min(samples.length, Math.floor(position + ratio));
      let sum = 0;
      for (let j = startIndex; j < endIndex; j++) sum += samples[j]!;
      out[i] = sum / Math.max(1, endIndex - startIndex);
    } else {
      const left = Math.floor(position);
      const right = Math.min(left + 1, samples.length - 1);
      const t = position - left;
      out[i] = samples[left]! * (1 - t) + samples[right]! * t;
    }
  }
  return out;
}

/** 16-bit PCM mono WAV. Used by the web client and tests. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i));
  };
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true);
  }
  return new Uint8Array(buffer);
}
