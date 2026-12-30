import { useContext } from 'react';

import { ThemeContext, type ThemeContextValue } from './ThemeProvider';

/** Returns the active theme and mode controls. Must be used inside ThemeProvider. */
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}
