import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';

import { formatWhen, RequestSummary } from '@/components/request-bits';
import { Button, Notice, Screen, Small } from '@/components/ui';
import { api } from '@/lib/api';
import { type, useColors } from '@/lib/theme';
import type { HelpRequest, RequestStatus } from '@/shared/requests';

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
      {error && <Notice tone="danger">{error}</Notice>}
      {!request && !error && <ActivityIndicator size="large" accessibilityLabel="Loading" />}
      {request && (
        <>
          {sent === '1' && (
            <Notice tone="success">
              <Text style={[type.bodyStrong, { color: c.success }]}>Your request was sent.</Text>
              <Text style={[type.body, { color: c.success }]}>A volunteer will see it. You can check on it under My requests.</Text>
            </Notice>
          )}
          <Small muted>Sent {formatWhen(request.createdAt)}</Small>
          <RequestSummary request={request} />
          {request.status === 'open' ? (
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
        </>
      )}
    </Screen>
  );
}
