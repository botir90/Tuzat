import { BriefcaseBusiness } from 'lucide-react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatSum } from '@usta/shared';
import { useJobs } from '@/api/jobs';
import { useAuth } from '@/auth/store';
import { ListItem } from '@/components/ListItem';
import { EmptyState } from '@/components/EmptyState';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { useLocalized } from '@/i18n/useLocalized';
import { formatDateTime } from '@/requests/schedule';

/** All my jobs (as a customer and as a master), newest first. */
export default function JobsScreen() {
  const { t } = useTranslation();
  const localized = useLocalized();
  const jobs = useJobs();
  const mode = useAuth((st) => st.mode);

  return (
    <Screen title={t('jobs.myJobs')} tabBar={mode === 'MASTER' ? 'jobs' : 'orders'}>
      <QueryState
        isLoading={jobs.isLoading}
        error={jobs.error}
        onRetry={() => void jobs.refetch()}
      />
      {jobs.data?.length === 0 ? (
        <EmptyState Icon={BriefcaseBusiness} title={t('empty.jobsTitle')} text={t('jobs.empty')} />
      ) : null}
      {jobs.data?.map((job) => (
        <ListItem
          key={job.id}
          title={`${localized(job.request.category.name)} · ${localized(job.request.district.name)}`}
          subtitle={`${formatSum(job.finalPrice ?? job.currentPrice)} ${t('jobs.som')} · ${formatDateTime(job.acceptedAt)}`}
          badge={t(`jobStatus.${job.status}`)}
          onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: job.id } })}
        />
      ))}
    </Screen>
  );
}
