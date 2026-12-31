import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { PressableScale } from '@/components/PressableScale';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { useToast } from '@/components/Toast';
import { useTheme } from '@/design/useTheme';
import {
  BOTTLE_MAX_ML,
  BOTTLE_MIN_ML,
  BOTTLE_VOLUME_PRESETS_ML,
  BOTTLE_VOLUME_STEP_ML,
  type BottleType,
} from '@/domain/care';

import { useBottleQuickLog, type BottleQuickLogData } from './useBottleQuickLog';

const BOTTLE_TYPES: { value: BottleType; labelKey: string; testID: string }[] = [
  {
    value: 'bottle_breast',
    labelKey: 'care.bottleSheet.typeBreast',
    testID: 'bottle-type-bottle_breast',
  },
  {
    value: 'bottle_formula',
    labelKey: 'care.bottleSheet.typeFormula',
    testID: 'bottle-type-bottle_formula',
  },
];

export function BottleSheet() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const router = useRouter();
  const data = useBottleQuickLog();

  if (data.isLoading) {
    return (
      <Screen testID="bottle-sheet">
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color: theme.colors.muted,
            fontFamily: theme.typography.body.fontFamily,
            fontSize: theme.typography.body.fontSize,
            lineHeight: theme.typography.body.lineHeight,
          }}
        >
          {t('common.loading')}
        </Text>
      </Screen>
    );
  }

  if (!data.activeChild) {
    return (
      <Screen testID="bottle-sheet" title={t('care.bottleSheet.title')} scroll>
        <EmptyState
          title={t('care.bottleSheet.noChildTitle')}
          body={t('care.bottleSheet.noChildBody')}
          actionLabel={t('common.back')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  return <BottleForm data={data} childName={data.activeChild.name} />;
}

function BottleForm({ data, childName }: { data: BottleQuickLogData; childName: string }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const router = useRouter();
  const { showToast } = useToast();
  const [type, setType] = useState<BottleType>(data.defaults.type);
  const [volumeMl, setVolumeMl] = useState(data.defaults.volumeMl);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleSave = async () => {
    setBusy(true);
    setFailed(false);
    const result = await data.saveBottle({ type, volumeMl });
    setBusy(false);
    if (!result.ok) {
      setFailed(true);
      return;
    }
    showToast({
      message: t('care.bottleSheet.saved', { volume: volumeMl }),
      actionLabel: t('common.undo'),
      durationMs: 5000,
      onAction: () => {
        void data.undo(result.value.snapshot);
      },
    });
    router.back();
  };

  return (
    <Screen
      testID="bottle-sheet"
      title={t('care.bottleSheet.title')}
      subtitle={t('care.bottleSheet.subtitle', { name: childName })}
      scroll
      footer={
        <Button
          testID="bottle-save"
          label={t('care.bottleSheet.save', { volume: volumeMl })}
          loadingLabel={t('care.bottleSheet.saving')}
          loading={busy}
          disabled={busy}
          onPress={() => void handleSave()}
        />
      }
    >
      <View style={{ gap: spacing[3] }}>
        <Text
          style={{
            color: colors.ink,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
          }}
        >
          {t('care.bottleSheet.typeLabel')}
        </Text>
        <View style={[styles.row, { gap: spacing[3] }]}>
          {BOTTLE_TYPES.map((option) => {
            const selected = type === option.value;
            return (
              <PressableScale
                key={option.value}
                testID={option.testID}
                accessibilityRole="button"
                accessibilityLabel={t(option.labelKey)}
                accessibilityState={{ selected, disabled: busy }}
                disabled={busy}
                onPress={() => setType(option.value)}
                style={[
                  styles.choice,
                  {
                    backgroundColor: selected ? colors.surfaceMuted : colors.surface,
                    borderColor: selected ? colors.accent : colors.border,
                    borderRadius: radii.input,
                    borderWidth: 1,
                    minHeight: Math.max(touchTargets.androidMin, 52),
                    paddingHorizontal: spacing[4],
                    paddingVertical: spacing[3],
                  },
                ]}
              >
                <Text
                  style={{
                    color: colors.ink,
                    fontFamily: selected ? typography.label.fontFamily : typography.body.fontFamily,
                    fontSize: typography.body.fontSize,
                    lineHeight: typography.body.lineHeight,
                  }}
                >
                  {t(option.labelKey)}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      <Stepper
        testID="bottle-volume-stepper"
        label={t('care.bottleSheet.volumeLabel')}
        unit="ml"
        value={volumeMl}
        min={BOTTLE_MIN_ML}
        max={BOTTLE_MAX_ML}
        step={BOTTLE_VOLUME_STEP_ML}
        onChange={(next) => {
          setVolumeMl(next);
          setFailed(false);
        }}
      />

      <View style={{ gap: spacing[3] }}>
        <Text
          style={{
            color: colors.ink,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
          }}
        >
          {t('care.bottleSheet.presetsLabel')}
        </Text>
        <View style={[styles.wrap, { gap: spacing[2] }]}>
          {BOTTLE_VOLUME_PRESETS_ML.map((preset) => {
            const selected = volumeMl === preset;
            return (
              <PressableScale
                key={preset}
                testID={`bottle-preset-${preset}`}
                accessibilityRole="button"
                accessibilityLabel={t('care.bottleSheet.presetLabel', { volume: preset })}
                accessibilityState={{ selected, disabled: busy }}
                disabled={busy}
                onPress={() => {
                  setVolumeMl(preset);
                  setFailed(false);
                }}
                style={{
                  alignItems: 'center',
                  backgroundColor: selected ? colors.surfaceMuted : colors.surface,
                  borderColor: selected ? colors.accent : colors.border,
                  borderRadius: radii.md,
                  borderWidth: 1,
                  justifyContent: 'center',
                  minHeight: touchTargets.androidMin,
                  minWidth: 72,
                  paddingHorizontal: spacing[3],
                  paddingVertical: spacing[2],
                }}
              >
                <Text
                  style={{
                    color: colors.ink,
                    fontFamily: typography.label.fontFamily,
                    fontSize: typography.label.fontSize,
                    fontVariant: ['tabular-nums'],
                    lineHeight: typography.label.lineHeight,
                  }}
                >
                  {preset} ml
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {failed ? (
        <Text
          accessibilityRole="alert"
          style={{
            color: colors.error,
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
          }}
        >
          {t('care.bottleSheet.saveFailed')}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },
  choice: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
