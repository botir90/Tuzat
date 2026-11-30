import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OTHER_CATEGORY_SLUG } from '@usta/shared';
import { useCategories } from '@/api/catalog';
import { errorMessage } from '@/api/errors';
import { useAppliances, useDeleteAppliance, useSaveAppliance } from '@/api/myhome';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Chips } from '@/components/Chips';
import { Notice } from '@/components/Notice';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { useLocalized } from '@/i18n/useLocalized';
import { colors, spacing } from '@/theme';

/** How often common appliances need a check-up (months). */
const INTERVALS = ['3', '6', '12', '24'] as const;
/** "When was the last service?" — months ago; '' = I don't know. */
const LAST_SERVICE = ['', '1', '6', '12'] as const;

function monthsAgo(months: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString();
}

/** Add or edit an appliance in "My home": trade, name, last service, how often. */
export default function ApplianceScreen() {
  const { t } = useTranslation();
  const localized = useLocalized();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useAppliances().data?.find((a) => a.id === id);
  const categories = (useCategories().data ?? []).filter((c) => c.slug !== OTHER_CATEGORY_SLUG);
  const save = useSaveAppliance();
  const remove = useDeleteAppliance();

  const [categoryId, setCategoryId] = useState<string | null>(existing?.category.id ?? null);
  const [name, setName] = useState(existing?.name ?? '');
  const [every, setEvery] = useState<string>(String(existing?.serviceEveryMonths ?? 12));
  const [last, setLast] = useState<string>(existing ? 'keep' : '');
  const [formError, setFormError] = useState<string | null>(null);

  function submit() {
    if (!categoryId || name.trim().length < 2) {
      setFormError(t('appliance.invalid'));
      return;
    }
    setFormError(null);
    const lastServiceAt =
      last === 'keep' ? (existing?.lastServiceAt ?? null) : last ? monthsAgo(Number(last)) : null;
    save.mutate(
      {
        id,
        body: { categoryId, name: name.trim(), lastServiceAt, serviceEveryMonths: Number(every) },
      },
      { onSuccess: () => router.back() },
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader title={id ? t('appliance.editTitle') : t('appliance.addTitle')} />
        <TextField
          label={t('appliance.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('appliance.namePlaceholder')}
          maxLength={60}
        />
        <View style={styles.section}>
          <AppText variant="label">{t('appliance.trade')}</AppText>
          <Chips
            label={t('appliance.trade')}
            options={categories.map((c) => ({ value: c.id, label: localized(c.name) }))}
            value={categoryId}
            onChange={setCategoryId}
          />
        </View>
        <View style={styles.section}>
          <AppText variant="label">{t('appliance.lastService')}</AppText>
          <Chips
            label={t('appliance.lastService')}
            options={[
              ...(existing?.lastServiceAt ? [{ value: 'keep', label: t('appliance.keep') }] : []),
              ...LAST_SERVICE.map((m) => ({
                value: m,
                label: m ? t('appliance.monthsAgo', { count: Number(m) }) : t('appliance.unknown'),
              })),
            ]}
            value={last}
            onChange={setLast}
          />
        </View>
        <View style={styles.section}>
          <AppText variant="label">{t('appliance.every')}</AppText>
          <Chips
            label={t('appliance.every')}
            options={INTERVALS.map((m) => ({
              value: m,
              label: t('appliance.everyMonths', { count: Number(m) }),
            }))}
            value={every}
            onChange={setEvery}
          />
        </View>
        <Notice text={t('appliance.reminderNote')} />
      </ScrollView>
      <View style={styles.footer}>
        {formError ? <Notice tone="error" text={formError} /> : null}
        {save.isError ? <Notice tone="error" text={errorMessage(t, save.error)} /> : null}
        <PrimaryButton label={t('appliance.save')} loading={save.isPending} onPress={submit} />
        {id ? (
          <SecondaryButton
            tone="danger"
            label={t('appliance.delete')}
            loading={remove.isPending}
            onPress={() => remove.mutate(id, { onSuccess: () => router.back() })}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.xl },
  section: { gap: 10 },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    paddingTop: spacing.sm,
    gap: 10,
  },
});
