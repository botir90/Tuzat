import {
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/store';
import { loadServerUrl } from '@/config';
import { OfflineBar } from '@/components/OfflineBar';
import { initI18n } from '@/i18n';
import { useLocation } from '@/location/store';
import { setupOnlineHandling } from '@/net/online';
import { listenForNotificationTaps } from '@/push/register';
import { colors } from '@/theme';

// One cache for all server data. Retries once (slow mobile networks) and keeps data 1 minute.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 60_000 },
    mutations: { retry: 0 },
  },
});

// Offline: requests wait and run again when the internet is back; refetch when the app returns.
setupOnlineHandling();

export default function RootLayout() {
  const [ready, setReady] = useState(false);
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
        Promise.allSettled([initI18n(), useAuth.getState().init(), useLocation.getState().load()]),
      )
      .then(() => setReady(true));
  }, []);

  // Tapping a notification opens the matching screen.
  useEffect(() => (ready ? listenForNotificationTaps() : undefined), [ready]);

  // Loading takes a moment; until then the native splash screen stays visible.
  if (!ready || (!fontsLoaded && !fontError)) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <OfflineBar />
    </QueryClientProvider>
  );
}
