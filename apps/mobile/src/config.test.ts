import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('expo-constants', () => ({ default: { expoConfig: {} } }));
const { normalizeServerUrl } = await import('./config');

describe('normalizeServerUrl', () => {
  it('accepts a bare IP and adds http and the API port', () => {
    expect(normalizeServerUrl(' 10.21.103.216 ')).toBe('http://10.21.103.216:3000');
  });
  it('keeps a given port and https', () => {
    expect(normalizeServerUrl('http://10.0.0.5:4000/')).toBe('http://10.0.0.5:4000');
    expect(normalizeServerUrl('https://api.tuzat.uz')).toBe('https://api.tuzat.uz');
  });
  it('rejects nonsense', () => {
    expect(normalizeServerUrl('')).toBeNull();
    expect(normalizeServerUrl('ftp://x')).toBeNull();
    expect(normalizeServerUrl('10.0.0.5/abc')).toBeNull();
  });
});
