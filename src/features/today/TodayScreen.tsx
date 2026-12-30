import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function TodayScreen() {
  const { t } = useTranslation();

  return (
    <Screen testID="today-screen" title={t('today.title')} subtitle={t('today.subtitle')} scroll>
      <EmptyState testID="today-empty" title={t('today.emptyTitle')} body={t('today.emptyBody')} />
    </Screen>
  );
}
