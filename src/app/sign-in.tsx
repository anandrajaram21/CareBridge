import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { WelcomeArt } from '@/components/illustrations';
import { Body, Button, Display, Field, Notice, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { space } from '@/lib/theme';

export default function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await signIn({ email, password });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={['top', 'left', 'right']}>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <WelcomeArt size={150} />
        <Display center>CareBridge</Display>
        <Body muted center>
          Ask for help with food, medicine, getting about and more, just by speaking.
        </Body>
      </View>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        returnKeyType="next"
      />
      <Field
        label="Password"
        password
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {error && <Notice tone="danger">{error}</Notice>}
      <Button label="Sign in" onPress={submit} busy={busy} />
      <Link href="/sign-up" asChild>
        <Button label="Create a new account" variant="secondary" onPress={() => undefined} />
      </Link>
    </Screen>
  );
}
