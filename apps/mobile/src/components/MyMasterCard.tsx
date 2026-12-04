import { RotateCcw, Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MyMasterDto } from '@usta/shared';
import { useLocalized } from '@/i18n/useLocalized';
import { colors, fonts, radius, shadow, spacing } from '@/theme';
import { AppText } from './AppText';
import { Avatar } from './Avatar';

interface MyMasterCardProps {
  master: MyMasterDto;
  /** Opens the master's page. */
  onOpen: () => void;
  /** Sends a new request straight to this master. */
  onCallAgain: () => void;
}

/** "Your masters" carousel card: who, last trade, rating, and "Call again". */
export function MyMasterCard({ master, onOpen, onCallAgain }: MyMasterCardProps) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const name = master.name ?? t('offers.master');
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${localized(master.lastCategory.name)}`}
        style={styles.top}
      >
        <Avatar
          id={master.id}
          name={master.name}
          photoUrl={master.photoUrl}
          size={52}
          verified={master.verified}
        />
        <View style={styles.texts}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {localized(master.lastCategory.name)}
          </AppText>
          <View style={styles.rating}>
            <Star size={13} color={colors.star} fill={colors.starFill} strokeWidth={2} />
            <AppText variant="caption" style={styles.bold}>
              {master.ratingCount > 0 ? master.ratingAvg.toFixed(1) : '—'}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              · {t('callAgain.together', { count: master.jobsTogether })}
            </AppText>
          </View>
        </View>
      </Pressable>
      {master.canCall ? (
        <Pressable
          onPress={onCallAgain}
          accessibilityRole="button"
          accessibilityLabel={t('callAgain.button', { name })}
          style={({ pressed }) => [styles.call, pressed && styles.pressed]}
        >
          <RotateCcw size={16} color={colors.primary} strokeWidth={2.2} />
          <AppText variant="label" color="primary" style={styles.callText}>
            {t('callAgain.short')}
          </AppText>
        </Pressable>
      ) : (
        <AppText variant="caption" color="textMuted" style={styles.unavailable}>
          {t('callAgain.unavailable')}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 230,
    borderRadius: radius.xxxl,
    backgroundColor: colors.surface,
    padding: 14,
    gap: spacing.md,
    ...shadow.card,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, gap: 2 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bold: { fontFamily: fonts.bold },
  call: {
    minHeight: 44,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  pressed: { backgroundColor: colors.primaryMuted },
  callText: { fontSize: 14 },
  unavailable: { minHeight: 44, textAlignVertical: 'center', textAlign: 'center' },
});
