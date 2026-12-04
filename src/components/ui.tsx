import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type Colors, radius, space, TAP_TARGET, type, useColors } from '@/lib/theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const c = useColors();
  const content = <View style={styles.content}>{children}</View>;
  return (
    <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: c.background }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

type TextProps = { children: ReactNode; muted?: boolean; center?: boolean; color?: string };

function makeText(variant: keyof typeof type, role?: 'header') {
  return function StyledText({ children, muted, center, color }: TextProps) {
    const c = useColors();
    return (
      <Text
        accessibilityRole={role}
        style={[type[variant], { color: color ?? (muted ? c.textMuted : c.text) }, center && { textAlign: 'center' }]}>
        {children}
      </Text>
    );
  };
}

export const Title = makeText('title', 'header');
export const Heading = makeText('heading', 'header');
export const Body = makeText('body');
export const BodyStrong = makeText('bodyStrong');
export const Small = makeText('small');

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  hint?: string;
  icon?: ReactNode;
};

export function Button({ label, onPress, variant = 'primary', busy, disabled, hint, icon }: ButtonProps) {
  const c = useColors();
  const palette = buttonPalette(c, variant);
  const inactive = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: inactive ? 0.6 : pressed ? 0.85 : 1 },
      ]}>
      {busy ? <ActivityIndicator color={palette.fg} /> : icon}
      <Text style={[type.bodyStrong, { color: palette.fg }]}>{label}</Text>
    </Pressable>
  );
}

function buttonPalette(c: Colors, variant: NonNullable<ButtonProps['variant']>) {
  switch (variant) {
    case 'primary':
      return { bg: c.primary, fg: c.onPrimary, border: c.primary };
    case 'danger':
      return { bg: c.surface, fg: c.danger, border: c.danger };
    default:
      return { bg: c.surface, fg: c.primary, border: c.primary };
  }
}

type FieldProps = Omit<TextInputProps, 'style'> & { label: string; error?: string | null; password?: boolean };

export function Field({ label, error, password, ...input }: FieldProps) {
  const c = useColors();
  const [hidden, setHidden] = useState(true);
  return (
    <View style={{ gap: space.xs }}>
      <Text style={[type.bodyStrong, { color: c.text }]} nativeID={`${label}-label`}>
        {label}
      </Text>
      <View style={[styles.field, { backgroundColor: c.surface, borderColor: error ? c.danger : c.border }]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityLabelledBy={`${label}-label`}
          placeholderTextColor={c.textMuted}
          secureTextEntry={password && hidden}
          style={[type.body, styles.input, { color: c.text }]}
          {...input}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden(!hidden)}
            style={styles.reveal}>
            <Text style={[type.bodyStrong, { color: c.primary }]}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        )}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[type.small, { color: c.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

type NoticeTone = 'info' | 'warning' | 'danger' | 'success';

export function Notice({ tone = 'info', children, style }: { tone?: NoticeTone; children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  const colors = {
    info: { bg: c.surfaceMuted, fg: c.text },
    warning: { bg: c.warningBg, fg: c.warning },
    danger: { bg: c.dangerBg, fg: c.danger },
    success: { bg: c.successBg, fg: c.success },
  }[tone];
  return (
    <View accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: colors.bg }, style]}>
      {typeof children === 'string' ? <Text style={[type.body, { color: colors.fg }]}>{children}</Text> : children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const c = useColors();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  content: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', padding: space.lg, gap: space.lg },
  button: {
    minHeight: TAP_TARGET,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  field: { minHeight: TAP_TARGET, borderWidth: 2, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.sm, minHeight: TAP_TARGET - 4 },
  reveal: { minHeight: TAP_TARGET - 4, justifyContent: 'center', paddingHorizontal: space.md },
  notice: { borderRadius: radius.md, padding: space.md, gap: space.xs },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, gap: space.sm },
});
