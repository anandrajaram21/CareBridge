import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/lib/auth';
import { OnboardingProvider, useOnboarding } from '@/lib/onboarding';
import { SpeechProvider } from '@/lib/speech/speech-context';
import { fonts, palettes, useScheme } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

function navigationTheme(scheme: 'light' | 'dark') {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = palettes[scheme];
  return {
    ...base,
    colors: { ...base.colors, primary: c.primary, background: c.background, card: c.background, text: c.text, border: c.border },
  };
}

function RootStack() {
  const { loading, user } = useAuth();
  const onboarding = useOnboarding();
  const [fontsLoaded, fontError] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const scheme = useScheme();
  const c = palettes[scheme];
  const ready = !loading && !onboarding.loading && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={navigationTheme(scheme)}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontSize: 24, fontFamily: fonts.bold, color: c.text },
          headerStyle: { backgroundColor: c.background },
          headerShadowVisible: false,
          headerTintColor: c.primary,
          headerBackButtonDisplayMode: 'default',
          headerBackTitle: 'Back',
          headerBackTitleStyle: { fontFamily: fonts.semibold, fontSize: 20 },
          contentStyle: { backgroundColor: c.background },
          animation: 'fade_from_bottom',
        }}>
        <Stack.Protected guard={!onboarding.done}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={onboarding.done && !user}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          <Stack.Screen name="sign-up" options={{ title: 'Create account' }} />
        </Stack.Protected>
        <Stack.Protected guard={onboarding.done && !!user}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="request/[id]" options={{ title: 'Your request' }} />
          <Stack.Screen name="write" options={{ title: 'Type your request', presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <OnboardingProvider>
        <SpeechProvider>
          <AuthProvider>
            <RootStack />
          </AuthProvider>
        </SpeechProvider>
      </OnboardingProvider>
    </SafeAreaProvider>
  );
}
