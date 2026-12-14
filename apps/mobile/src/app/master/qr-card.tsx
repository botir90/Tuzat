import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Download, Link2, Share2, Star } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Share, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import type { MasterQrCard } from '@usta/shared';
import { ApiRequestError } from '@/api/client';
import { useMasterQrCard } from '@/api/master';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { Notice } from '@/components/Notice';
import { QrCode } from '@/components/QrCode';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { useLocalized } from '@/i18n/useLocalized';
import { colors, fonts, radius, shadow, spacing } from '@/theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOGO = require('../../../assets/brand/icon.png') as number;
const QR_SIZE = 200;

type Status = { tone: 'safe' | 'error'; text: string } | null;

/**
 * Master's printable QR card: Tuzat logo, name, trade, rating and a QR code that opens the
 * public profile (the app if installed, otherwise a web page with "install the app").
 * Saved as an image to the gallery or shared to Telegram etc.
 */
export default function QrCardScreen() {
  const { t } = useTranslation();
  const card = useMasterQrCard();
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const [status, setStatus] = useState<Status>(null);

  const notVerified =
    card.error instanceof ApiRequestError && card.error.code === 'MASTER_NOT_VERIFIED';

  /** Renders the card view into a PNG file. */
  const snapshot = () =>
    captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile', width: 1080 });

  async function save() {
    setBusy('save');
    setStatus(null);
    try {
      const permission = await requestPermissionsAsync(true, ['photo']);
      if (!permission.granted) {
        setStatus({ tone: 'error', text: t('qrCard.noPermission') });
        return;
      }
      await Asset.create(await snapshot());
      setStatus({ tone: 'safe', text: t('qrCard.saved') });
    } catch {
      setStatus({ tone: 'error', text: t('qrCard.saveFailed') });
    } finally {
      setBusy(null);
    }
  }

  async function shareImage() {
    setBusy('share');
    setStatus(null);
    try {
      const uri = await snapshot();
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('qrCard.title') });
      } else {
        setStatus({ tone: 'error', text: t('qrCard.saveFailed') });
      }
    } catch {
      setStatus({ tone: 'error', text: t('qrCard.saveFailed') });
    } finally {
      setBusy(null);
    }
  }

  function shareLink(url: string) {
    void Share.share({ message: t('qrCard.linkMessage', { url }) });
  }

  const data = card.data;
  return (
    <Screen
      title={t('qrCard.title')}
      subtitle={t('qrCard.subtitle')}
      back
      footer={
        data ? (
          <View style={styles.footer}>
            <PrimaryButton
              label={t('qrCard.save')}
              onPress={() => void save()}
              loading={busy === 'save'}
              disabled={busy !== null}
              icon={<Download size={20} color={colors.onPrimary} strokeWidth={2.2} />}
            />
            <View style={styles.row}>
              <View style={styles.flex}>
                <SecondaryButton
                  label={t('qrCard.shareImage')}
                  onPress={() => void shareImage()}
                  loading={busy === 'share'}
                  disabled={busy !== null}
                  icon={<Share2 size={18} color={colors.primary} strokeWidth={2.2} />}
                />
              </View>
              <View style={styles.flex}>
                <SecondaryButton
                  label={t('qrCard.shareLink')}
                  onPress={() => shareLink(data.url)}
                  disabled={busy !== null}
                  icon={<Link2 size={18} color={colors.primary} strokeWidth={2.2} />}
                />
              </View>
            </View>
          </View>
        ) : undefined
      }
    >
      {notVerified ? (
        <Notice tone="warning" text={t('qrCard.notVerified')} />
      ) : (
        <QueryState
          isLoading={card.isLoading}
          error={card.error}
          onRetry={() => void card.refetch()}
        />
      )}
      {data ? (
        <>
          {/* collapsable={false}: Android must keep this view so it can be captured. */}
          <View ref={cardRef} collapsable={false} style={styles.capture}>
            <PrintableCard data={data} />
          </View>
          {status ? <Notice tone={status.tone} text={status.text} /> : null}
          <AppText variant="caption" color="textSecondary" align="center">
            {t('qrCard.printHint')}
          </AppText>
        </>
      ) : null}
    </Screen>
  );
}

/** What gets saved / printed. Fixed colors so it prints the same everywhere. */
function PrintableCard({ data }: { data: MasterQrCard }) {
  const { t } = useTranslation();
  const localized = useLocalized();
  const { master } = data;
  const name = master.name ?? t('offers.master');
  return (
    <View style={styles.card}>
      <View style={styles.brand}>
        <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
        <AppText variant="h3" color="onPrimary" style={styles.wordmark}>
          Tuzat
        </AppText>
      </View>
      <View style={styles.body}>
        <Avatar
          id={master.id}
          name={master.name}
          photoUrl={master.photoUrl}
          size={72}
          verified={master.verified}
        />
        <AppText variant="h2" align="center" numberOfLines={2}>
          {name}
        </AppText>
        {data.categoryName ? (
          <AppText variant="body" color="textSecondary" align="center" numberOfLines={1}>
            {localized(data.categoryName)}
          </AppText>
        ) : null}
        <View style={styles.rating}>
          <Star size={16} color={colors.star} fill={colors.starFill} strokeWidth={2} />
          <AppText variant="label" style={styles.bold}>
            {master.ratingCount > 0 ? master.ratingAvg.toFixed(1) : t('qrCard.newMaster')}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            · {t('qrCard.jobs', { count: master.completedJobsCount })}
          </AppText>
        </View>
        <View style={styles.qrBox} accessibilityLabel={t('qrCard.qrLabel')}>
          <QrCode value={data.url} size={QR_SIZE} />
        </View>
        <AppText variant="label" align="center">
          {t('qrCard.scan')}
        </AppText>
        <AppText variant="caption" color="primary" align="center" style={styles.bold}>
          {t('welcome.tagline')}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  capture: { backgroundColor: colors.bg, padding: spacing.xs },
  card: {
    borderRadius: radius.hero,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...shadow.card,
  },
  brand: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  logo: { width: 32, height: 32, borderRadius: radius.sm },
  wordmark: { fontFamily: fonts.extrabold, letterSpacing: -0.3 },
  body: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bold: { fontFamily: fonts.bold },
  qrBox: {
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
});
