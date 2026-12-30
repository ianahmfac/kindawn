import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PowerSyncContext } from '@powersync/react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';

import { initDatabase, type KindawnDatabase } from './client';

const DatabaseContext = createContext<KindawnDatabase | null>(null);

export type DatabaseProviderProps = {
  children: ReactNode;
  initializer?: () => Promise<KindawnDatabase>;
};

type BootState =
  { status: 'loading' } | { status: 'ready'; database: KindawnDatabase } | { status: 'error' };

/** Initializes the single PowerSync database before any screen reads local data. */
export function DatabaseProvider({ children, initializer = initDatabase }: DatabaseProviderProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [state, setState] = useState<BootState>({ status: 'loading' });

  const runInitializer = useCallback(async () => {
    try {
      const database = await initializer();
      setState({ status: 'ready', database });
    } catch {
      setState({ status: 'error' });
    }
  }, [initializer]);

  useEffect(() => {
    let mounted = true;
    void initializer()
      .then((database) => {
        if (mounted) setState({ status: 'ready', database });
      })
      .catch(() => {
        if (mounted) setState({ status: 'error' });
      });
    return () => {
      mounted = false;
    };
  }, [initializer]);

  const retry = () => {
    setState({ status: 'loading' });
    void runInitializer();
  };

  if (state.status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={theme.colors.accent} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <Screen title={t('app.name')} subtitle={t('common.loading')}>
        <Button label={t('common.retry')} onPress={retry} />
      </Screen>
    );
  }

  return (
    <DatabaseContext.Provider value={state.database}>
      <PowerSyncContext.Provider value={state.database.powerSync}>
        {children}
      </PowerSyncContext.Provider>
    </DatabaseContext.Provider>
  );
}

export function useDatabase(): KindawnDatabase {
  const database = useContext(DatabaseContext);
  if (!database) throw new Error('useDatabase must be used inside DatabaseProvider');
  return database;
}

export function useOptionalDatabase(): KindawnDatabase | null {
  return useContext(DatabaseContext);
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
});
