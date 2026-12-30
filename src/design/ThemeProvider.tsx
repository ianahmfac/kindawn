import { createContext, useCallback, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { themes, resolveTheme, type AppTheme } from './themes';
import type { ThemeMode, ThemeName } from './tokens';

export type ThemeContextValue = {
  mode: ThemeMode;
  themeName: ThemeName;
  theme: AppTheme;
  setMode: (mode: ThemeMode) => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export type ThemeProviderProps = {
  children: ReactNode;
  initialMode?: ThemeMode;
  /** Called after the mode changes. Persistence is wired to local preferences in T020/T038. */
  onModeChange?: (mode: ThemeMode) => void;
};

export function ThemeProvider({
  children,
  initialMode = 'system',
  onModeChange,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(initialMode);

  const setMode = useCallback(
    (nextMode: ThemeMode) => {
      setModeState(nextMode);
      onModeChange?.(nextMode);
    },
    [onModeChange],
  );

  const themeName = resolveTheme(mode, systemScheme);
  const value = useMemo<ThemeContextValue>(
    () => ({ mode, themeName, theme: themes[themeName], setMode }),
    [mode, themeName, setMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
