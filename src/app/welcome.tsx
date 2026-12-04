import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { DownloadArt, MicArt, WelcomeArt } from '@/components/illustrations';
import { Body, Button, Display, Notice, ProgressBar, Screen, Small, Title } from '@/components/ui';
import { useOnboarding } from '@/lib/onboarding';
import { formatProgress, modelProgress, WHISPER_MODEL } from '@/lib/speech/model';
import { useSpeech } from '@/lib/speech/speech-context';
import { space, useColors } from '@/lib/theme';

const STEPS = ['hello', 'voice', 'microphone'] as const;
type Step = (typeof STEPS)[number];

function StepDots({ step }: { step: Step }) {
  const c = useColors();
  const index = STEPS.indexOf(step);
  return (
    <View
      accessible
      accessibilityLabel={`Step ${index + 1} of ${STEPS.length}`}
      style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'center' }}>
      {STEPS.map((s, i) => (
        <View
          key={s}
          style={[styles.dot, { backgroundColor: i === index ? c.primary : c.border, width: i === index ? 32 : 12 }]}
        />
      ))}
    </View>
  );
}

function Hello({ next }: { next: () => void }) {
  return (
    <>
      <View style={styles.art}>
        <WelcomeArt size={220} />
      </View>
      <View style={{ gap: space.sm }}>
        <Display center>Welcome to CareBridge</Display>
        <Body muted center>
          Ask for help with food, medicine, getting about and more, just by speaking. Any language is fine.
        </Body>
      </View>
      <View style={{ flex: 1 }} />
      <Button label="Let's get started" onPress={next} />
    </>
  );
}

function Voice({ next }: { next: () => void }) {
  const c = useColors();
  const { supported, model, download } = useSpeech();
  const mb = Math.round(WHISPER_MODEL.bytes / 1_000_000);
  return (
    <>
      <View style={styles.art}>
        <DownloadArt size={200} />
      </View>
      <View style={{ gap: space.sm }}>
        <Title center>Teach your phone to listen</Title>
        <Body muted center>
          CareBridge understands your voice right here on your phone. Your recordings never leave it. This needs a
          one-time download of about {mb} MB, so Wi-Fi is best.
        </Body>
      </View>

      {!supported && <Notice>Speaking needs the CareBridge phone app. In the browser you can type your requests.</Notice>}

      {supported && model.status === 'ready' && (
        <Animated.View entering={FadeIn}>
          <Notice tone="success">
            <Body color={c.success}>Done! Your phone is ready to listen.</Body>
          </Notice>
        </Animated.View>
      )}

      {(model.status === 'downloading' || model.status === 'failed' || (model.status === 'missing' && model.received > 0)) && (
        <View style={{ gap: space.sm }}>
          <ProgressBar value={modelProgress(model)} label="Voice download" />
          <Small muted center>
            {formatProgress(model.received, model.total)}
            {model.status === 'downloading' ? ', downloading…' : ''}
          </Small>
        </View>
      )}
      {model.status === 'downloading' && (
        <Small muted center>
          You can carry on while it downloads.
        </Small>
      )}
      {model.status === 'failed' && <Notice tone="warning">{model.message}</Notice>}

      <View style={{ flex: 1 }} />
      {supported && model.status === 'missing' && (
        <Button
          label={model.received > 0 ? 'Carry on downloading' : `Download (${mb} MB)`}
          onPress={download}
          icon={(color) => <MaterialCommunityIcons name="download" size={28} color={color} />}
        />
      )}
      {supported && model.status === 'failed' && (
        <Button
          label="Try again"
          onPress={download}
          icon={(color) => <MaterialCommunityIcons name="refresh" size={28} color={color} />}
        />
      )}
      <Button
        label={model.status === 'ready' || model.status === 'downloading' || !supported ? 'Next' : 'Set up later'}
        variant={model.status === 'ready' || model.status === 'downloading' || !supported ? 'primary' : 'plain'}
        onPress={next}
      />
    </>
  );
}

function Microphone({ finish }: { finish: () => void }) {
  const [asked, setAsked] = useState<'unknown' | 'granted' | 'denied'>('unknown');

  useEffect(() => {
    getRecordingPermissionsAsync()
      .then((p) => {
        if (p.granted) setAsked('granted');
        else if (!p.canAskAgain) setAsked('denied');
      })
      .catch(() => undefined);
  }, []);

  async function ask() {
    const permission = await requestRecordingPermissionsAsync().catch(() => null);
    setAsked(permission?.granted ? 'granted' : 'denied');
  }

  return (
    <>
      <View style={styles.art}>
        <MicArt size={200} />
      </View>
      <View style={{ gap: space.sm }}>
        <Title center>May we use the microphone?</Title>
        <Body muted center>
          CareBridge only listens after you tap the big button, and stops when you tap it again.
        </Body>
      </View>
      {asked === 'granted' && <Notice tone="success">Thank you. The microphone is ready.</Notice>}
      {asked === 'denied' && (
        <Notice>
          That&apos;s fine. You can type your requests, or allow the microphone later in your phone&apos;s Settings.
        </Notice>
      )}
      <View style={{ flex: 1 }} />
      {asked === 'unknown' ? (
        <>
          <Button
            label="Allow microphone"
            onPress={() => void ask()}
            icon={(color) => <MaterialCommunityIcons name="microphone" size={28} color={color} />}
          />
          <Button label="Not now" variant="plain" onPress={finish} />
        </>
      ) : (
        <Button label="Continue" onPress={finish} />
      )}
    </>
  );
}

export default function Welcome() {
  const { finish } = useOnboarding();
  const [step, setStep] = useState<Step>('hello');
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <StepDots step={step} />
      <Animated.View key={step} entering={FadeInDown.duration(380)} style={{ flex: 1, gap: space.lg }}>
        {step === 'hello' && <Hello next={() => setStep('voice')} />}
        {step === 'voice' && <Voice next={() => setStep('microphone')} />}
        {step === 'microphone' && <Microphone finish={finish} />}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { height: 12, borderRadius: 6 },
  art: { alignItems: 'center', paddingTop: space.md },
});
