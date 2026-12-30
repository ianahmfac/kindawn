export type ThemeName = 'day' | 'dark' | 'night';
export type ThemeMode = 'system' | ThemeName;

export type ThemeColors = {
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceRaised: string;
  ink: string;
  muted: string;
  accent: string;
  onAccent: string;
  border: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  overlay: string;
};

export const palettes: Record<ThemeName, ThemeColors> = {
  day: {
    background: '#FBF6EE',
    surface: '#FFFDF9',
    surfaceMuted: '#F3EADC',
    surfaceRaised: '#FFFFFF',
    ink: '#1F2A24',
    muted: '#58655D',
    accent: '#2E6B57',
    onAccent: '#FFFFFF',
    border: '#E4D8C6',
    success: '#2F6B4F',
    warning: '#8A5A12',
    error: '#A63A2E',
    info: '#355F7A',
    overlay: 'rgba(31, 42, 36, 0.45)',
  },
  dark: {
    background: '#111512',
    surface: '#1A211C',
    surfaceMuted: '#232C25',
    surfaceRaised: '#232C25',
    ink: '#F2EADF',
    muted: '#A9B3AB',
    accent: '#8FC7AD',
    onAccent: '#0F1A15',
    border: '#334039',
    success: '#7FC8A0',
    warning: '#E0B36A',
    error: '#F0A197',
    info: '#9BC4DD',
    overlay: 'rgba(0, 0, 0, 0.62)',
  },
  night: {
    background: '#0C0E0C',
    surface: '#141814',
    surfaceMuted: '#1C221D',
    surfaceRaised: '#1C221D',
    ink: '#E9E2D8',
    muted: '#9BA59D',
    accent: '#8ABFA6',
    onAccent: '#0B130F',
    border: '#2A342D',
    success: '#86C2A0',
    warning: '#D9B175',
    error: '#E08A7E',
    info: '#9BC4DD',
    overlay: 'rgba(0, 0, 0, 0.7)',
  },
};

/** 4 pt base spacing scale. */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const radii = {
  none: 0,
  sm: 8,
  md: 12,
  input: 14,
  button: 16,
  card: 20,
  sheet: 28,
  full: 999,
} as const;

export const fontFamilies = {
  displayMedium: 'Fraunces_500Medium',
  displaySemibold: 'Fraunces_600SemiBold',
  body: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const;

export type TypographyToken = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
};

export const typography = {
  display: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 34,
    lineHeight: 40,
  },
  screenTitle: {
    fontFamily: fontFamilies.displaySemibold,
    fontSize: 28,
    lineHeight: 34,
  },
  section: {
    fontFamily: fontFamilies.displayMedium,
    fontSize: 22,
    lineHeight: 28,
  },
  cardTitle: {
    fontFamily: fontFamilies.semibold,
    fontSize: 17,
    lineHeight: 24,
  },
  body: {
    fontFamily: fontFamilies.body,
    fontSize: 16,
    lineHeight: 24,
  },
  label: {
    fontFamily: fontFamilies.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  caption: {
    fontFamily: fontFamilies.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  micro: {
    fontFamily: fontFamilies.medium,
    fontSize: 12,
    lineHeight: 16,
  },
} as const satisfies Record<string, TypographyToken>;

export type TypographyVariant = keyof typeof typography;

export const touchTargets = {
  iosMin: 44,
  androidMin: 48,
  primaryHeight: 56,
  nightPrimaryHeight: 64,
} as const;

export const motion = {
  pressMs: 120,
  sheetInMs: 220,
  sheetOutMs: 180,
  milestoneMs: 260,
  reducedMs: 100,
  breathingLoopMs: 2400,
} as const;

export const layout = {
  compactPadding: 16,
  screenPadding: 20,
  tabletPadding: 24,
  maxContentWidth: 720,
  tabletBreakpoint: 600,
  expandedBreakpoint: 1024,
} as const;
