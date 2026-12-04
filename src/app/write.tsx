import { router } from 'expo-router';
import { useState } from 'react';

import { Body, Button, Field, Notice, Screen } from '@/components/ui';
import { api } from '@/lib/api';

export default function WriteRequest() {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const { request } = await api.createTextRequest(text);
      router.replace({ pathname: '/request/[id]', params: { id: request.id } });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Body muted>Write what you need in English, for example &quot;Please bring my diabetes tablets today&quot;.</Body>
      <Field
        label="What do you need?"
        value={text}
        onChangeText={setText}
        multiline
        numberOfLines={5}
        textAlignVertical="top"
        autoFocus
      />
      {error && <Notice tone="danger">{error}</Notice>}
      <Button label="Send request" onPress={submit} busy={busy} disabled={text.trim().length < 3} />
    </Screen>
  );
}
