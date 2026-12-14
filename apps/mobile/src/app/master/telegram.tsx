import { Send } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { errorMessage } from '@/api/errors';
import {
  useTelegramLink,
  useTelegramSettings,
  useTelegramToggle,
  useTelegramUnlink,
} from '@/api/master';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Card } from '@/components/Card';
import { Notice } from '@/components/Notice';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { ToggleRow } from '@/components/ToggleRow';
import { colors, radius, spacing } from '@/theme';

/**
 * Telegram notifications (M8 feature 5): the master links the Tuzat bot with a one-time
 * deep link, then new matching requests also come to Telegram. Can be switched off.
 */
export default function TelegramScreen() {
  const { t } = useTranslation();
  const settings = useTelegramSettings();
  const link = useTelegramLink();
  const toggle = useTelegramToggle();
  const unlink = useTelegramUnlink();
  const [opened, setOpened] = useState(false);
  const { refetch } = settings;

  // Back from Telegram after pressing "Start": check whether the link worked.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch();
    });
    return () => sub.remove();
  }, [refetch]);

  const data = settings.data;
  const linked = data?.linked ?? false;
  /** Telegram was opened, the link is not confirmed yet. */
  const waiting = opened && !linked;

  async function connect() {
    try {
      const { url } = await link.mutateAsync();
      setOpened(true);
      await Linking.openURL(url);
    } catch {
      // The error is shown from link.error / below.
    }
  }

  const error = link.error ?? toggle.error ?? unlink.error;

  return (
    <Screen title={t('telegram.title')} subtitle={t('telegram.subtitle')} back>
      <QueryState
        isLoading={settings.isLoading}
        error={settings.error}
        onRetry={() => void settings.refetch()}
      />

      {data && !data.available ? <Notice tone="warning" text={t('telegram.unavailable')} /> : null}

      {data?.available ? (
        <>
          <Card style={styles.card}>
            <View style={styles.icon}>
              <Send size={28} color={colors.onPrimary} strokeWidth={2} />
            </View>
            <AppText variant="bodyStrong" align="center">
              {linked ? t('telegram.linkedTitle') : t('telegram.howTitle')}
            </AppText>
            <AppText variant="caption" color="textSecondary" align="center">
              {linked ? t('telegram.linkedText') : t('telegram.howText')}
            </AppText>
          </Card>

          {linked ? (
            <>
              <ToggleRow
                label={t('telegram.toggle')}
                hint={t('telegram.toggleHint')}
                value={data.enabled}
                disabled={toggle.isPending}
                onChange={(enabled) => toggle.mutate(enabled)}
              />
              <SecondaryButton
                label={t('telegram.unlink')}
                tone="danger"
                loading={unlink.isPending}
                onPress={() => unlink.mutate()}
              />
            </>
          ) : (
            <>
              {waiting ? <Notice text={t('telegram.waiting')} /> : null}
              <PrimaryButton
                label={waiting ? t('telegram.openAgain') : t('telegram.connect')}
                loading={link.isPending}
                onPress={() => void connect()}
              />
              {waiting ? (
                <SecondaryButton
                  label={t('telegram.check')}
                  loading={settings.isFetching}
                  onPress={() => void settings.refetch()}
                />
              ) : null}
            </>
          )}
        </>
      ) : null}

      {error ? <Notice tone="error" text={errorMessage(t, error)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.xl,
    backgroundColor: '#229ED9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
});
