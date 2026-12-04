import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import { fonts, useColors } from '@/lib/theme';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

function icon(name: IconName, focusedName: IconName) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <MaterialCommunityIcons name={focused ? focusedName : name} size={32} color={color as string} />;
  };
}

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerTitleStyle: { fontSize: 24, fontFamily: fonts.bold, color: c.text },
        headerStyle: { backgroundColor: c.background },
        headerShadowVisible: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, height: 100, paddingTop: 10 },
        tabBarLabelStyle: { fontSize: 17, fontFamily: fonts.bold },
        sceneStyle: { backgroundColor: c.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Ask for help', tabBarIcon: icon('microphone-outline', 'microphone') }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'My requests', tabBarIcon: icon('clipboard-text-outline', 'clipboard-text') }}
      />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('account-circle-outline', 'account-circle') }} />
    </Tabs>
  );
}
