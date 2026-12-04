import { encodeWav, WHISPER_SAMPLE_RATE } from '@/shared/wav';

/**
 * Browsers record WebM/Opus, which the server could only read with ffmpeg. Decode it here with
 * Web Audio instead and upload 16 kHz mono WAV, like the iOS app.
 */
export async function audioFormData(uri: string): Promise<FormData> {
  const blob = await (await fetch(uri)).blob();
  const AudioContextClass =
    window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const context = new AudioContextClass();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(await blob.arrayBuffer());
  } finally {
    void context.close();
  }
  const frames = Math.ceil(decoded.duration * WHISPER_SAMPLE_RATE);
  const offline = new OfflineAudioContext(1, Math.max(1, frames), WHISPER_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  const wav = encodeWav(rendered.getChannelData(0), WHISPER_SAMPLE_RATE);
  const form = new FormData();
  form.append('audio', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'request.wav');
  return form;
}
