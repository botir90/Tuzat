import { describe, expect, it } from 'vitest';
import { QR_QUIET, qrPath } from './qr';

describe('qrPath', () => {
  const url = 'http://192.168.1.5:3000/m/cmabc123def456ghi789jkl0';

  it('draws a square code with a quiet border', () => {
    const { path, cells } = qrPath(url);
    expect(path.length).toBeGreaterThan(100);
    // QR sizes are 21, 25, 29... modules (+ border on both sides).
    expect((cells - QR_QUIET * 2 - 21) % 4).toBe(0);
    expect(path).not.toMatch(/M[01] /); // nothing drawn inside the border
  });

  it('is stable for the same link and differs for another', () => {
    expect(qrPath(url).path).toBe(qrPath(url).path);
    expect(qrPath(`${url}x`).path).not.toBe(qrPath(url).path);
  });
});
