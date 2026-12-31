import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { deriveSyncView } from '@/services/sync/status';
import { TEST_IDS } from '../../../../tests/fixtures/factories';
import { TestProviders } from '../../../../tests/fixtures/render';

import { TodayScreen } from '../TodayScreen';
import type { TodayCareData } from '../useTodayCareData';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockTodayData: TodayCareData;

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, back: mockBack }),
}));

jest.mock('../useTodayCareData', () => ({
  useTodayCareData: () => mockTodayData,
}));

const CHILD_TWO = '44444444-4444-7444-8444-444444444444';
const PROFILE_TWO = '22222222-2222-7222-8222-222222222222';

function createData(overrides: Partial<TodayCareData> = {}): TodayCareData {
  const base: TodayCareData = {
    isLoading: false,
    error: null,
    activeChild: {
      id: TEST_IDS.child,
      space_id: TEST_IDS.space,
      name: 'Alya',
      birth_date: '2026-05-20',
      timezone: 'Asia/Jakarta',
    },
    children: [
      {
        id: TEST_IDS.child,
        space_id: TEST_IDS.space,
        name: 'Alya',
        birth_date: '2026-05-20',
        timezone: 'Asia/Jakarta',
      },
      {
        id: CHILD_TWO,
        space_id: TEST_IDS.space,
        name: 'Bima',
        birth_date: '2025-01-10',
        timezone: 'Asia/Jakarta',
      },
    ],
    profiles: [
      { user_id: TEST_IDS.userA, display_name: 'Siti' },
      { user_id: PROFILE_TWO, display_name: 'Budi' },
    ],
    feedings: [],
    pumpSessions: [],
    diaperChanges: [],
    sleepSessions: [],
    activeSleep: null,
    syncView: deriveSyncView({
      connected: true,
      lastSyncedAt: new Date('2026-12-30T01:00:00.000Z'),
    }),
    setActiveChild: jest.fn(async () => undefined),
    retry: jest.fn(),
  };
  return { ...base, ...overrides };
}

function renderScreen() {
  return render(
    <TestProviders>
      <TodayScreen />
    </TestProviders>,
  );
}

