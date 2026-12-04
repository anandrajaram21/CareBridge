import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { Body, BodyStrong, Button, Card, Heading, Screen, Small } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { WHISPER_MODEL } from '@/lib/speech/model';
import { useSpeech } from '@/lib/speech/speech-context';
import { fonts, radius, space, useColors } from '@/lib/theme';

export default function Account() {
  const c = useColors();
  const { user, signOut } = useAuth();
  const { supported, model } = useSpeech();
  const initial = user?.name.trim().charAt(0).toUpperCase() ?? '?';
  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={[styles.avatar, { backgroundColor: c.primarySoft }]} accessible={false}>
            <Text style={{ fontFamily: fonts.extrabold, fontSize: 30, color: c.primary }}>{initial}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Small muted>Signed in as</Small>
            <BodyStrong>{user?.name}</BodyStrong>
          </View>
        </View>
        <Body>{user?.email}</Body>
        {user?.phone ? <Body>{user.phone}</Body> : null}
      </Card>

      {supported && (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <MaterialCommunityIcons
              name={model.status === 'ready' ? 'check-circle' : 'progress-download'}
              size={30}
              color={model.status === 'ready' ? c.sage : c.textMuted}
            />
            <Heading>Voice</Heading>
          </View>
          <Body muted>
            {model.status === 'ready'
              ? 'Your voice is understood on this phone. Recordings are never uploaded.'
              : 'Voice is not set up yet. You can download it on the Ask for help screen.'}
          </Body>
          <Small muted>{WHISPER_MODEL.name}</Small>
        </Card>
      )}

      <Body muted>
        Text too small? CareBridge follows your phone&apos;s text size. You can make it bigger in your phone&apos;s
        settings under Display or Accessibility.
      </Body>
      <View style={{ flex: 1 }} />
      <Button
        label="Sign out"
        variant="danger"
        onPress={() => void signOut()}
        icon={(color) => <MaterialCommunityIcons name="logout" size={26} color={color} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 64, height: 64, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
