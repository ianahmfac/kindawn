import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function GrowthScreen() {
  const { t } = useTranslation();

  return (
    <Screen testID="growth-screen" title={t('growth.title')} subtitle={t('growth.subtitle')} scroll>
      <EmptyState
        testID="growth-empty"
        title={t('growth.emptyTitle')}
        body={t('growth.emptyBody')}
      />
    </Screen>
  );
}
