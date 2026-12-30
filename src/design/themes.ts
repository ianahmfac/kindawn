import {
  layout,
  motion,
  palettes,
  radii,
  spacing,
  touchTargets,
  typography,
  type ThemeColors,
  type ThemeMode,
  type ThemeName,
} from './tokens';

export type AppTheme = {
  name: ThemeName;
  isDark: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  touchTargets: typeof touchTargets;
  motion: typeof motion;
  layout: typeof layout;
  /** Night mode uses larger primary controls and reduced secondary content. */
  isNight: boolean;
};

function createTheme(name: ThemeName): AppTheme {
  return {
    name,
    isDark: name !== 'day',
    isNight: name === 'night',
    colors: palettes[name],
    spacing,
    radii,
    typography,
    touchTargets,
    motion,
    layout,
  };
}

export const themes: Record<ThemeName, AppTheme> = {
  day: createTheme('day'),
  dark: createTheme('dark'),
  night: createTheme('night'),
};

export function resolveTheme(
  mode: ThemeMode,
  systemScheme: 'light' | 'dark' | null | undefined,
): ThemeName {
  if (mode === 'system') {
    return systemScheme === 'dark' ? 'dark' : 'day';
  }
  return mode;
}
