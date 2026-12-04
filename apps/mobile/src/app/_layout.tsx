import {
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { APP_NAME } from '@usta/shared';
import { useAuth } from '@/auth/store';
import { loadServerUrl } from '@/config';
import { OfflineBar } from '@/components/OfflineBar';
import SplashAnimation from '@/components/SplashAnimation';
import { initI18n } from '@/i18n';
import { useLocation } from '@/location/store';
import { setupOnlineHandling } from '@/net/online';
import { listenForNotificationTaps } from '@/push/register';
import { loadSplashVariant, markSplashSeen, type SplashVariant } from '@/splash/variant';
import { colors, fonts } from '@/theme';

// One cache for all server data. Retries once (slow mobile networks) and keeps data 1 minute.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 60_000 },
    mutations: { retry: 0 },
  },
});

// Keep the native splash (black, brand logo) until fonts and saved data are loaded.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Offline: requests wait and run again when the internet is back; refetch when the app returns.
setupOnlineHandling();

export default function RootLayout() {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  /** null = not decided yet; 'done' = the animation finished and is gone. */
  const [splash, setSplash] = useState<SplashVariant | 'done' | null>(null);
  // Inter (design/DESIGN.md). If a font fails to load, the system font is used instead.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  useEffect(() => {
    // allSettled: show the app even if something failed (defaults are used then).
    // The server address first (test APKs), then everything that talks to the server.
    void loadServerUrl()
      .then(() =>
        Promise.allSettled([
          initI18n(),
          useAuth.getState().init(),
          useLocation.getState().load(),
          loadSplashVariant().then(setSplash),
        ]),
      )
      .then(() => setReady(true));
  }, []);

  // Tapping a notification opens the matching screen.
  useEffect(() => (ready ? listenForNotificationTaps() : undefined), [ready]);

  const loaded = ready && (fontsLoaded || Boolean(fontError));

  // Everything is loaded: swap the native splash for the animated one (drawn on top).
  useEffect(() => {
    if (loaded) void SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded]);

  // Ended or skipped by a tap. After the full one, later launches show the short one.
  const finishSplash = useCallback(() => {
    if (splash === 'full') void markSplashSeen();
    setSplash('done');
  }, [splash]);

  // Until then the native splash screen stays visible.
  if (!loaded) return null;
  const showSplash = splash !== null && splash !== 'done';

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style={showSplash ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <OfflineBar />
      {showSplash ? (
        <SplashAnimation
          variant={splash}
          onFinish={finishSplash}
          wordmarkFont={fonts.extrabold}
          sloganFont={fonts.semibold}
          slogan={t('welcome.tagline')}
          label={APP_NAME}
        />
      ) : null}
    </QueryClientProvider>
  );
}
