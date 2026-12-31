import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChildSwitcher } from '@/components/ChildSwitcher';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { SyncBanner } from '@/components/SyncBanner';
import { useTheme } from '@/design/useTheme';
import { localDayKeyForTimestamp } from '@/domain/care';
import { formatDate, formatDuration, formatTime, formatVolume } from '@/lib/format';

import {
  buildCareTimelineEntries,
  groupCareTimelineByLocalDay,
  type CareTimelineEntry,
} from './today-data';
import { useTodayCareData } from './useTodayCareData';

function useNow(refreshMs = 30_000): number {
  const [nowMs, setNowMs] = useState(0);
  useEffect(() => {
    const update = () => setNowMs(Date.now());
    update();
    const timer = setInterval(update, refreshMs);
    return () => clearInterval(timer);
  }, [refreshMs]);
  return nowMs;
}

const QUICK_ACTIONS = [
  { key: 'bottle', route: '/log/bottle' },
  { key: 'nursing', route: '/log/nursing' },
  { key: 'pump', route: '/log/pump' },
  { key: 'diaper', route: '/log/diaper' },
  { key: 'sleep', route: '/log/sleep' },
] as const;

function SummaryRow({ label, value, testID }: { label: string; value: string; testID: string }) {
  const { theme } = useTheme();
  const { colors, spacing, typography } = theme;
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      testID={testID}
      style={[styles.summaryRow, { gap: spacing[2], paddingVertical: spacing[2] }]}
    >
      <Text
        style={{
          color: colors.muted,
          fontFamily: typography.caption.fontFamily,
          fontSize: typography.caption.fontSize,
          lineHeight: typography.caption.lineHeight,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          color: colors.ink,
          fontFamily: typography.label.fontFamily,
          fontSize: typography.label.fontSize,
          lineHeight: typography.label.lineHeight,
          textAlign: 'right',
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export function TodayScreen() {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;
  const router = useRouter();
  const data = useTodayCareData();
  const nowMs = useNow();
  const locale = i18n.language.startsWith('en') ? 'en' : 'id';

  if (data.isLoading) {
    return (
      <Screen testID="today-screen">
        <Text
          testID="today-loading"
          accessibilityLiveRegion="polite"
          style={{
            color: colors.muted,
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
          }}
        >
          {t('common.loading')}
        </Text>
      </Screen>
    );
  }

  const child = data.activeChild;
  const timeZone = child?.timezone ?? 'Asia/Jakarta';
  const profiles = new Map(data.profiles.map((profile) => [profile.user_id, profile.display_name]));
  const authorName = (userId: string | null): string => {
    if (!userId) return t('care.departedMember');
    return profiles.get(userId) ?? t('care.unknownMember');
  };
  const formatClock = (timestamp: string) => formatTime(timestamp, locale, timeZone);

  const latestFeeding = data.feedings[0] ?? null;
  const latestPump = data.pumpSessions[0] ?? null;
  const latestDiaper = data.diaperChanges[0] ?? null;
  const latestSleep = data.activeSleep ?? data.sleepSessions[0] ?? null;

  const feedingSummary = latestFeeding
    ? `${formatClock(latestFeeding.started_at)} · ${
        latestFeeding.method === 'nursing'
          ? `${t('care.method.nursing')} ${formatDuration(
              latestFeeding.left_seconds + latestFeeding.right_seconds,
              locale,
            )}`
          : `${t(`care.method.${latestFeeding.method}`)} ${formatVolume(
              latestFeeding.bottle_ml ?? 0,
              locale,
            )}`
      }`
    : t('care.notYet');

  const pumpSummary = latestPump
    ? `${formatClock(latestPump.started_at)} · ${formatVolume(
        latestPump.left_ml + latestPump.right_ml,
        locale,
      )}`
    : t('care.notYet');

  const diaperSummary = latestDiaper
    ? `${formatClock(latestDiaper.occurred_at)} · ${t(`care.diaperKind.${latestDiaper.kind}`)}`
    : t('care.notYet');

  const sleepSummary = latestSleep
    ? `${formatClock(latestSleep.started_at)} · ${
        latestSleep.ended_at === null
          ? t('care.sleepOngoing')
          : formatDuration(
              Math.max(
                0,
                Math.floor(
                  (Date.parse(latestSleep.ended_at) - Date.parse(latestSleep.started_at)) / 1000,
                ),
              ),
              locale,
            )
      }`
    : t('care.notYet');

  const timelineEntries = buildCareTimelineEntries({
    feedings: data.feedings,
    pumpSessions: data.pumpSessions,
    diaperChanges: data.diaperChanges,
    sleepSessions: data.sleepSessions,
  });
  const groups = groupCareTimelineByLocalDay(timelineEntries, timeZone);
  const todayKey = localDayKeyForTimestamp(new Date(nowMs).toISOString(), timeZone);

  const entryTitle = (entry: CareTimelineEntry): string => {
    if (entry.kind === 'feeding') return t(`care.method.${entry.row.method}`);
    if (entry.kind === 'pump') return t('care.pump');
    if (entry.kind === 'diaper') return t(`care.diaperKind.${entry.row.kind}`);
    return entry.row.ended_at === null ? t('care.sleepActive') : t('care.sleep');
  };

  const entryDetail = (entry: CareTimelineEntry): string | null => {
    if (entry.kind === 'feeding') {
      return entry.row.method === 'nursing'
        ? formatDuration(entry.row.left_seconds + entry.row.right_seconds, locale)
        : formatVolume(entry.row.bottle_ml ?? 0, locale);
    }
    if (entry.kind === 'pump') {
      return formatVolume(entry.row.left_ml + entry.row.right_ml, locale);
    }
    if (entry.kind === 'sleep') {
      if (entry.row.ended_at === null) return t('care.sleepOngoing');
      return formatDuration(
        Math.max(
          0,
          Math.floor((Date.parse(entry.row.ended_at) - Date.parse(entry.row.started_at)) / 1000),
        ),
        locale,
      );
    }
    return entry.row.note;
  };

  const activeElapsed = data.activeSleep
    ? formatDuration(
        Math.max(0, Math.floor((nowMs - Date.parse(data.activeSleep.started_at)) / 1000)),
        locale,
      )
    : '';

  return (
    <Screen
      testID="today-screen"
      title={t('today.title')}
      subtitle={t('today.subtitle')}
      scroll
      headerRight={
        data.children.length > 0 ? (
          <ChildSwitcher
            testID="today-child-switcher"
            childOptions={data.children.map((item) => ({ id: item.id, name: item.name }))}
            activeChildId={child?.id ?? null}
            onSelect={(childId) => void data.setActiveChild(childId)}
          />
        ) : null
      }
    >
      {data.error ? (
        <EmptyState
          testID="today-error"
          title={t('today.loadErrorTitle')}
          body={t('today.loadErrorBody')}
          actionLabel={t('common.retry')}
          onAction={data.retry}
        />
      ) : null}

      <SyncBanner view={data.syncView} onRetry={data.retry} />

      {data.activeSleep ? (
        <View
          testID="active-sleep-banner"
          accessible
          accessibilityLabel={t('care.activeSleepBanner', {
            time: formatClock(data.activeSleep.started_at),
            duration: activeElapsed,
          })}
          style={{
            backgroundColor: colors.surfaceMuted,
            borderColor: colors.accent,
            borderRadius: radii.card,
            borderWidth: 1,
            gap: spacing[1],
            padding: spacing[4],
          }}
        >
          <Text
            style={{
              color: colors.ink,
              fontFamily: typography.cardTitle.fontFamily,
              fontSize: typography.cardTitle.fontSize,
              lineHeight: typography.cardTitle.lineHeight,
            }}
          >
            {t('care.sleepActive')}
          </Text>
          <Text
            style={{
              color: colors.muted,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('care.activeSleepDetail', {
              time: formatClock(data.activeSleep.started_at),
              duration: activeElapsed,
            })}
          </Text>
        </View>
      ) : null}

      {!data.error ? (
        <>
          <View
            testID="today-summary"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.card,
              borderWidth: 1,
              paddingHorizontal: spacing[4],
              paddingVertical: spacing[2],
            }}
          >
            <SummaryRow
              label={t('care.summary.feeding')}
              value={feedingSummary}
              testID="summary-feeding"
            />
            <SummaryRow label={t('care.summary.pump')} value={pumpSummary} testID="summary-pump" />
            <SummaryRow
              label={t('care.summary.diaper')}
              value={diaperSummary}
              testID="summary-diaper"
            />
            <SummaryRow
              label={t('care.summary.sleep')}
              value={sleepSummary}
              testID="summary-sleep"
            />
          </View>

          <View style={{ gap: spacing[3] }}>
            <Text
              accessibilityRole="header"
              style={{
                color: colors.ink,
                fontFamily: typography.cardTitle.fontFamily,
                fontSize: typography.cardTitle.fontSize,
                lineHeight: typography.cardTitle.lineHeight,
              }}
            >
              {t('care.quickActionsTitle')}
            </Text>
            <View style={[styles.quickGrid, { gap: spacing[3] }]}>
              {QUICK_ACTIONS.map((action) => (
                <View key={action.key} style={styles.quickCell}>
                  <Button
                    testID={`quick-${action.key}`}
                    label={t(`care.quick.${action.key}`)}
                    variant="secondary"
                    accessibilityLabel={t(`care.quick.${action.key}`)}
                    onPress={() => router.push(action.route as Href)}
                  />
                </View>
              ))}
            </View>
          </View>

          <View style={{ gap: spacing[4] }}>
            <Text
              accessibilityRole="header"
              style={{
                color: colors.ink,
                fontFamily: typography.cardTitle.fontFamily,
                fontSize: typography.cardTitle.fontSize,
                lineHeight: typography.cardTitle.lineHeight,
              }}
            >
              {t('care.timelineTitle')}
            </Text>

            {timelineEntries.length === 0 ? (
              <EmptyState
                testID="today-empty"
                title={t('today.emptyTitle')}
                body={t('today.emptyBody')}
              />
            ) : (
              groups.map((group) => (
                <View key={group.dateKey} style={{ gap: spacing[2] }}>
                  <Text
                    accessibilityRole="header"
                    style={{
                      color: colors.muted,
                      fontFamily: typography.label.fontFamily,
                      fontSize: typography.label.fontSize,
                      lineHeight: typography.label.lineHeight,
                    }}
                  >
                    {group.dateKey === todayKey
                      ? t('care.todayLabel')
                      : formatDate(
                          `${group.dateKey}T12:00:00.000Z`,
                          locale,
                          { weekday: 'long', day: 'numeric', month: 'long' },
                          timeZone,
                        )}
                  </Text>
                  <View
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      borderRadius: radii.card,
                      borderWidth: 1,
                      paddingHorizontal: spacing[4],
                    }}
                  >
                    {group.entries.map((entry, index) => {
                      const detail = entryDetail(entry);
                      const author = authorName(entry.row.created_by);
                      const time = formatClock(entry.occurredAt);
                      const title = entryTitle(entry);
                      const label = [time, title, detail, t('care.byAuthor', { name: author })]
                        .filter(Boolean)
                        .join(', ');
                      return (
                        <View
                          key={entry.key}
                          testID={`timeline-entry-${entry.key}`}
                          accessible
                          accessibilityLabel={label}
                          style={[
                            styles.timelineRow,
                            {
                              borderBottomColor: colors.border,
                              borderBottomWidth: index === group.entries.length - 1 ? 0 : 1,
                              gap: spacing[2],
                              paddingVertical: spacing[3],
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: colors.muted,
                              fontFamily: typography.caption.fontFamily,
                              fontSize: typography.caption.fontSize,
                              fontVariant: ['tabular-nums'],
                              lineHeight: typography.caption.lineHeight,
                              minWidth: 56,
                            }}
                          >
                            {time}
                          </Text>
                          <View style={styles.timelineBody}>
                            <Text
                              style={{
                                color: colors.ink,
                                fontFamily: typography.label.fontFamily,
                                fontSize: typography.label.fontSize,
                                lineHeight: typography.label.lineHeight,
                              }}
                            >
                              {title}
                              {detail ? ` · ${detail}` : ''}
                            </Text>
                            <Text
                              style={{
                                color: colors.muted,
                                fontFamily: typography.caption.fontFamily,
                                fontSize: typography.caption.fontSize,
                                lineHeight: typography.caption.lineHeight,
                              }}
                            >
                              {t('care.byAuthor', { name: author })}
                              {entry.row.note && entry.kind !== 'diaper'
                                ? ` · ${entry.row.note}`
                                : ''}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  quickCell: {
    flexBasis: '40%',
    flexGrow: 1,
  },
  timelineRow: {
    flexDirection: 'row',
  },
  timelineBody: {
    flex: 1,
    gap: 2,
  },
});
