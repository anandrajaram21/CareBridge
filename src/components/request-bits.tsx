import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryArt } from './illustrations';
import { Body, BodyStrong, Button, Card, Notice, Small } from './ui';

import { cardShadow, fonts, radius, space, TAP_TARGET, type, useColors, useScheme } from '@/lib/theme';
import { CATEGORY_LABELS, EMERGENCY_NUMBER, type HelpRequest, URGENCY_LABELS } from '@/shared/requests';

export function formatWhen(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return `Today, ${time}`;
  return `${date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}

/**
 * Sent → Seen → Done. There is no helper app yet, so "Seen" is reached together with "Done"; a
 * cancelled request shows "Cancelled" instead.
 */
export function timelineSteps(request: Pick<HelpRequest, 'status'>) {
  const done = request.status === 'fulfilled';
  return [
    { label: 'Sent', reached: true },
    { label: 'Seen', reached: done },
    { label: 'Done', reached: done },
  ];
}

export function StatusTimeline({ request }: { request: HelpRequest }) {
  const c = useColors();
  if (request.status === 'cancelled') {
    return (
      <View style={[styles.pill, { backgroundColor: c.surfaceMuted }]}>
        <MaterialCommunityIcons name="close-circle-outline" size={22} color={c.textMuted} />
        <Text style={[type.small, { color: c.textMuted, fontFamily: fonts.bold }]}>Cancelled</Text>
      </View>
    );
  }
  const steps = timelineSteps(request);
  const summary =
    request.status === 'fulfilled' ? 'Done. You got the help you needed.' : 'Sent. Waiting for a helper to see it.';
  return (
    <View accessible accessibilityLabel={`Progress: ${summary}`} style={styles.timeline}>
      {steps.map((step, i) => (
        <View key={step.label} style={styles.timelineStep}>
          <View style={styles.timelineTrack}>
            <View style={[styles.line, { backgroundColor: i === 0 ? 'transparent' : step.reached ? c.sage : c.border }]} />
            <View
              style={[
                styles.node,
                { backgroundColor: step.reached ? c.sage : c.surface, borderColor: step.reached ? c.sage : c.fieldBorder },
              ]}>
              {step.reached && <MaterialCommunityIcons name="check" size={18} color={c.surface} />}
            </View>
            <View
              style={[
                styles.line,
                { backgroundColor: i === steps.length - 1 ? 'transparent' : steps[i + 1]?.reached ? c.sage : c.border },
              ]}
            />
          </View>
          <Text
            style={[type.small, { color: step.reached ? c.sage : c.textMuted, fontFamily: step.reached ? fonts.bold : fonts.semibold }]}>
            {step.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

function YouSaid({ request, lines }: { request: HelpRequest; lines?: number }) {
  const c = useColors();
  if (!request.transcript) return null;
  return (
    <View style={[styles.quote, { backgroundColor: c.surfaceMuted, borderLeftColor: c.sage }]}>
      <Small muted>You said{request.languageName ? ` (${request.languageName})` : ''}</Small>
      <Text numberOfLines={lines} style={[type.body, { color: c.text }]}>
        {request.transcript}
      </Text>
    </View>
  );
}

export function RequestCard({ request }: { request: HelpRequest }) {
  const c = useColors();
  const scheme = useScheme();
  const status = { open: 'Waiting for a helper', fulfilled: 'Done', cancelled: 'Cancelled' }[request.status];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/request/[id]', params: { id: request.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${CATEGORY_LABELS[request.category]}. ${request.text}. ${status}. ${formatWhen(request.createdAt)}`}
      accessibilityHint="Opens the request"
      style={({ pressed }) => [
        styles.card,
        cardShadow(scheme),
        {
          backgroundColor: c.surface,
          borderColor: request.emergency ? c.danger : c.border,
          borderWidth: request.emergency ? 2 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}>
      <View style={styles.row}>
        <CategoryArt category={request.category} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <BodyStrong>{CATEGORY_LABELS[request.category]}</BodyStrong>
          <Small muted>{formatWhen(request.createdAt)}</Small>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={32} color={c.textMuted} />
      </View>
      <Text numberOfLines={3} style={[type.body, { color: c.text }]}>
        {request.text}
      </Text>
      <YouSaid request={request} lines={2} />
      <StatusTimeline request={request} />
    </Pressable>
  );
}

export function EmergencyBanner() {
  const c = useColors();
  return (
    <Notice tone="danger">
      <Text style={[type.bodyStrong, { color: c.danger }]}>This sounds like an emergency.</Text>
      <Text style={[type.body, { color: c.danger }]}>Call {EMERGENCY_NUMBER} now. Don&apos;t wait for a helper.</Text>
      <Button
        label={`Call ${EMERGENCY_NUMBER}`}
        variant="danger"
        onPress={() => void Linking.openURL(`tel:${EMERGENCY_NUMBER}`)}
        icon={(color) => <MaterialCommunityIcons name="phone" size={26} color={color} />}
      />
    </Notice>
  );
}

/** The full request: what was understood, how it was sorted, and its progress. */
export function RequestSummary({ request }: { request: HelpRequest }) {
  const c = useColors();
  return (
    <View style={{ gap: space.md }}>
      {request.emergency && <EmergencyBanner />}
      <Card>
        <View style={styles.row}>
          <CategoryArt category={request.category} size={80} />
          <View style={{ flex: 1, gap: 2 }}>
            <BodyStrong>{CATEGORY_LABELS[request.category]}</BodyStrong>
            {request.urgency && <Small muted>Needed: {URGENCY_LABELS[request.urgency]}</Small>}
          </View>
        </View>
        <Body>{request.text}</Body>
        <YouSaid request={request} />
        <View style={{ height: 1, backgroundColor: c.border, marginVertical: space.xs }} />
        <StatusTimeline request={request} />
      </Card>
      {request.classificationNote && <Notice tone="warning">{request.classificationNote}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md, minHeight: TAP_TARGET },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  quote: { borderRadius: radius.md, borderLeftWidth: 5, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2 },
  timeline: { flexDirection: 'row' },
  timelineStep: { flex: 1, alignItems: 'center', gap: 4 },
  timelineTrack: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  line: { flex: 1, height: 4, borderRadius: 2 },
  node: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
