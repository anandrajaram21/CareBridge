import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { WelcomeArt } from '@/components/illustrations';
import { RequestCard } from '@/components/request-bits';
import { Body, Button, Card, Heading, Notice } from '@/components/ui';
import { api } from '@/lib/api';
import { space, useColors } from '@/lib/theme';
import type { HelpRequest } from '@/shared/requests';

function Section({ title, requests, offset }: { title: string; requests: HelpRequest[]; offset: number }) {
  if (requests.length === 0) return null;
  return (
    <View style={{ gap: space.md }}>
      <Heading>{title}</Heading>
      {requests.map((r, i) => (
        <Animated.View key={r.id} entering={FadeInDown.delay(Math.min(offset + i, 6) * 60).duration(320)}>
          <RequestCard request={r} />
        </Animated.View>
      ))}
    </View>
  );
}

export default function History() {
  const c = useColors();
  const [requests, setRequests] = useState<HelpRequest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { requests: list } = await api.listRequests();
      setRequests(list);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const open = requests?.filter((r) => r.status === 'open') ?? [];
  const closed = requests?.filter((r) => r.status !== 'open') ?? [];

  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, gap: space.xl, maxWidth: 640, width: '100%', alignSelf: 'center' }}
      refreshControl={
        <RefreshControl
          tintColor={c.primary}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }>
      {error && (
        <Notice tone="danger">
          <Body color={c.danger}>{error}</Body>
          <Button label="Try again" variant="secondary" onPress={() => void load()} />
        </Notice>
      )}
      {!requests && !error && <ActivityIndicator size="large" color={c.primary} accessibilityLabel="Loading" />}
      {requests && requests.length === 0 && (
        <Card style={{ alignItems: 'center', gap: space.md }}>
          <WelcomeArt size={160} />
          <Heading>Nothing here yet</Heading>
          <Body muted center>
            When you ask for help, your requests appear here so you can see how they&apos;re going.
          </Body>
          <Link href="/" asChild>
            <Button label="Ask for help" onPress={() => undefined} />
          </Link>
        </Card>
      )}
      <Section title="Waiting for help" requests={open} offset={0} />
      <Section title="Earlier" requests={closed} offset={open.length} />
    </ScrollView>
  );
}
