import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { RequestCard } from '@/components/request-bits';
import { Body, Button, Heading, Notice } from '@/components/ui';
import { api } from '@/lib/api';
import { space, useColors } from '@/lib/theme';
import type { HelpRequest } from '@/shared/requests';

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
      contentContainerStyle={{ padding: space.lg, gap: space.md, maxWidth: 640, width: '100%', alignSelf: 'center' }}
      refreshControl={
        <RefreshControl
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
          <Body>{error}</Body>
          <Button label="Try again" variant="secondary" onPress={() => void load()} />
        </Notice>
      )}
      {requests && requests.length === 0 && (
        <Notice>You haven&apos;t asked for help yet. Go to &quot;Ask for help&quot; and tap the big button to speak.</Notice>
      )}
      {open.length > 0 && <Heading>Waiting for help</Heading>}
      {open.map((r) => (
        <RequestCard key={r.id} request={r} />
      ))}
      {closed.length > 0 && (
        <View style={{ marginTop: space.md }}>
          <Heading>Earlier</Heading>
        </View>
      )}
      {closed.map((r) => (
        <RequestCard key={r.id} request={r} />
      ))}
    </ScrollView>
  );
}
