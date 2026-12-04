import { Body, BodyStrong, Button, Card, Screen, Small } from '@/components/ui';
import { useAuth } from '@/lib/auth';

export default function Account() {
  const { user, signOut } = useAuth();
  return (
    <Screen>
      <Card>
        <Small muted>Signed in as</Small>
        <BodyStrong>{user?.name}</BodyStrong>
        <Body>{user?.email}</Body>
        {user?.phone ? <Body>{user.phone}</Body> : null}
      </Card>
      <Body muted>
        Text too small? CareBridge follows your phone&apos;s text size. You can make it bigger in your phone&apos;s
        settings under Display or Accessibility.
      </Body>
      <Button label="Sign out" variant="danger" onPress={() => void signOut()} />
    </Screen>
  );
}