describe('TodayScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-30T01:20:00.000Z'));
    mockTodayData = createData();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows an honest empty state and four-part summary when there are no logs', async () => {
    await renderScreen();

    expect(screen.getByTestId('today-screen')).toBeTruthy();
    expect(screen.getByTestId('today-empty')).toBeTruthy();
    expect(screen.getByText('Belum ada catatan hari ini')).toBeTruthy();
    expect(screen.getByTestId('summary-feeding').props.accessibilityLabel).toBe(
      'Susu terakhir: Belum ada',
    );
    expect(screen.getByTestId('summary-pump').props.accessibilityLabel).toBe(
      'Pompa terakhir: Belum ada',
    );
    expect(screen.getByTestId('quick-bottle')).toBeTruthy();
    expect(screen.getByTestId('quick-nursing')).toBeTruthy();
    expect(screen.getByTestId('quick-pump')).toBeTruthy();
    expect(screen.getByTestId('quick-diaper')).toBeTruthy();
    expect(screen.getByTestId('quick-sleep')).toBeTruthy();
  });

  it('shows loading and error states with retry', async () => {
    mockTodayData = createData({ isLoading: true });
    const loadingView = await renderScreen();
    expect(screen.getByTestId('today-loading')).toBeTruthy();
    await loadingView.unmount();

    const retry = jest.fn();
    mockTodayData = createData({
      error: new Error('local read failed'),
      retry,
    });
    await renderScreen();
    expect(screen.getByTestId('today-error')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('renders latest summaries, active sleep banner, sync banner, timeline authors, and local-day grouping', async () => {
    mockTodayData = createData({
      feedings: [
        {
          id: 'f1',
          space_id: TEST_IDS.space,
          child_id: TEST_IDS.child,
          method: 'bottle_formula',
          started_at: '2026-12-30T01:00:00.000Z',
          ended_at: null,
          left_seconds: 0,
          right_seconds: 0,
          bottle_ml: 120,
          note: 'habis',
          created_by: TEST_IDS.userA,
          updated_by: TEST_IDS.userA,
          created_at: '2026-12-30T01:00:00.000Z',
          updated_at: '2026-12-30T01:00:00.000Z',
          deleted_at: null,
        },
      ],
      pumpSessions: [
        {
          id: 'p1',
          space_id: TEST_IDS.space,
          child_id: TEST_IDS.child,
          started_at: '2026-12-30T00:30:00.000Z',
          ended_at: '2026-12-30T00:50:00.000Z',
          left_ml: 60,
          right_ml: 50,
          note: null,
          created_by: PROFILE_TWO,
          updated_by: PROFILE_TWO,
          created_at: '2026-12-30T00:50:00.000Z',
          updated_at: '2026-12-30T00:50:00.000Z',
          deleted_at: null,
        },
      ],
      diaperChanges: [
        {
          id: 'd1',
          space_id: TEST_IDS.space,
          child_id: TEST_IDS.child,
          occurred_at: '2026-12-30T01:10:00.000Z',
          kind: 'mixed',
          note: null,
          created_by: null,
          updated_by: null,
          created_at: '2026-12-30T01:10:00.000Z',
          updated_at: '2026-12-30T01:10:00.000Z',
          deleted_at: null,
        },
      ],
      sleepSessions: [
        {
          id: 's1',
          space_id: TEST_IDS.space,
          child_id: TEST_IDS.child,
          started_at: '2026-12-30T01:30:00.000Z',
          ended_at: null,
          note: null,
          created_by: TEST_IDS.userA,
          updated_by: TEST_IDS.userA,
          created_at: '2026-12-30T01:30:00.000Z',
          updated_at: '2026-12-30T01:30:00.000Z',
          deleted_at: null,
        },
      ],
      activeSleep: {
        id: 's1',
        space_id: TEST_IDS.space,
        child_id: TEST_IDS.child,
        started_at: '2026-12-30T01:30:00.000Z',
        ended_at: null,
        note: null,
        created_by: TEST_IDS.userA,
        updated_by: TEST_IDS.userA,
        created_at: '2026-12-30T01:30:00.000Z',
        updated_at: '2026-12-30T01:30:00.000Z',
        deleted_at: null,
      },
      syncView: deriveSyncView({
        online: false,
        pendingCount: 2,
        lastSyncedAt: new Date('2026-12-30T00:00:00.000Z'),
      }),
    });
    await renderScreen();

    expect(screen.getByTestId('summary-feeding').props.accessibilityLabel).toContain(
      'Botol formula',
    );
    expect(screen.getByTestId('summary-feeding').props.accessibilityLabel).toContain('120 ml');
    expect(screen.getByTestId('summary-pump').props.accessibilityLabel).toContain('110 ml');
    expect(screen.getByTestId('summary-diaper').props.accessibilityLabel).toContain('Campuran');
    expect(screen.getByTestId('summary-sleep').props.accessibilityLabel).toContain(
      'Masih berlangsung',
    );
    expect(screen.getByTestId('active-sleep-banner')).toBeTruthy();
    expect(screen.getByTestId('sync-banner')).toBeTruthy();

    expect(screen.getByTestId('timeline-entry-diaper:d1').props.accessibilityLabel).toContain(
      'oleh Anggota yang keluar',
    );
    expect(screen.getByTestId('timeline-entry-feeding:f1').props.accessibilityLabel).toContain(
      'oleh Siti',
    );
    expect(screen.getByTestId('timeline-entry-pump:p1').props.accessibilityLabel).toContain(
      'oleh Budi',
    );
    expect(screen.getAllByText('Hari ini').length).toBeGreaterThan(0);
  });

  it('routes quick actions and switches the active child through local preferences', async () => {
    await renderScreen();

    const expectedRoutes: Record<string, string> = {
      bottle: '/log/bottle',
      nursing: '/log/nursing',
      pump: '/log/pump',
      diaper: '/log/diaper',
      sleep: '/log/sleep',
    };
    for (const [key, route] of Object.entries(expectedRoutes)) {
      await fireEvent.press(screen.getByTestId(`quick-${key}`));
      expect(mockPush).toHaveBeenLastCalledWith(route);
    }

    await fireEvent.press(screen.getByRole('button', { name: 'Ganti anak dari Alya' }));
    await waitFor(() => expect(screen.getByText('Pilih anak')).toBeTruthy());
    await fireEvent.press(screen.getByTestId(`today-child-switcher-option-${CHILD_TWO}`));
    expect(mockTodayData.setActiveChild).toHaveBeenCalledWith(CHILD_TWO);
  });
});
