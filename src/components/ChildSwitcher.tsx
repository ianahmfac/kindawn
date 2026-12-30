import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/useTheme';

import { ListRow } from './ListRow';
import { Sheet } from './Sheet';

export type ChildOption = {
  id: string;
  name: string;
};

export type ChildSwitcherProps = {
  childOptions: ChildOption[];
  activeChildId: string | null;
  onSelect: (childId: string) => void;
  testID?: string;
};

export function ChildSwitcher({
  childOptions,
  activeChildId,
  onSelect,
  testID,
}: ChildSwitcherProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const [open, setOpen] = useState(false);

  const active =
    childOptions.find((child) => child.id === activeChildId) ?? childOptions[0] ?? null;
  if (!active) return null;

  if (childOptions.length === 1) {
    return (
      <Text
        testID={testID}
        accessibilityLabel={t('childSwitcher.current', { name: active.name })}
        style={{
          color: colors.ink,
          fontFamily: typography.cardTitle.fontFamily,
          fontSize: typography.cardTitle.fontSize,
          lineHeight: typography.cardTitle.lineHeight,
        }}
      >
        {active.name}
      </Text>
    );
  }

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={t('childSwitcher.switchFrom', { name: active.name })}
        accessibilityHint={t('childSwitcher.hint')}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          alignItems: 'center',
          backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
          borderWidth: 1,
          flexDirection: 'row',
          gap: spacing[2],
          justifyContent: 'center',
          minHeight: Math.max(touchTargets.androidMin, theme.isNight ? 64 : 48),
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[2],
        })}
      >
        <Text
          style={{
            color: colors.ink,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
          }}
        >
          {active.name}
        </Text>
        <Text
          style={{
            color: colors.accent,
            fontFamily: typography.caption.fontFamily,
            fontSize: typography.caption.fontSize,
            lineHeight: typography.caption.lineHeight,
          }}
        >
          {t('childSwitcher.change')}
        </Text>
      </Pressable>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t('childSwitcher.title')}
        testID={testID ? `${testID}-sheet` : undefined}
      >
        {childOptions.map((child) => (
          <ListRow
            key={child.id}
            label={child.name}
            selected={child.id === active.id}
            accessibilityLabel={t('childSwitcher.select', { name: child.name })}
            onPress={() => {
              onSelect(child.id);
              setOpen(false);
            }}
            testID={testID ? `${testID}-option-${child.id}` : undefined}
          />
        ))}
      </Sheet>
    </>
  );
}
