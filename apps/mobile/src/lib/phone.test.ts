import { describe, expect, it } from 'vitest';
import { maskPhone } from './phone';

describe('maskPhone', () => {
  it('shows only the last two digits', () => {
    expect(maskPhone('+998901234567')).toBe('+998 •• ••• •• 67');
  });
});
