import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('react-native', () => ({ AccessibilityInfo: {} }));
const { chooseVariant } = await import('./variant');

describe('chooseVariant', () => {
  it('shows the full animation only on the very first launch', () => {
    expect(chooseVariant(false, false)).toBe('full');
    expect(chooseVariant(true, false)).toBe('short');
  });
  it('always shows the short one when "reduce motion" is on', () => {
    expect(chooseVariant(false, true)).toBe('short');
  });
});
