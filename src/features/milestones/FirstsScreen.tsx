import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';

export function FirstsScreen() {
  const { t } = useTranslation();

  return (
    <Screen testID="firsts-screen" title={t('firsts.title')} subtitle={t('firsts.subtitle')} scroll>
      <EmptyState
        testID="firsts-empty"
        title={t('firsts.emptyTitle')}
        body={t('firsts.emptyBody')}
      />
    </Screen>
  );
}
