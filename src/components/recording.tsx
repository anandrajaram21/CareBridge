import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { cardShadow, fonts, radius, space, type, useColors, useScheme } from '@/lib/theme';

const SIZE = 232;

function Ring({ active, delay, color }: { active: boolean; delay: number; color: string }) {
  const progress = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  useEffect(() => {
    if (active && !reduceMotion) {
      const timer = setTimeout(() => {
        progress.value = 0;
        progress.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
      }, delay);
      return () => {
        clearTimeout(timer);
        cancelAnimation(progress);
        progress.value = 0;
      };
    }
    cancelAnimation(progress);
    progress.value = withTiming(0);
  }, [active, delay, progress, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: active ? 0.45 * (1 - progress.value) : 0,
    transform: [{ scale: 1 + progress.value * 0.32 }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: color, backgroundColor: color }, style]} />;
}

type RecordButtonProps = {
  recording: boolean;
  busy: boolean;
  disabled?: boolean;
  /** 0–1, from the recorder's metering. Makes the button "breathe" with the voice. */
  level: number;
  onPress: () => void;
};

/** The big round button: tap to speak, tap again to finish. Pulses while it listens. */
export function RecordButton({ recording, busy, disabled, level, onPress }: RecordButtonProps) {
  const c = useColors();
  const scheme = useScheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withSpring(recording && !reduceMotion ? 1 + level * 0.06 : 1, { damping: 14, stiffness: 180 });
  }, [recording, level, scale, reduceMotion]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const bg = recording ? c.record : c.primary;
  const fg = recording ? c.onRecord : c.onPrimary;
  const inactive = busy || disabled;
  return (
    <View style={styles.wrap}>
      <Ring active={recording} delay={0} color={c.record} />
      <Ring active={recording} delay={900} color={c.record} />
      <Animated.View style={animated}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? 'Stop recording and send' : 'Start recording your request'}
          accessibilityHint={recording ? undefined : 'Speak after tapping. Tap again when you are finished.'}
          accessibilityState={{ busy, disabled: !!inactive }}
          disabled={inactive}
          onPress={onPress}
          style={({ pressed }) => [
            styles.button,
            cardShadow(scheme),
            {
              backgroundColor: bg,
              borderColor: recording ? c.record : c.primarySoft,
              opacity: disabled ? 0.45 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}>
          {busy ? (
            <ActivityIndicator size="large" color={fg} />
          ) : (
            <MaterialCommunityIcons name={recording ? 'stop-circle-outline' : 'microphone'} size={92} color={fg} />
          )}
          <Text style={[type.heading, { color: fg, fontFamily: fonts.extrabold }]}>
            {busy ? 'One moment' : recording ? 'Tap to finish' : 'Tap to speak'}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

/** Live level meter: one bar per recent metering sample, newest on the right. */
export function LevelMeter({ levels }: { levels: number[] }) {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityLabel="Sound level"
      accessibilityHint="Moves when CareBridge can hear you"
      style={styles.meter}>
      {levels.map((level, i) => (
        <View
          key={i}
          style={{
            width: 7,
            borderRadius: 4,
            height: 8 + level * 52,
            backgroundColor: i > levels.length - 4 ? c.record : c.sage,
            opacity: 0.35 + 0.65 * ((i + 1) / levels.length),
          }}
        />
      ))}
    </View>
  );
}

/** dBFS from the recorder → 0–1, with -55 dB as silence. */
export function levelFromMetering(db: number | undefined): number {
  if (db === undefined || !Number.isFinite(db)) return 0;
  return Math.max(0, Math.min(1, (db + 55) / 50));
}

export type FlowStage = 'listening' | 'understanding' | 'sending';
const STAGES: { key: FlowStage; label: string }[] = [
  { key: 'listening', label: 'Listening' },
  { key: 'understanding', label: 'Understanding' },
  { key: 'sending', label: 'Sending' },
];

/** "Listening → Understanding → Sending", with the current stage highlighted. */
export function StageSteps({ stage }: { stage: FlowStage }) {
  const c = useColors();
  const current = STAGES.findIndex((s) => s.key === stage);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${STAGES[current]?.label}. Step ${current + 1} of 3`}
      style={styles.stages}>
      {STAGES.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <View key={s.key} style={styles.stage}>
            <View
              style={[
                styles.stageDot,
                {
                  backgroundColor: done ? c.sage : now ? c.primary : c.surfaceMuted,
                  borderColor: done ? c.sage : now ? c.primary : c.border,
                },
              ]}>
              {done ? (
                <MaterialCommunityIcons name="check" size={20} color={c.surface} />
              ) : (
                <Text style={[type.small, { color: now ? c.onPrimary : c.textMuted, fontFamily: fonts.bold }]}>{i + 1}</Text>
              )}
            </View>
            <Text
              style={[
                type.small,
                { color: now ? c.text : c.textMuted, fontFamily: now ? fonts.extrabold : fonts.semibold },
              ]}>
              {s.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE + 60, height: SIZE + 60, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 2 },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  meter: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  stages: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  stage: { flex: 1, alignItems: 'center', gap: space.xs },
  stageDot: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
