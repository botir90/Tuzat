import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Pressable, StyleSheet } from 'react-native';
import { api } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { useAuth } from '@/auth/store';
import { getApiUrl } from '@/config';
import { currentLanguage } from '@/i18n';
import { colors, spacing } from '@/theme';
import { AppText } from './AppText';
import { SecondaryButton } from './buttons';
import { Notice } from './Notice';

/** Privacy policy link and "Delete my account" (both required by Google Play). */
export function AccountActions() {
  const { t } = useTranslation();
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const signOut = useAuth((s) => s.signOut);

  const remove = useMutation({
    mutationFn: async () => {
      await api('/me', { method: 'DELETE' });
      // The server already forgot this phone; clear the tokens on the phone too.
      await signOut();
    },
    onSuccess: () => {
      router.dismissAll();
      router.replace('/');
    },
  });

  function confirmDelete() {
    Alert.alert(t('account.deleteTitle'), t('account.deleteText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('account.deleteConfirm'), style: 'destructive', onPress: () => remove.mutate() },
    ]);
  }

  return (
    <>
      <Pressable
        onPress={() => void Linking.openURL(`${getApiUrl()}/privacy?lang=${currentLanguage()}`)}
        accessibilityRole="link"
        style={styles.link}
      >
        <FileText size={20} color={colors.primary} strokeWidth={2} />
        <AppText variant="label" color="primary">
          {t('account.privacy')}
        </AppText>
      </Pressable>
      {signedIn ? (
        <>
          {remove.isError ? <Notice tone="error" text={errorMessage(t, remove.error)} /> : null}
          <SecondaryButton
            tone="danger"
            label={t('account.delete')}
            loading={remove.isPending}
            onPress={confirmDelete}
          />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
});
