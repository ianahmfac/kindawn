import { palettes, touchTargets, typography, type ThemeColors, type ThemeName } from './tokens';
import { resolveTheme } from './themes';

function channelToLinear(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const value = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(value)) {
    throw new Error(`Expected a 6-digit hex color, received ${hex}`);
  }
  const red = channelToLinear(parseInt(value.slice(0, 2), 16));
  const green = channelToLinear(parseInt(value.slice(2, 4), 16));
  const blue = channelToLinear(parseInt(value.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: string, background: string): number {
  const lighter = Math.max(relativeLuminance(foreground), relativeLuminance(background));
  const darker = Math.min(relativeLuminance(foreground), relativeLuminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

type ContrastPair = {
  name: string;
  foreground: keyof ThemeColors;
  background: keyof ThemeColors;
  minimum: number;
};

const AA_NORMAL = 4.5;
const AA_LARGE = 3;

const requiredPairs: ContrastPair[] = [
  { name: 'ink on background', foreground: 'ink', background: 'background', minimum: AA_NORMAL },
  { name: 'ink on surface', foreground: 'ink', background: 'surface', minimum: AA_NORMAL },
  {
    name: 'ink on surfaceMuted',
    foreground: 'ink',
    background: 'surfaceMuted',
    minimum: AA_NORMAL,
  },
  {
    name: 'muted on background',
    foreground: 'muted',
    background: 'background',
    minimum: AA_NORMAL,
  },
  { name: 'muted on surface', foreground: 'muted', background: 'surface', minimum: AA_NORMAL },
  {
    name: 'muted on surfaceMuted',
    foreground: 'muted',
    background: 'surfaceMuted',
    minimum: AA_NORMAL,
  },
  {
    name: 'muted on surfaceRaised',
    foreground: 'muted',
    background: 'surfaceRaised',
    minimum: AA_NORMAL,
  },
  { name: 'onAccent on accent', foreground: 'onAccent', background: 'accent', minimum: AA_NORMAL },
  {
    name: 'accent on background',
    foreground: 'accent',
    background: 'background',
    minimum: AA_LARGE,
  },
  { name: 'accent on surface', foreground: 'accent', background: 'surface', minimum: AA_LARGE },
  { name: 'success on surface', foreground: 'success', background: 'surface', minimum: AA_LARGE },
  { name: 'warning on surface', foreground: 'warning', background: 'surface', minimum: AA_LARGE },
  { name: 'error on surface', foreground: 'error', background: 'surface', minimum: AA_NORMAL },
  { name: 'info on surface', foreground: 'info', background: 'surface', minimum: AA_NORMAL },
];

describe('design tokens', () => {
  it.each(Object.keys(palettes) as ThemeName[])(
    'meets WCAG AA contrast for every required pair in the %s theme',
    (themeName) => {
      const palette = palettes[themeName];
      for (const pair of requiredPairs) {
        const ratio = contrastRatio(palette[pair.foreground], palette[pair.background]);
        expect(ratio).toBeGreaterThanOrEqual(pair.minimum);
      }
    },
  );

  it('keeps night-mode primary actions at least 64 pt and normal minimum targets accessible', () => {
    expect(touchTargets.nightPrimaryHeight).toBeGreaterThanOrEqual(64);
    expect(touchTargets.primaryHeight).toBeGreaterThanOrEqual(56);
    expect(touchTargets.iosMin).toBe(44);
    expect(touchTargets.androidMin).toBe(48);
  });

  it('uses bundled Fraunces for display and Plus Jakarta Sans for body text', () => {
    expect(typography.display.fontFamily).toMatch(/^Fraunces_/);
    expect(typography.screenTitle.fontFamily).toMatch(/^Fraunces_/);
    expect(typography.body.fontFamily).toMatch(/^PlusJakartaSans_/);
    expect(typography.body.fontSize).toBeGreaterThanOrEqual(16);
  });

  it('resolves system mode to day or dark and respects explicit themes', () => {
    expect(resolveTheme('system', 'light')).toBe('day');
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', null)).toBe('day');
    expect(resolveTheme('night', 'light')).toBe('night');
    expect(resolveTheme('day', 'dark')).toBe('day');
  });
});
