import { router } from 'expo-router';
import {
  ChevronRight,
  Clock,
  Globe,
  Heart,
  MapPin,
  MessageCircle,
  Plus,
  Settings,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SUPPORT_TELEGRAM_URL } from '@usta/shared';
import { useBonus } from '@/api/growth';
import { useAddresses, useAppliances, useFavorites, useGuarantees } from '@/api/myhome';
import { useAuth } from '@/auth/store';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { PrimaryButton } from '@/components/buttons';
import { Card } from '@/components/Card';
import { CategoryIcon } from '@/components/CategoryIcon';
import { TabBar } from '@/components/TabBar';
import { LANGUAGE_NATIVE_NAMES } from '@/i18n/resources';
import { currentLanguage } from '@/i18n';
import { useLocalized } from '@/i18n/useLocalized';
import { maskPhone } from '@/lib/phone';
import { formatDateTime } from '@/requests/schedule';
import { colors, fonts, radius, spacing } from '@/theme';

/**
 * "My home" (design/screens/Profile.html): appliances with service reminders,
 * active guarantee, favorites, addresses, history, language, support, settings.
 */
export default function ProfileScreen() {
  const { t } = useTranslation();
  const localized = useLocalized();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const user = useAuth((st) => st.user);
  const bonus = useBonus().data;
  const appliances = useAppliances().data ?? [];
  const guarantees = useGuarantees().data ?? [];
  const favorites = useFavorites().data ?? [];
  const addresses = useAddresses().data ?? [];

  if (!signedIn) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          <AppText variant="h1">{t('profile.title')}</AppText>
          <Card>
            <AppText>{t('profile.loginFirst')}</AppText>
            <PrimaryButton
              label={t('bonus.login')}
              onPress={() => router.push({ pathname: '/login', params: { next: 'back' } })}
            />
          </Card>
          <MenuRow
            Icon={Globe}
            label={t('profile.language')}
            value={LANGUAGE_NATIVE_NAMES[currentLanguage()]}
            onPress={() => router.push('/language')}
          />
          <MenuRow
            Icon={Settings}
            label={t('common.settings')}
            onPress={() => router.push('/settings')}
            last
          />
        </ScrollView>
        <TabBar active="profile" />
      </SafeAreaView>
    );
  }

  const guarantee = guarantees[0];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Who */}
        {user ? (
          <View style={styles.who}>
            <Avatar id={user.id} name={user.name ?? '?'} photoUrl={null} size={56} />
            <View style={styles.flex}>
              <AppText variant="h2">{user.name ?? t('profile.noName')}</AppText>
              <AppText variant="caption" color="textSecondary">
                {maskPhone(user.phone)}
                {bonus ? ` · ${t(`bonus.levels.${bonus.level}`)}` : ''}
              </AppText>
            </View>
          </View>
        ) : null}

        {/* My home: appliances */}
        <View style={styles.sectionTitle}>
          <AppText variant="h2">{t('profile.myHome')}</AppText>
          <Pressable
            onPress={() => router.push('/customer/appliance')}
            accessibilityRole="button"
            hitSlop={12}
          >
            <AppText variant="label" color="primary">
              {t('profile.add')}
            </AppText>
          </Pressable>
        </View>
        {appliances.length === 0 ? (
          <Pressable
            onPress={() => router.push('/customer/appliance')}
            accessibilityRole="button"
            style={styles.emptyHome}
          >
            <Plus size={22} color={colors.primary} strokeWidth={2} />
            <AppText variant="caption" color="textSecondary" style={styles.flex}>
              {t('profile.homeHint')}
            </AppText>
          </Pressable>
        ) : (
          <Card style={styles.list}>
            {appliances.map((a, index) => (
              <Pressable
                key={a.id}
                onPress={() =>
                  router.push({ pathname: '/customer/appliance', params: { id: a.id } })
                }
                accessibilityRole="button"
                style={[styles.device, index > 0 && styles.divider]}
              >
                <CategoryIcon icon={a.category.icon} color={a.category.color} size={44} />
                <View style={styles.flex}>
                  <AppText variant="label">{a.name}</AppText>
                  <AppText
                    variant="caption"
                    color={a.due ? 'urgentText' : 'textMuted'}
                    style={a.due ? styles.bold : null}
                  >
                    {a.due
                      ? t('profile.serviceDue')
                      : a.nextServiceAt
                        ? t('profile.nextService', {
                            date: formatDateTime(a.nextServiceAt).split(' ')[0],
                          })
                        : t('profile.serviceUnknown')}
                  </AppText>
                </View>
                {a.due ? (
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/customer/category/[categoryId]',
                        params: { categoryId: a.category.id },
                      })
                    }
                    accessibilityRole="button"
                    style={styles.callButton}
                  >
                    <AppText variant="tiny" color="onPrimary" style={styles.bold}>
                      {t('profile.call')}
                    </AppText>
                  </Pressable>
                ) : null}
              </Pressable>
            ))}
          </Card>
        )}

        {/* Active guarantee */}
        {guarantee ? (
          <View style={styles.guarantee}>
            <ShieldCheck size={26} color={colors.primary} strokeWidth={2} />
            <View style={styles.flex}>
              <AppText variant="label">
                {t('profile.activeGuarantees', { count: guarantees.length })}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {localized(guarantee.categoryName)} ·{' '}
                {t('profile.until', {
                  date: formatDateTime(guarantee.guaranteeUntil).split(' ')[0],
                })}
              </AppText>
            </View>
            {guarantee.canClaim ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/guarantee/[jobId]',
                    params: { jobId: guarantee.jobId },
                  })
                }
                accessibilityRole="button"
                hitSlop={8}
              >
                <AppText variant="label" color="primary">
                  {t('profile.problemBack')}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Menu */}
        <Card style={styles.list}>
          <MenuRow
            Icon={Heart}
            label={t('profile.favorites')}
            value={String(favorites.length)}
            onPress={() => router.push('/customer/favorites')}
          />
          <MenuRow
            Icon={MapPin}
            label={t('profile.addresses')}
            value={addresses.map((a) => a.label).join(', ')}
            onPress={() => router.push('/customer/addresses')}
          />
          <MenuRow Icon={Clock} label={t('profile.history')} onPress={() => router.push('/jobs')} />
          <MenuRow
            Icon={Globe}
            label={t('profile.language')}
            value={LANGUAGE_NATIVE_NAMES[currentLanguage()]}
            onPress={() => router.push('/language')}
          />
          <MenuRow
            Icon={MessageCircle}
            label={t('profile.support')}
            value="24/7"
            onPress={() => void Linking.openURL(SUPPORT_TELEGRAM_URL)}
          />
          <MenuRow
            Icon={Wrench}
            label={t('profile.becomeMaster')}
            onPress={() => router.push('/settings')}
          />
          <MenuRow
            Icon={Settings}
            label={t('common.settings')}
            onPress={() => router.push('/settings')}
            last
          />
        </Card>
      </ScrollView>
      <TabBar active="profile" />
    </SafeAreaView>
  );
}

function MenuRow({
  Icon,
  label,
  value,
  onPress,
  last,
}: {
  Icon: LucideIcon;
  label: string;
  value?: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.menuRow, !last && styles.menuDivider]}
    >
      <Icon size={22} color={colors.textSecondary} strokeWidth={2} />
      <AppText variant="label" style={styles.flex}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.menuValue}>
          {value}
        </AppText>
      ) : null}
      <ChevronRight size={20} color={colors.textMuted} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, paddingTop: 32, gap: spacing.lg },
  flex: { flex: 1, gap: 2 },
  bold: { fontFamily: fonts.bold },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  emptyHome: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.xxl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.placeholderBorder,
    backgroundColor: colors.surface,
    padding: spacing.lg,
  },
  list: { paddingVertical: spacing.xs, gap: 0 },
  device: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  callButton: {
    backgroundColor: colors.urgent,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: 'center',
  },
  guarantee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.xxl,
    padding: spacing.lg,
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  menuDivider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  menuValue: { maxWidth: 120 },
});
