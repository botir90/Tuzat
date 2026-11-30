import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { MasterBadge } from '@usta/shared';
import { Badge } from './Badge';

const TONE: Record<MasterBadge, 'gold' | 'teal' | 'blue'> = {
  TOP: 'gold',
  VERIFIED: 'teal',
  ON_TIME: 'blue',
};

/** TOP (gold), verified (teal), on time (blue) — earned from real reviews (API decides). */
export function MasterBadges({ badges, center }: { badges: MasterBadge[]; center?: boolean }) {
  const { t } = useTranslation();
  if (badges.length === 0) return null;
  return (
    <View style={[styles.row, center && styles.center]}>
      {badges.map((b) => (
        <Badge key={b} tone={TONE[b]} label={t(`badges.${b}`)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  center: { justifyContent: 'center' },
});
