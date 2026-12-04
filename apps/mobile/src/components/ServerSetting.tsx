import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { api } from '@/api/client';
import {
  SERVER_SETTING_ENABLED,
  getApiUrl,
  getDefaultApiUrl,
  normalizeServerUrl,
  saveServerUrl,
} from '@/config';
import { resetSplashSeen } from '@/splash/variant';
import { spacing } from '@/theme';
import { AppText } from './AppText';
import { SecondaryButton } from './buttons';
import { Card } from './Card';
import { Notice } from './Notice';
import { TextField } from './TextField';

/**
 * Test APKs only: the laptop's IP changes with the hotspot, so the server address
 * can be typed here (e.g. "10.21.103.216"). Checks the server before saving.
 */
export function ServerSetting() {
  const { t } = useTranslation();
  const [value, setValue] = useState(getApiUrl());
  const [state, setState] = useState<'idle' | 'checking' | 'ok' | 'bad' | 'invalid'>('idle');
  const [introReset, setIntroReset] = useState(false);

  if (!SERVER_SETTING_ENABLED) return null;

  async function check() {
    const url = normalizeServerUrl(value);
    if (!url) {
      setState('invalid');
      return;
    }
    setState('checking');
    const previous = getApiUrl();
    await saveServerUrl(url);
    try {
      await api('/health', { auth: false });
      setValue(url);
      setState('ok');
    } catch {
      await saveServerUrl(previous === getDefaultApiUrl() ? null : previous);
      setState('bad');
    }
  }

  return (
    <Card>
      <AppText variant="label">{t('server.title')}</AppText>
      <AppText variant="caption" color="textSecondary">
        {t('server.hint')}
      </AppText>
      <View style={{ gap: spacing.sm }}>
        <TextField
          label={t('server.address')}
          value={value}
          onChangeText={(v) => {
            setValue(v);
            setState('idle');
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="10.21.103.216"
        />
        {state === 'ok' ? <Notice tone="safe" text={t('server.ok')} /> : null}
        {state === 'bad' ? <Notice tone="error" text={t('server.bad')} /> : null}
        {state === 'invalid' ? <Notice tone="error" text={t('server.invalid')} /> : null}
        <SecondaryButton
          label={t('server.save')}
          loading={state === 'checking'}
          onPress={() => void check()}
        />
        {/* The first-launch splash animation plays once; this brings it back for testing. */}
        <SecondaryButton
          tone="warm"
          label={t('server.replayIntro')}
          onPress={() => void resetSplashSeen().then(() => setIntroReset(true))}
        />
        {introReset ? <Notice tone="safe" text={t('server.replayIntroDone')} /> : null}
      </View>
    </Card>
  );
}
