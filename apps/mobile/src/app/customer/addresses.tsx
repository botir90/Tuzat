import { MapPin, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '@/api/errors';
import { useAddAddress, useAddresses, useDeleteAddress } from '@/api/myhome';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Card } from '@/components/Card';
import { Notice } from '@/components/Notice';
import { QueryState } from '@/components/QueryState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { useLocation } from '@/location/store';
import { useLocationLabel } from '@/location/useLocationLabel';
import { useDraft } from '@/requests/draft';
import { colors, spacing } from '@/theme';

/**
 * "My addresses" ("Home", "Parents"): picked with one tap in a new request.
 * A new address uses the district chosen in the app (change it on the home screen).
 */
export default function AddressesScreen() {
  const { t } = useTranslation();
  const addresses = useAddresses();
  const add = useAddAddress();
  const remove = useDeleteAddress();
  const districtId = useLocation((s) => s.districtId);
  const { label: districtLabel } = useLocationLabel();
  const draft = useDraft();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  function startNew() {
    // Start from the last address typed in a request.
    setAddress(draft.address);
    setLandmark(draft.landmark);
    setOpen(true);
  }

  function submit() {
    if (!districtId || label.trim().length < 1 || address.trim().length < 3) {
      setFormError(t('addresses.invalid'));
      return;
    }
    setFormError(null);
    add.mutate(
      {
        label: label.trim(),
        districtId,
        address: address.trim(),
        landmark: landmark.trim() || undefined,
        lat: draft.coords?.lat,
        lng: draft.coords?.lng,
      },
      {
        onSuccess: () => {
          setOpen(false);
          setLabel('');
        },
      },
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader title={t('profile.addresses')} />
        <QueryState
          isLoading={addresses.isLoading}
          error={addresses.error}
          onRetry={() => void addresses.refetch()}
        />
        {addresses.data?.length === 0 && !open ? <Notice text={t('addresses.empty')} /> : null}
        {addresses.data?.map((a) => (
          <Card key={a.id} style={styles.row}>
            <MapPin size={22} color={colors.primary} strokeWidth={2} />
            <View style={styles.flex}>
              <AppText variant="label">{a.label}</AppText>
              <AppText variant="caption" color="textSecondary">
                {[a.address, a.landmark].filter(Boolean).join(' · ')}
              </AppText>
            </View>
            <Pressable
              onPress={() => remove.mutate(a.id)}
              accessibilityRole="button"
              accessibilityLabel={t('addresses.delete', { label: a.label })}
              hitSlop={8}
              style={styles.delete}
            >
              <Trash2 size={20} color={colors.danger} strokeWidth={2} />
            </Pressable>
          </Card>
        ))}

        {open ? (
          <Card>
            <TextField
              label={t('addresses.label')}
              value={label}
              onChangeText={setLabel}
              placeholder={t('addresses.labelPlaceholder')}
              maxLength={40}
            />
            <TextField
              label={t('map.selectedAddress')}
              value={address}
              onChangeText={setAddress}
              placeholder={t('request.addressPlaceholder')}
            />
            <TextField
              label={t('map.landmark')}
              value={landmark}
              onChangeText={setLandmark}
              placeholder={t('request.landmarkPlaceholder')}
            />
            <AppText variant="caption" color="textMuted">
              {t('addresses.district', { place: districtLabel ?? '—' })}
            </AppText>
            {formError ? <Notice tone="error" text={formError} /> : null}
            {add.isError ? <Notice tone="error" text={errorMessage(t, add.error)} /> : null}
            <PrimaryButton label={t('addresses.save')} loading={add.isPending} onPress={submit} />
            <SecondaryButton
              tone="warm"
              label={t('common.cancel')}
              onPress={() => setOpen(false)}
            />
          </Card>
        ) : (
          <SecondaryButton label={t('addresses.add')} onPress={startNew} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
