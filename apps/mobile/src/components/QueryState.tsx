import { AlertTriangle, WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ApiRequestError } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { colors, spacing } from '@/theme';
import { AppText } from './AppText';
import { EmptyState } from './EmptyState';

interface QueryStateProps {
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

/**
 * Loading spinner, or an error card with one "Try again" button.
 * Returns null when data is ready, so screens can write:
 *   if (!data) return <QueryState ... />
 */
export function QueryState({ isLoading, error, onRetry }: QueryStateProps) {
  const { t } = useTranslation();
  if (isLoading) {
    return (
      <View style={styles.center} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText color="textMuted">{t('common.loading')}</AppText>
      </View>
    );
  }
  if (error) {
    const offline = error instanceof ApiRequestError && error.code === 'NETWORK_ERROR';
    return (
      <EmptyState
        Icon={offline ? WifiOff : AlertTriangle}
        tone={offline ? 'teal' : 'urgent'}
        title={offline ? t('net.offlineTitle') : t('net.errorTitle')}
        text={offline ? t('net.offlineText') : errorMessage(t, error)}
        action={{ label: t('common.retry'), onPress: onRetry, outline: true }}
      />
    );
  }
  return null;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', padding: spacing.xl, gap: spacing.md },
});
