import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Asset } from 'expo-asset';
import {
  AudioQuality,
  IOSOutputFormat,
  type RecordingOptions,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Link, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Heading, Notice, Screen, Small } from '@/components/ui';
import { api } from '@/lib/api';
import { audioFormData } from '@/lib/audio-form';
import { useAuth } from '@/lib/auth';
import { space, type, useColors } from '@/lib/theme';
import { MAX_RECORDING_SECONDS } from '@/shared/requests';

// iOS records 16 kHz mono 16-bit WAV, exactly what Whisper wants, so the server needs no ffmpeg.
// Android records AAC (the server converts it with ffmpeg); web records WebM and converts in the browser.
const RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16_000,
  numberOfChannels: 1,
  ios: {
    extension: '.wav',
    outputFormat: IOSOutputFormat.LINEARPCM,
    audioQuality: AudioQuality.HIGH,
    sampleRate: 16_000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
};

type Phase =
  | { name: 'idle' }
  | { name: 'recording' }
  | { name: 'sending' }
  | { name: 'error'; message: string }
  | { name: 'no-permission' };

function seconds(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function AskForHelp() {
  const c = useColors();
  const { user } = useAuth();
  const recorder = useAudioRecorder(RECORDING);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });

  async function send(uri: string) {
    setPhase({ name: 'sending' });
    try {
      const { request } = await api.createVoiceRequest(await audioFormData(uri));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setPhase({ name: 'idle' });
      router.push({ pathname: '/request/[id]', params: { id: request.id, sent: '1' } });
    } catch (e) {
      setPhase({ name: 'error', message: (e as Error).message });
    }
  }

  async function start() {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) return setPhase({ name: 'no-permission' });
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    autoStop.current = setTimeout(() => void stop(), MAX_RECORDING_SECONDS * 1000);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    setPhase({ name: 'recording' });
  }

  async function stop() {
    clearAutoStop();
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    if (!recorder.uri) return setPhase({ name: 'error', message: 'The recording could not be saved. Please try again.' });
    await send(recorder.uri);
  }

  // Stop automatically at the length the server accepts.
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearAutoStop(), []);
  function clearAutoStop() {
    if (autoStop.current) clearTimeout(autoStop.current);
    autoStop.current = null;
  }

  async function sendSample() {
    const [asset] = await Asset.loadAsync(require('@/assets/samples/request-hi.wav'));
    const uri = asset?.localUri ?? asset?.uri;
    if (uri) await send(uri);
  }

  const recording = phase.name === 'recording';
  const busy = phase.name === 'sending';
  const firstName = user?.name.split(' ')[0];

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Heading>Hello{firstName ? `, ${firstName}` : ''}</Heading>
        <Body muted>Tap the button and say what you need, in any language.</Body>
      </View>

      <View style={styles.center}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Stop recording and send' : 'Start recording your request'}
          accessibilityHint={recording ? undefined : 'Speak after tapping. Tap again when you are finished.'}
          accessibilityState={{ busy, disabled: busy }}
          disabled={busy}
          onPress={() => void (recording ? stop() : start())}
          style={({ pressed }) => [
            styles.record,
            {
              backgroundColor: recording ? c.record : c.primary,
              borderColor: recording ? c.record : c.primary,
              opacity: busy ? 0.5 : pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}>
          {busy ? (
            <ActivityIndicator size="large" color={c.onPrimary} />
          ) : (
            <MaterialCommunityIcons
              name={recording ? 'stop' : 'microphone'}
              size={96}
              color={recording ? c.onRecord : c.onPrimary}
            />
          )}
          <Text style={[type.heading, { color: recording ? c.onRecord : c.onPrimary }]}>
            {busy ? 'Sending' : recording ? 'Tap to finish' : 'Tap to speak'}
          </Text>
        </Pressable>
        <View accessibilityLiveRegion="polite" style={{ minHeight: 64, alignItems: 'center', gap: 4 }}>
          {recording && (
            <>
              <Text style={[type.title, { color: c.record, fontVariant: ['tabular-nums'] }]}>
                {seconds(recorderState.durationMillis)}
              </Text>
              <Small muted>Listening. You have up to {MAX_RECORDING_SECONDS} seconds.</Small>
            </>
          )}
          {busy && <Body center>Understanding your request. This takes a few seconds.</Body>}
        </View>
      </View>

      {phase.name === 'error' && <Notice tone="danger">{phase.message}</Notice>}
      {phase.name === 'no-permission' && (
        <Notice tone="warning">
          <Body>CareBridge needs the microphone to hear your request. Please allow it in Settings, or type instead.</Body>
          {Platform.OS !== 'web' && (
            <Button label="Open Settings" variant="secondary" onPress={() => void Linking.openSettings()} />
          )}
        </Notice>
      )}

      <Link href="/write" asChild>
        <Button
          label="Type instead"
          variant="secondary"
          onPress={() => undefined}
          icon={<MaterialCommunityIcons name="keyboard-outline" size={28} color={c.primary} />}
        />
      </Link>

      {__DEV__ && (
        <View style={{ gap: space.sm, marginTop: space.lg }}>
          <Small muted>Developer only: the simulator microphone is often silent.</Small>
          <Button label="Send sample recording (Hindi)" variant="secondary" disabled={busy} onPress={() => void sendSample()} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.md, paddingVertical: space.md },
  record: {
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
});
