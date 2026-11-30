import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme';
import { AppText } from './AppText';
import { PrimaryButton, SecondaryButton } from './buttons';
import { Card } from './Card';

interface EmptyStateProps {
  Icon: LucideIcon;
  title: string;
  text?: string;
  /** One clear next step (design/DESIGN.md: Card + icon + short text + one action). */
  action?: { label: string; onPress: () => void; loading?: boolean; outline?: boolean };
  tone?: 'teal' | 'urgent';
}

/** Empty and error states in the app's style. */
export function EmptyState({ Icon, title, text, action, tone = 'teal' }: EmptyStateProps) {
  const urgent = tone === 'urgent';
  return (
    <Card style={styles.card}>
      <View style={[styles.icon, urgent && styles.iconUrgent]}>
        <Icon size={30} color={urgent ? colors.urgent : colors.primary} strokeWidth={2} />
      </View>
      <AppText variant="h3" align="center">
        {title}
      </AppText>
      {text ? (
        <AppText color="textSecondary" align="center">
          {text}
        </AppText>
      ) : null}
      {action ? (
        <View style={styles.action}>
          {action.outline ? (
            <SecondaryButton
              label={action.label}
              onPress={action.onPress}
              loading={action.loading}
            />
          ) : (
            <PrimaryButton label={action.label} onPress={action.onPress} loading={action.loading} />
          )}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md },
  icon: {
    width: 64,
    height: 64,
    borderRadius: radius.xxxl,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconUrgent: { backgroundColor: colors.urgentSoft },
  action: { alignSelf: 'stretch', marginTop: spacing.xs },
});
