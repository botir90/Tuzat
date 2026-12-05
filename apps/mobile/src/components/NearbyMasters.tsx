import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useNearbyMasters } from '@/api/catalog';
import { useLocalized } from '@/i18n/useLocalized';
import { colors, fonts, radius, spacing } from '@/theme';
import { AppText } from './AppText';

/**
 * "Hozir Urganch tumanida 12 ta usta ishda". Real numbers only: the server sends null below
 * 3 masters, and while loading or on an error the block is simply not shown (it is extra
 * information, the rest of the home screen works without it).
 */
export function NearbyMasters({ districtId }: { districtId: string | null }) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const { data } = useNearbyMasters(districtId);
  if (!data || data.count === null) return null;
  const text = t('nearby.text', { district: localized(data.district.name), count: data.count });
  return (
    <View style={styles.row} accessible accessibilityLabel={text}>
      <LiveDot />
      <AppText variant="caption" color="primary" style={styles.text} numberOfLines={2}>
        {text}
      </AppText>
    </View>
  );
}

/** A green dot with a soft pulsing ring ("live"). Still when the phone asks for less motion. */
function LiveDot() {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.out(Easing.ease) }),
      -1,
    );
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 1.4 }],
  }));
  return (
    <View style={styles.dotBox}>
      <Animated.View style={[styles.ring, ring]} />
      <View style={styles.dot} />
    </View>
  );
}

const DOT = 10;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    minHeight: 36,
  },
  text: { fontFamily: fonts.semibold, flexShrink: 1 },
  dotBox: { width: DOT, height: DOT, alignItems: 'center', justifyContent: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.primary },
  ring: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: colors.primary,
  },
});
