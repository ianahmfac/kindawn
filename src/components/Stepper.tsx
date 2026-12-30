import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/useTheme';

import { IconButton } from './IconButton';

export type StepperProps = {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  testID?: string;
};

export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  testID,
}: StepperProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, spacing, typography } = theme;

  const decrease = () => onChange(Math.max(min, value - step));
  const increase = () => onChange(Math.min(max, value + step));

  return (
    <View testID={testID} style={{ gap: spacing[2] }}>
      <Text
        style={{
          color: colors.ink,
          fontFamily: typography.label.fontFamily,
          fontSize: typography.label.fontSize,
          lineHeight: typography.label.lineHeight,
        }}
      >
        {label}
      </Text>
      <View style={[styles.row, { gap: spacing[3] }]}>
        <IconButton
          accessibilityLabel={`${label}: ${t('common.decrease')}`}
          glyph="−"
          onPress={decrease}
          disabled={value <= min}
          testID={testID ? `${testID}-decrease` : undefined}
        />
        <Text
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{
            min,
            max,
            now: value,
            text: unit ? `${value} ${unit}` : String(value),
          }}
          style={{
            color: colors.ink,
            flex: 1,
            fontFamily: typography.section.fontFamily,
            fontSize: typography.section.fontSize,
            fontVariant: ['tabular-nums'],
            lineHeight: typography.section.lineHeight,
            textAlign: 'center',
          }}
        >
          {value}
          {unit ? ` ${unit}` : ''}
        </Text>
        <IconButton
          accessibilityLabel={`${label}: ${t('common.increase')}`}
          glyph="+"
          onPress={increase}
          disabled={value >= max}
          testID={testID ? `${testID}-increase` : undefined}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
});
