import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { parseCalendarDate } from '@/domain/age/calendar';
import { useTheme } from '@/design/useTheme';

export type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  helper?: string | null;
  placeholder?: string;
  maximumDate?: Date;
  minimumDate?: Date;
  allowClear?: boolean;
  testID: string;
};

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseValue(value: string, fallback: Date): Date {
  const parsed = parseCalendarDate(value);
  if (!parsed) return fallback;
  return new Date(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0, 0);
}

/** Accessible calendar-date field backed by the native date picker. No keyboard input. */
export function DateField({
  label,
  value,
  onChange,
  error,
  helper,
  placeholder,
  maximumDate,
  minimumDate,
  allowClear = false,
  testID,
}: DateFieldProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState<Date>(() => parseValue(value, new Date()));

  const openPicker = () => {
    setDraft(parseValue(value, maximumDate ?? new Date()));
    setVisible(true);
  };

  const handleAndroidValueChange = (_event: unknown, selected: Date) => {
    setVisible(false);
    onChange(toDateKey(selected));
  };

  const confirmIos = () => {
    onChange(toDateKey(draft));
    setVisible(false);
  };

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
      <Pressable
        testID={`${testID}-trigger`}
        accessibilityRole="button"
        accessibilityLabel={`${label}${value ? `: ${value}` : ''}`}
        accessibilityHint={helper ?? undefined}
        onPress={openPicker}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
          borderColor: error ? colors.error : colors.border,
          borderRadius: radii.input,
          borderWidth: 1,
          flexDirection: 'row',
          justifyContent: 'space-between',
          minHeight: Math.max(touchTargets.androidMin, 52),
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[3],
        })}
      >
        <Text
          style={{
            color: value ? colors.ink : colors.muted,
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            fontVariant: ['tabular-nums'],
            lineHeight: typography.body.lineHeight,
          }}
        >
          {value || placeholder || t('dateField.placeholder')}
        </Text>
        <Text
          style={{
            color: colors.accent,
            fontFamily: typography.caption.fontFamily,
            fontSize: typography.caption.fontSize,
            lineHeight: typography.caption.lineHeight,
          }}
        >
          {t('dateField.choose')}
        </Text>
      </Pressable>

      {allowClear && value ? (
        <Pressable
          testID={`${testID}-clear`}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${t('dateField.clear')}`}
          onPress={() => onChange('')}
          style={{ minHeight: touchTargets.androidMin, justifyContent: 'center' }}
        >
          <Text
            style={{
              color: colors.accent,
              fontFamily: typography.label.fontFamily,
              fontSize: typography.label.fontSize,
              lineHeight: typography.label.lineHeight,
            }}
          >
            {t('dateField.clear')}
          </Text>
        </Pressable>
      ) : null}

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

      {visible && Platform.OS === 'android' ? (
        <DateTimePicker
          testID={`${testID}-picker`}
          value={draft}
          mode="date"
          display="default"
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onValueChange={handleAndroidValueChange}
          onDismiss={() => setVisible(false)}
        />
      ) : null}

      {Platform.OS === 'ios' ? (
        <Modal
          visible={visible}
          transparent
          animationType="fade"
          onRequestClose={() => setVisible(false)}
        >
          <View style={[styles.modalRoot, { backgroundColor: colors.overlay }]}>
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.sheet,
                  borderWidth: 1,
                  gap: spacing[3],
                  padding: spacing[5],
                },
              ]}
            >
              <Text
                accessibilityRole="header"
                style={{
                  color: colors.ink,
                  fontFamily: typography.cardTitle.fontFamily,
                  fontSize: typography.cardTitle.fontSize,
                  lineHeight: typography.cardTitle.lineHeight,
                }}
              >
                {label}
              </Text>
              <DateTimePicker
                testID={`${testID}-picker`}
                value={draft}
                mode="date"
                display="spinner"
                themeVariant={theme.isDark ? 'dark' : 'light'}
                style={styles.picker}
                maximumDate={maximumDate}
                minimumDate={minimumDate}
                onValueChange={(_event, selected) => {
                  if (selected) setDraft(selected);
                }}
              />
              <View style={[styles.actions, { gap: spacing[3] }]}>
                <Pressable
                  testID={`${testID}-cancel`}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.cancel')}
                  onPress={() => setVisible(false)}
                  style={{
                    alignItems: 'center',
                    borderColor: colors.border,
                    borderRadius: radii.button,
                    borderWidth: 1,
                    flex: 1,
                    justifyContent: 'center',
                    minHeight: touchTargets.androidMin,
                  }}
                >
                  <Text
                    style={{
                      color: colors.ink,
                      fontFamily: typography.label.fontFamily,
                      fontSize: typography.label.fontSize,
                      lineHeight: typography.label.lineHeight,
                    }}
                  >
                    {t('common.cancel')}
                  </Text>
                </Pressable>
                <Pressable
                  testID={`${testID}-confirm`}
                  accessibilityRole="button"
                  accessibilityLabel={t('dateField.confirm')}
                  onPress={confirmIos}
                  style={{
                    alignItems: 'center',
                    backgroundColor: colors.accent,
                    borderRadius: radii.button,
                    flex: 1,
                    justifyContent: 'center',
                    minHeight: touchTargets.androidMin,
                  }}
                >
                  <Text
                    style={{
                      color: colors.onAccent,
                      fontFamily: typography.label.fontFamily,
                      fontSize: typography.label.fontSize,
                      lineHeight: typography.label.lineHeight,
                    }}
                  >
                    {t('dateField.confirm')}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    paddingBottom: 32,
  },
  actions: {
    flexDirection: 'row',
  },
  picker: {
    alignSelf: 'stretch',
    height: 216,
  },
});
