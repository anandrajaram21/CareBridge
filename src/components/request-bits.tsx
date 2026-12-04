import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, BodyStrong, Button, Card, Notice, Small } from './ui';

import { radius, space, TAP_TARGET, type, useColors } from '@/lib/theme';
import {
  type Category,
  CATEGORY_LABELS,
  EMERGENCY_NUMBER,
  type HelpRequest,
  type RequestStatus,
  STATUS_LABELS,
  URGENCY_LABELS,
} from '@/shared/requests';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const CATEGORY_ICONS: Record<Category, IconName> = {
  food: 'food-apple',
  medicine: 'pill',
  transportation: 'car',
  household: 'home-variant',
  hygiene: 'shower-head',
  other: 'hand-heart',
  unclassified: 'help-circle-outline',
};

export function CategoryIcon({ category, size = 32 }: { category: Category; size?: number }) {
  const c = useColors();
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[styles.iconWrap, { width: size + 24, height: size + 24, backgroundColor: c.surfaceMuted }]}>
      <MaterialCommunityIcons name={CATEGORY_ICONS[category]} size={size} color={c.primary} />
    </View>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  const c = useColors();
  const tone = {
    open: { bg: c.warningBg, fg: c.warning, icon: 'clock-outline' as const },
    fulfilled: { bg: c.successBg, fg: c.success, icon: 'check-circle' as const },
    cancelled: { bg: c.surfaceMuted, fg: c.textMuted, icon: 'close-circle-outline' as const },
  }[status];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg }]}>
      <MaterialCommunityIcons name={tone.icon} size={20} color={tone.fg} />
      <Text style={[type.small, { color: tone.fg, fontWeight: '700' }]}>{STATUS_LABELS[status]}</Text>
    </View>
  );
}

export function formatWhen(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return `Today, ${time}`;
  return `${date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}

export function RequestCard({ request }: { request: HelpRequest }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/request/[id]', params: { id: request.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${CATEGORY_LABELS[request.category]}. ${request.text}. ${STATUS_LABELS[request.status]}. ${formatWhen(request.createdAt)}`}
      accessibilityHint="Opens the request"
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.surface, borderColor: request.emergency ? c.danger : c.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={styles.row}>
        <CategoryIcon category={request.category} size={28} />
        <View style={{ flex: 1, gap: 2 }}>
          <BodyStrong>{CATEGORY_LABELS[request.category]}</BodyStrong>
          <Small muted>{formatWhen(request.createdAt)}</Small>
        </View>
      </View>
      <Text numberOfLines={3} style={[type.body, { color: c.text }]}>
        {request.text}
      </Text>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <StatusBadge status={request.status} />
        <MaterialCommunityIcons name="chevron-right" size={32} color={c.textMuted} />
      </View>
      </Pressable>
  );
}

export function EmergencyBanner() {
  const c = useColors();
  return (
    <Notice tone="danger">
      <Text style={[type.bodyStrong, { color: c.danger }]}>This sounds like an emergency.</Text>
      <Text style={[type.body, { color: c.danger }]}>Call {EMERGENCY_NUMBER} now. Don&apos;t wait for a volunteer.</Text>
      <Button
        label={`Call ${EMERGENCY_NUMBER}`}
        variant="danger"
        onPress={() => void Linking.openURL(`tel:${EMERGENCY_NUMBER}`)}
        icon={<MaterialCommunityIcons name="phone" size={26} color={c.danger} />}
      />
    </Notice>
  );
}

/** The full request: what was understood, how it was sorted, and its status. */
export function RequestSummary({ request }: { request: HelpRequest }) {
  return (
    <View style={{ gap: space.md }}>
      {request.emergency && <EmergencyBanner />}
      <Card>
        <View style={styles.row}>
          <CategoryIcon category={request.category} />
          <View style={{ flex: 1, gap: 2 }}>
            <BodyStrong>{CATEGORY_LABELS[request.category]}</BodyStrong>
            {request.urgency && <Small muted>Needed: {URGENCY_LABELS[request.urgency]}</Small>}
          </View>
        </View>
        <Body>{request.text}</Body>
        {request.transcript && (
          <View style={{ gap: 2 }}>
            <Small muted>You said{request.languageName ? ` (${request.languageName})` : ''}:</Small>
            <Body>{request.transcript}</Body>
          </View>
        )}
        <StatusBadge status={request.status} />
      </Card>
      {request.classificationNote && <Notice tone="warning">{request.classificationNote}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  card: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg, gap: space.sm, minHeight: TAP_TARGET },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
