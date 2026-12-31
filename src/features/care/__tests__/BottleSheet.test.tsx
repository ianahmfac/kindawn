import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { err, ok } from '@/lib/result';
import { TEST_IDS } from '../../../../tests/fixtures/factories';
import { TestProviders } from '../../../../tests/fixtures/render';

import { BottleSheet } from '../BottleSheet';
import type { BottleQuickLogData } from '../useBottleQuickLog';

const mockBack = jest.fn();
let mockBottleData: BottleQuickLogData;

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('../useBottleQuickLog', () => ({
  useBottleQuickLog: () => mockBottleData,
}));

const SNAPSHOT = {
  table: 'feedings' as const,
  id: '10000000-0000-7000-8000-000000000001',
  userId: TEST_IDS.userA,
  previous: null,
  current: null,
};

function createData(overrides: Partial<BottleQuickLogData> = {}): BottleQuickLogData {
  return {
    isLoading: false,
    activeChild: {
      id: TEST_IDS.child,
      space_id: TEST_IDS.space,
      name: 'Alya',
      birth_date: '2026-05-20',
      timezone: 'Asia/Jakarta',
    },
    defaults: { type: 'bottle_formula', volumeMl: 120 },
    saveBottle: jest.fn(async () => ok({ snapshot: SNAPSHOT, feedingId: SNAPSHOT.id })),
    undo: jest.fn(async () => undefined),
    ...overrides,
  };
}

function renderSheet() {
  return render(
    <TestProviders>
      <BottleSheet />
    </TestProviders>,
  );
}

describe('BottleSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBottleData = createData();
  });

  it('saves remembered defaults in one tap with no keyboard and offers Undo', async () => {
    await renderSheet();

    expect(screen.getByTestId('bottle-sheet')).toBeTruthy();
    expect(screen.getByTestId('bottle-type-bottle_formula').props.accessibilityState).toMatchObject(
      {
        selected: true,
      },
    );
    expect(screen.getByTestId('bottle-preset-120').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.queryByRole('textbox')).toBeNull();

    await fireEvent.press(screen.getByTestId('bottle-save'));
    await waitFor(() =>
      expect(mockBottleData.saveBottle).toHaveBeenCalledWith({
        type: 'bottle_formula',
        volumeMl: 120,
      }),
    );
    expect(screen.getByTestId('bottle-save').props.accessibilityState).toMatchObject({
      busy: false,
    });
    expect(screen.getByText('Botol 120 ml tersimpan')).toBeTruthy();
    expect(mockBack).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Urungkan' }));
    expect(mockBottleData.undo).toHaveBeenCalledWith(SNAPSHOT);
  });

  it('changes type, preset, and stepper without typing', async () => {
    mockBottleData = createData({
      defaults: { type: 'bottle_breast', volumeMl: 90 },
    });
    await renderSheet();

    await fireEvent.press(screen.getByTestId('bottle-type-bottle_formula'));
    await fireEvent.press(screen.getByTestId('bottle-preset-60'));
    await fireEvent.press(screen.getByTestId('bottle-volume-stepper-increase'));
    await fireEvent.press(screen.getByTestId('bottle-volume-stepper-increase'));
    expect(screen.getByRole('button', { name: 'Simpan 80 ml' })).toBeTruthy();

    await fireEvent.press(screen.getByTestId('bottle-save'));
    await waitFor(() =>
      expect(mockBottleData.saveBottle).toHaveBeenCalledWith({
        type: 'bottle_formula',
        volumeMl: 80,
      }),
    );
  });

  it('shows a calm error and stays on the sheet when saving fails', async () => {
    mockBottleData = createData({
      saveBottle: jest.fn(async () => err({ code: 'validation_failed' as const })),
    });
    await renderSheet();

    await fireEvent.press(screen.getByTestId('bottle-save'));
    expect(await screen.findByText('Catatan botol belum tersimpan. Coba lagi.')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('shows loading and missing-child states', async () => {
    mockBottleData = createData({ isLoading: true });
    const loading = await renderSheet();
    expect(screen.getByText('Memuat...')).toBeTruthy();
    await loading.unmount();

    mockBottleData = createData({ activeChild: null });
    await renderSheet();
    expect(screen.getByText('Belum ada profil anak')).toBeTruthy();
  });
});
