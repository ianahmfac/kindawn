import { Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/design/useTheme';

export type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string | null;
  helper?: string | null;
  testID?: string;
  inputTestID?: string;
  required?: boolean;
} & Pick<
  TextInputProps,
  | 'placeholder'
  | 'keyboardType'
  | 'autoCapitalize'
  | 'autoCorrect'
  | 'secureTextEntry'
  | 'multiline'
  | 'editable'
  | 'maxLength'
  | 'returnKeyType'
  | 'onSubmitEditing'
  | 'textContentType'
  | 'inputMode'
>;

export function Field({
  label,
  value,
  onChangeText,
  error,
  helper,
  testID,
  inputTestID,
  required = false,
  editable = true,
  multiline = false,
  ...inputProps
}: FieldProps) {
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const labelText = required ? `${label} *` : label;
  const describedBy = error ?? helper;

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
        {labelText}
      </Text>
      <TextInput
        testID={inputTestID}
        accessibilityLabel={labelText}
        accessibilityHint={describedBy ?? undefined}
        accessibilityState={{ disabled: !editable }}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        multiline={multiline}
        placeholderTextColor={colors.muted}
        {...inputProps}
        style={{
          backgroundColor: colors.surface,
          borderColor: error ? colors.error : colors.border,
          borderRadius: radii.input,
          borderWidth: 1,
          color: colors.ink,
          fontFamily: typography.body.fontFamily,
          fontSize: typography.body.fontSize,
          lineHeight: typography.body.lineHeight,
          minHeight: multiline ? 96 : Math.max(touchTargets.androidMin, 52),
          opacity: editable ? 1 : 0.6,
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[3],
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
      {error ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{
            color: colors.error,
            fontFamily: typography.caption.fontFamily,
            fontSize: typography.caption.fontSize,
            lineHeight: typography.caption.lineHeight,
          }}
        >
          {error}
        </Text>
      ) : helper ? (
        <Text
          style={{
            color: colors.muted,
            fontFamily: typography.caption.fontFamily,
            fontSize: typography.caption.fontSize,
            lineHeight: typography.caption.lineHeight,
          }}
        >
          {helper}
        </Text>
      ) : null}
    </View>
  );
}
