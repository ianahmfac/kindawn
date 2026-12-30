import {
  formatDate,
  formatDuration,
  formatLength,
  formatNumber,
  formatPercent,
  formatTime,
  formatVolume,
  formatWeight,
  intlLocale,
} from './format';

describe('locale formatting', () => {
  it('maps app locales to Intl locales', () => {
    expect(intlLocale('id')).toBe('id-ID');
    expect(intlLocale('en')).toBe('en-US');
  });

  it('formats numbers with locale-specific separators', () => {
    expect(formatNumber(1234.5, 'id')).toBe('1.234,5');
    expect(formatNumber(1234.5, 'en')).toBe('1,234.5');
  });

  it('formats canonical weights, lengths, and volumes', () => {
    expect(formatWeight(6400, 'id')).toBe('6,40 kg');
    expect(formatWeight(6400, 'en')).toBe('6.40 kg');
    expect(formatLength(620, 'id')).toBe('62,0 cm');
    expect(formatLength(620, 'en')).toBe('62.0 cm');
    expect(formatVolume(120, 'id')).toBe('120 ml');
    expect(formatVolume(1250, 'en')).toBe('1,250 ml');
  });

  it('formats durations compactly in Indonesian and English', () => {
    expect(formatDuration(0, 'id')).toBe('0 dtk');
    expect(formatDuration(45, 'id')).toBe('45 dtk');
    expect(formatDuration(300, 'id')).toBe('5 mnt');
    expect(formatDuration(7500, 'en')).toBe('2 h 5 m');
    expect(formatDuration(7200, 'en')).toBe('2 h');
    expect(formatDuration(-30, 'id')).toBe('0 dtk');
    expect(formatDuration(Number.NaN, 'en')).toBe('0 s');
  });

  it('formats dates and times in a requested timezone', () => {
    const value = '2026-01-15T18:30:00Z';
    expect(
      formatDate(value, 'id', { day: '2-digit', month: '2-digit', year: 'numeric' }, 'UTC'),
    ).toBe('15/01/2026');
    expect(
      formatDate(value, 'en', { day: '2-digit', month: '2-digit', year: 'numeric' }, 'UTC'),
    ).toBe('01/15/2026');
    expect(formatTime(value, 'id', 'UTC')).toBe('18.30');
    expect(formatTime(value, 'en', 'UTC')).toBe('06:30 PM');
    expect(formatTime(value, 'id', 'Asia/Jakarta')).toBe('01.30');
  });

  it('formats and clamps percentages', () => {
    expect(formatPercent(0.62, 'id')).toBe('62%');
    expect(formatPercent(0.625, 'en')).toBe('62.5%');
    expect(formatPercent(2, 'en')).toBe('100%');
    expect(formatPercent(-1, 'id')).toBe('0%');
  });
});
