import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { SentArt } from '@/components/illustrations';
import { formatWhen, RequestSummary } from '@/components/request-bits';
import { Body, Button, Notice, Screen, Small, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { space, useColors } from '@/lib/theme';
import type { HelpRequest, RequestStatus } from '@/shared/requests';

function SentHero() {
  return (
    <View style={{ alignItems: 'center', gap: space.sm }} accessibilityLiveRegion="polite">
      <Animated.View entering={ZoomIn.springify().damping(12)}>
        <SentArt size={170} />
      </Animated.View>
      <Title center>Your request is on its way</Title>
      <Body muted center>
        A helper will see it soon. You can check how it&apos;s going any time under My requests.
      </Body>
    </View>
  );
}

export default function RequestDetail() {
  const c = useColors();
  const { id, sent } = useLocalSearchParams<{ id: string; sent?: string }>();
  const [request, setRequest] = useState<HelpRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<RequestStatus | null>(null);

  useEffect(() => {
    api
      .getRequest(id)
      .then(({ request: r }) => setRequest(r))
      .catch((e: Error) => setError(e.message));
  }, [id]);

  async function update(status: RequestStatus) {
    setBusy(status);
    try {
      setRequest((await api.setStatus(id, status)).request);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      {sent === '1' && <SentHero />}
      {error && <Notice tone="danger">{error}</Notice>}
      {!request && !error && <ActivityIndicator size="large" color={c.primary} accessibilityLabel="Loading" />}
      {request && (
        <Animated.View entering={FadeIn.duration(300)} style={{ gap: space.lg }}>
          {sent !== '1' && <Small muted>Sent {formatWhen(request.createdAt)}</Small>}
          <RequestSummary request={request} />
          {sent === '1' ? (
            <Button label="Done" onPress={() => router.back()} />
          ) : request.status === 'open' ? (
            <>
              <Button label="I got the help I needed" busy={busy === 'fulfilled'} onPress={() => void update('fulfilled')} />
              <Button
                label="Cancel this request"
                variant="danger"
                busy={busy === 'cancelled'}
                onPress={() => void update('cancelled')}
              />
            </>
          ) : (
            <Button label="I still need help" variant="secondary" busy={busy === 'open'} onPress={() => void update('open')} />
          )}
        </Animated.View>
      )}
    </Screen>
  );
}
