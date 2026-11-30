import { router } from 'expo-router';
import { Heart, Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFavorites } from '@/api/myhome';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { MasterBadges } from '@/components/MasterBadges';
import { EmptyState } from '@/components/EmptyState';
import { QueryState } from '@/components/QueryState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useLocalized } from '@/i18n/useLocalized';
import { colors, fonts, spacing } from '@/theme';

/** "My favorite masters": tap to open the master's page. */
export default function FavoritesScreen() {
  const { t } = useTranslation();
  const localized = useLocalized();
  const favorites = useFavorites();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title={t('profile.favorites')} />
        <QueryState
          isLoading={favorites.isLoading}
          error={favorites.error}
          onRetry={() => void favorites.refetch()}
        />
        {favorites.data?.length === 0 ? (
          <EmptyState Icon={Heart} title={t('empty.favoritesTitle')} text={t('favorites.empty')} />
        ) : null}
        {favorites.data?.map((m) => (
          <Pressable
            key={m.id}
            onPress={() => router.push({ pathname: '/masters/[id]', params: { id: m.id } })}
            accessibilityRole="button"
          >
            <Card style={styles.row}>
              <Avatar id={m.id} name={m.name} photoUrl={m.photoUrl} verified={m.verified} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{m.name ?? t('offers.master')}</AppText>
                {m.categoryName ? (
                  <AppText variant="caption" color="textSecondary">
                    {localized(m.categoryName)}
                  </AppText>
                ) : null}
                <View style={styles.rating}>
                  <Star size={14} color={colors.star} fill={colors.starFill} strokeWidth={2} />
                  <AppText variant="caption" style={styles.bold}>
                    {m.ratingCount > 0 ? m.ratingAvg.toFixed(1) : '—'}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    · {t('home.jobsCount', { count: m.completedJobsCount })}
                  </AppText>
                </View>
                <MasterBadges badges={m.badges} />
              </View>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 4 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  bold: { fontFamily: fonts.bold },
});
