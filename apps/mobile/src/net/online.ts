import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Connects React Query to the phone:
 * - offline: requests wait instead of failing; when the internet is back they run again;
 * - the app comes back to the screen: fresh data is loaded.
 * Call once at startup.
 */
export function setupOnlineHandling(): () => void {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      // isInternetReachable is null while unknown: treat as online, so nothing blocks.
      setOnline(Boolean(state.isConnected) && state.isInternetReachable !== false);
    }),
  );
  const sub = AppState.addEventListener('change', (status) => {
    if (Platform.OS !== 'web') focusManager.setFocused(status === 'active');
  });
  return () => sub.remove();
}

/** true while the phone has internet (for the "No internet" bar). */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
  );
}
