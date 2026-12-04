import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import { type, useColors } from '@/lib/theme';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

function icon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <MaterialCommunityIcons name={name} size={32} color={color as string} />;
  };
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerTitleStyle: { fontSize: type.heading.fontSize, fontWeight: '700', color: c.text },
        headerStyle: { backgroundColor: c.surface },
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, height: 96, paddingTop: 8 },
        tabBarLabelStyle: { fontSize: 17, fontWeight: '600' },
        sceneStyle: { backgroundColor: c.background },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Ask for help', tabBarIcon: icon('microphone') }} />
      <Tabs.Screen name="history" options={{ title: 'My requests', tabBarIcon: icon('format-list-bulleted') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('account-circle') }} />
    </Tabs>
  );
}
