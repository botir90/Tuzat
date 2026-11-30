import { WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsOnline } from '@/net/online';
import { colors, spacing } from '@/theme';
import { AppText } from './AppText';

/** A thin bar at the top while there is no internet. Requests wait and retry by themselves. */
export function OfflineBar() {
  const { t } = useTranslation();
  const online = useIsOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View
      style={[styles.bar, { paddingTop: insets.top + 6 }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      pointerEvents="none"
    >
      <WifiOff size={16} color={colors.onPrimary} strokeWidth={2.2} />
      <AppText variant="tiny" color="onPrimary">
        {t('net.offline')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingBottom: 6,
    backgroundColor: colors.text,
  },
});
