import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const API_PORT = 3000;
const SERVER_KEY = 'testServerUrl';

/**
 * Test APKs (EAS "preview") can change the server address in Settings, because the
 * laptop's hotspot IP changes. Store builds never show this.
 */
export const SERVER_SETTING_ENABLED = process.env.EXPO_PUBLIC_SERVER_SETTING === '1';

/**
 * Where the API lives.
 * 1. Test APK: an address typed in Settings wins.
 * 2. EXPO_PUBLIC_API_URL (set per build in eas.json).
 * 3. In development we reuse the laptop IP that Expo Go already connected to,
 *    so it keeps working when the hotspot IP changes.
 */
function defaultApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  const hostUri = Constants.expoConfig?.hostUri; // e.g. "10.163.204.216:8081"
  const host = hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:${API_PORT}`;
}

let apiUrl = defaultApiUrl();

export const getApiUrl = () => apiUrl;
export const getDefaultApiUrl = defaultApiUrl;

/** "10.21.103.216" or "http://10.21.103.216:3000" → "http://10.21.103.216:3000". */
export function normalizeServerUrl(input: string): string | null {
  const text = input.trim().replace(/\/+$/, '');
  if (!text) return null;
  const withScheme = /^https?:\/\//.test(text) ? text : `http://${text}`;
  const match = /^(https?):\/\/([A-Za-z0-9.-]+)(?::(\d{2,5}))?$/.exec(withScheme);
  if (!match) return null;
  const [, scheme, host, port] = match;
  return `${scheme}://${host}${port ? `:${port}` : scheme === 'http' ? `:${API_PORT}` : ''}`;
}

/** Loads the address saved in Settings (test APKs only). Called once at startup. */
export async function loadServerUrl(): Promise<void> {
  if (!SERVER_SETTING_ENABLED) return;
  try {
    const saved = await AsyncStorage.getItem(SERVER_KEY);
    if (saved) apiUrl = saved;
  } catch {
    // Keep the default.
  }
}

/** Saves a new server address (null = back to the default). */
export async function saveServerUrl(url: string | null): Promise<void> {
  apiUrl = url ?? defaultApiUrl();
  if (url) await AsyncStorage.setItem(SERVER_KEY, url);
  else await AsyncStorage.removeItem(SERVER_KEY);
}

/** Give up on a request after this many milliseconds (slow 3G still fits). */
export const REQUEST_TIMEOUT_MS = 20_000;
