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
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { LevelMeter, levelFromMetering, RecordButton, StageSteps, type FlowStage } from '@/components/recording';
import { Body, Button, Card, Heading, Notice, ProgressBar, Screen, Small, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatProgress, modelProgress, WHISPER_MODEL } from '@/lib/speech/model';
import { SpeechInputError } from '@/lib/speech/pipeline';
import { useSpeech } from '@/lib/speech/speech-context';
import { space, type, useColors } from '@/lib/theme';
import { MAX_RECORDING_SECONDS } from '@/shared/requests';

// 16 kHz mono 16-bit WAV: what Whisper wants, and easy to check for silence before running it.
const RECORDING: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16_000,
  numberOfChannels: 1,
  isMeteringEnabled: true,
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

const METER_BARS = 24;

type Phase =
  | { name: 'idle' }
  | { name: 'recording' }
  | { name: 'working'; stage: FlowStage; detail: string }
  | { name: 'error'; message: string; retry: boolean }
  | { name: 'no-permission' };

const haptic = (run: () => Promise<void>) => void run().catch(() => undefined);

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function VoiceSetup() {
  const c = useColors();
  const { model, download } = useSpeech();
  const mb = Math.round(WHISPER_MODEL.bytes / 1_000_000);
  if (model.status === 'ready' || model.status === 'checking') return null;
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
        <MaterialCommunityIcons name="download-circle-outline" size={40} color={c.sage} />
        <Heading>Getting voice ready</Heading>
      </View>
      <Body muted>
        To understand speech on this phone, CareBridge needs a one-time download of about {mb} MB. You can type a request
        in the meantime.
      </Body>
      {model.status !== 'missing' || model.received > 0 ? (
        <View style={{ gap: space.xs }}>
          <ProgressBar value={modelProgress(model)} label="Voice download" />
          <Small muted>{formatProgress(model.received, model.total)}</Small>
        </View>
      ) : null}
      {model.status === 'failed' && <Notice tone="warning">{model.message}</Notice>}
      {model.status !== 'downloading' && (
        <Button
          label={model.status === 'failed' ? 'Try again' : model.received > 0 ? 'Carry on downloading' : `Download (${mb} MB)`}
          variant="sage"
          onPress={download}
          icon={(color) => <MaterialCommunityIcons name="download" size={28} color={color} />}
        />
      )}
    </Card>
  );
}

