import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { qrPath } from '@/lib/qr';
import { colors } from '@/theme';

interface QrCodeProps {
  value: string;
  size: number;
}

/** A QR code drawn with react-native-svg (works in Expo Go, no native QR library). */
export function QrCode({ value, size }: QrCodeProps) {
  const { path, cells } = useMemo(() => qrPath(value), [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${cells} ${cells}`}>
      <Rect width={cells} height={cells} fill={colors.surface} />
      <Path d={path} fill={colors.text} />
    </Svg>
  );
}
