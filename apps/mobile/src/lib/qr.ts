import QRCode from 'qrcode';

/** Empty modules around the code (scanners need a quiet border). */
export const QR_QUIET = 2;

/**
 * SVG path of a QR code's dark modules plus its full size in modules (quiet border included).
 * Error correction "M": still scans when the printed card is a bit dirty or creased.
 */
export function qrPath(value: string): { path: string; cells: number } {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' });
  let path = '';
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(x, y)) path += `M${x + QR_QUIET} ${y + QR_QUIET}h1v1h-1z`;
    }
  }
  return { path, cells: modules.size + QR_QUIET * 2 };
}