export default function AskForHelp() {
  const c = useColors();
  const { user } = useAuth();
  const speech = useSpeech();
  const recorder = useAudioRecorder(RECORDING);
  const recorderState = useAudioRecorderState(recorder, 100);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [meter, setMeter] = useState(() => ({ at: -1, levels: Array<number>(METER_BARS).fill(0) }));
  const [lastTiming, setLastTiming] = useState<string | null>(null);

  const recording = phase.name === 'recording';
  const working = phase.name === 'working';
  const voiceReady = speech.supported && speech.model.status === 'ready';
  const level = levelFromMetering(recorderState.metering);

  // One new bar per recorder status update (every 100 ms), derived during render.
  if (recording && recorderState.durationMillis !== meter.at) {
    setMeter({ at: recorderState.durationMillis, levels: [...meter.levels.slice(1), level] });
  }

  /** Recording → on-device Whisper → API → confirmation. */
  async function process(uri: string) {
    setPhase({ name: 'working', stage: 'understanding', detail: 'Working out what you said…' });
    try {
      const spoken = await speech.understand(uri, (stage) =>
        setPhase({
          name: 'working',
          stage: 'understanding',
          detail: stage === 'translating' ? 'Putting it into English for your helpers…' : 'Working out what you said…',
        }),
      );
      setLastTiming(`On-device: ${(spoken.millis / 1000).toFixed(1)} s (${spoken.language})`);
      setPhase({ name: 'working', stage: 'sending', detail: 'Sending your request…' });
      const { request } = await api.createVoiceRequest({
        text: spoken.text,
        transcript: spoken.transcript,
        language: spoken.language,
      });
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
      setPhase({ name: 'idle' });
      router.push({ pathname: '/request/[id]', params: { id: request.id, sent: '1' } });
    } catch (e) {
      haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
      setPhase({ name: 'error', message: (e as Error).message, retry: e instanceof SpeechInputError });
    }
  }

  async function start() {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) return setPhase({ name: 'no-permission' });
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setMeter({ at: -1, levels: Array<number>(METER_BARS).fill(0) });
    autoStop.current = setTimeout(() => void stop(), MAX_RECORDING_SECONDS * 1000);
    haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
    setPhase({ name: 'recording' });
  }

  async function stop() {
    clearAutoStop();
    await recorder.stop();
    haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    await setAudioModeAsync({ allowsRecording: false });
    if (!recorder.uri) return setPhase({ name: 'error', message: 'The recording could not be saved. Please try again.', retry: true });
    await process(recorder.uri);
  }

  // Stop automatically at the longest message we accept.
  const autoStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearAutoStop(), []);
  function clearAutoStop() {
    if (autoStop.current) clearTimeout(autoStop.current);
    autoStop.current = null;
  }

  async function sendSample() {
    const [asset] = await Asset.loadAsync(require('@/assets/samples/request-hi.wav'));
    const uri = asset?.localUri ?? asset?.uri;
    if (uri) await process(uri);
  }

  const firstName = user?.name.split(' ')[0];

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Title>Hello{firstName ? `, ${firstName}` : ''}</Title>
        <Body muted>
          {voiceReady
            ? 'Tap the big button and tell us what you need, in any language.'
            : speech.supported
              ? 'You can speak your request once voice is ready, or type it now.'
              : 'Type your request below. Speaking needs the CareBridge phone app.'}
        </Body>
      </View>

      <VoiceSetup />

      {speech.supported && (
        <View style={styles.center}>
          {(recording || working) && (
            <Animated.View entering={FadeIn} exiting={FadeOut} style={{ alignSelf: 'stretch' }}>
              <StageSteps stage={phase.name === 'working' ? phase.stage : 'listening'} />
            </Animated.View>
          )}
          <RecordButton
            recording={recording}
            busy={working}
            disabled={!voiceReady}
            level={level}
            onPress={() => void (recording ? stop() : start())}
          />
          <View accessibilityLiveRegion="polite" style={styles.status}>
            {recording && (
              <Animated.View entering={FadeIn} style={{ alignItems: 'center', gap: space.xs }}>
                <LevelMeter levels={meter.levels} />
                <Text style={[type.title, { color: c.record, fontVariant: ['tabular-nums'] }]}>
                  {clock(recorderState.durationMillis)}
                </Text>
                <Small muted>Listening… You have up to {MAX_RECORDING_SECONDS} seconds.</Small>
              </Animated.View>
            )}
            {phase.name === 'working' && (
              <Animated.View entering={FadeIn} key={phase.detail}>
                <Body center>{phase.detail}</Body>
              </Animated.View>
            )}
          </View>
        </View>
      )}

      {phase.name === 'error' && (
        <Notice tone={phase.retry ? 'warning' : 'danger'}>
          <Body color={phase.retry ? c.warning : c.danger}>{phase.message}</Body>
        </Notice>
      )}
      {phase.name === 'no-permission' && (
        <Notice tone="warning">
          <Body color={c.warning}>
            CareBridge needs the microphone to hear your request. Please allow it in Settings, or type instead.
          </Body>
          {Platform.OS !== 'web' && (
            <Button label="Open Settings" variant="secondary" onPress={() => void Linking.openSettings()} />
          )}
        </Notice>
      )}

      <Link href="/write" asChild>
        <Button
          label="Type instead"
          variant="secondary"
          disabled={recording || working}
          onPress={() => undefined}
          icon={(color) => <MaterialCommunityIcons name="keyboard-outline" size={28} color={color} />}
        />
      </Link>

      {__DEV__ && speech.supported && (
        <View style={[styles.dev, { borderColor: c.border }]}>
          <Small muted>Developer only: the simulator microphone is often silent.</Small>
          <Button
            label="Send sample recording (Hindi)"
            variant="plain"
            disabled={!voiceReady || recording || working}
            onPress={() => void sendSample()}
          />
          {lastTiming && <Small muted>{lastTiming}</Small>}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: space.sm },
  status: { minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 4 },
  dev: { gap: space.xs, borderTopWidth: 1, borderStyle: 'dashed', paddingTop: space.md },
});
