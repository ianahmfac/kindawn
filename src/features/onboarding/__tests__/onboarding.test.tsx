import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { err, ok } from '@/lib/result';
import { createFakeAuthService, TEST_SESSION } from '../../../../tests/fixtures/auth';
import { TestProviders } from '../../../../tests/fixtures/render';
import { SessionProvider } from '@/features/auth/SessionProvider';
import {
  resolveDeviceTimeZone,
  validateChildInput,
  validateProfileInput,
  validateSpaceName,
} from '@/domain/onboarding/validation';

import { ChildScreen } from '../ChildScreen';
import { CreateSpaceScreen } from '../CreateSpaceScreen';
import { OnboardingProvider } from '../OnboardingProvider';
import type { OnboardingBackend } from '../onboarding-service';
import { ProfileScreen } from '../ProfileScreen';
import { ReadyScreen } from '../ReadyScreen';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string | string[] | undefined> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

function createFakeBackend(overrides: Partial<OnboardingBackend> = {}): OnboardingBackend & {
  [K in keyof OnboardingBackend]: jest.Mock;
} {
  return {
    isComplete: jest.fn(async () => false),
    saveProfile: jest.fn(async () => ok(undefined)),
    createSpace: jest.fn(async (name: string) =>
      ok({ id: 'space-1', name, role: 'owner' as const }),
    ),
    createChild: jest.fn(async (input) => ok({ id: 'child-1', name: input.name })),
    setActiveChild: jest.fn(async () => ok(undefined)),
    markComplete: jest.fn(async () => ok(undefined)),
    ...overrides,
  } as OnboardingBackend & { [K in keyof OnboardingBackend]: jest.Mock };
}

function renderOnboarding(backend: OnboardingBackend, node: ReactNode) {
  const auth = createFakeAuthService({ session: TEST_SESSION });
  return render(
    <TestProviders>
      <SessionProvider service={auth}>
        <OnboardingProvider backend={backend}>{node}</OnboardingProvider>
      </SessionProvider>
    </TestProviders>,
  );
}

describe('onboarding validation', () => {
  it('requires a trimmed display name and adult confirmation', () => {
    expect(validateProfileInput({ displayName: '   ', adultConfirmed: true })).toEqual(
      err({ displayName: 'required' }),
    );
    expect(validateProfileInput({ displayName: 'Siti', adultConfirmed: false })).toEqual(
      err({ adultConfirmed: 'adult_required' }),
    );
    expect(validateProfileInput({ displayName: ' Siti ', adultConfirmed: true })).toEqual(
      ok({ displayName: 'Siti', adultConfirmed: true }),
    );
    expect(validateProfileInput({ displayName: 'a'.repeat(61), adultConfirmed: true })).toEqual(
      err({ displayName: 'too_long' }),
    );
    expect(validateSpaceName('  ')).toEqual(err({ spaceName: 'required' }));
    expect(validateSpaceName(' Rumah Kami ')).toEqual(ok('Rumah Kami'));
  });

  it('validates child dates, due-date range, sex, and timezone', () => {
    const valid = validateChildInput(
      {
        name: ' Alya ',
        birthDate: '2026-05-20',
        dueDate: '2026-05-25',
        sexForGrowth: 'female',
        timezone: 'Asia/Jakarta',
      },
      '2026-12-30',
    );
    expect(valid).toEqual(
      ok({
        name: 'Alya',
        birthDate: '2026-05-20',
        dueDate: '2026-05-25',
        sexForGrowth: 'female',
        timezone: 'Asia/Jakarta',
      }),
    );

    expect(
      validateChildInput(
        {
          name: '',
          birthDate: '2026-05-20',
          dueDate: '2026-02-30',
          sexForGrowth: '',
          timezone: 'Mars/Olympus',
        },
        '2026-12-30',
      ),
    ).toEqual(
      err({
        name: 'required',
        dueDate: 'invalid_date',
        sexForGrowth: 'required',
        timezone: 'invalid_timezone',
      }),
    );

    expect(
      validateChildInput(
        {
          name: 'Alya',
          birthDate: '2027-01-01',
          dueDate: null,
          sexForGrowth: 'female',
          timezone: 'Asia/Jakarta',
        },
        '2026-12-30',
      ),
    ).toEqual(err({ birthDate: 'birth_date_future' }));

    expect(
      validateChildInput(
        {
          name: 'Alya',
          birthDate: '2026-05-20',
          dueDate: '2026-04-28',
          sexForGrowth: 'male',
          timezone: 'Asia/Jakarta',
        },
        '2026-12-30',
      ),
    ).toEqual(err({ dueDate: 'due_date_range' }));

    expect(resolveDeviceTimeZone()).toMatch(/^[A-Za-z_]+\/[A-Za-z_]+$/);
  });
});

describe('onboarding flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
  });

  it('saves the adult-confirmed profile and advances', async () => {
    const backend = createFakeBackend();
    await renderOnboarding(backend, <ProfileScreen />);

    await fireEvent.press(screen.getByTestId('profile-submit'));
    expect(await screen.findByText('Wajib diisi.')).toBeTruthy();
    expect(backend.saveProfile).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('profile-name-input'), ' Siti ');
    await fireEvent.press(screen.getByTestId('profile-adult-checkbox'));
    await fireEvent.press(screen.getByTestId('profile-submit'));

    await waitFor(() =>
      expect(backend.saveProfile).toHaveBeenCalledWith(TEST_SESSION.user.id, 'Siti'),
    );
    expect(mockPush).toHaveBeenCalledWith('/(onboarding)/create-space');
  });

  it('shows a localized error when profile saving fails', async () => {
    const backend = createFakeBackend({
      saveProfile: jest.fn(async () => err('save_profile_failed' as const)),
    });
    await renderOnboarding(backend, <ProfileScreen />);

    await fireEvent.changeText(screen.getByTestId('profile-name-input'), 'Siti');
    await fireEvent.press(screen.getByTestId('profile-adult-checkbox'));
    await fireEvent.press(screen.getByTestId('profile-submit'));

    expect(await screen.findByText('Nama belum tersimpan. Coba lagi.')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('creates the family space and passes its id to the child step', async () => {
    const backend = createFakeBackend();
    await renderOnboarding(backend, <CreateSpaceScreen />);

    await fireEvent.press(screen.getByTestId('space-submit'));
    expect(await screen.findByText('Wajib diisi.')).toBeTruthy();
    expect(backend.createSpace).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('space-name-input'), '  Rumah Kami  ');
    await fireEvent.press(screen.getByTestId('space-submit'));

    await waitFor(() => expect(backend.createSpace).toHaveBeenCalledWith('Rumah Kami'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(onboarding)/child',
      params: { spaceId: 'space-1', spaceName: 'Rumah Kami' },
    });
  });

  it('saves a valid child profile locally and advances to ready', async () => {
    mockParams = { spaceId: 'space-1', spaceName: 'Rumah Kami' };
    const backend = createFakeBackend();
    await renderOnboarding(backend, <ChildScreen />);

    await fireEvent.changeText(screen.getByTestId('child-name-input'), 'Alya');
    await fireEvent.changeText(screen.getByTestId('child-birth-date-input'), '2026-05-20');
    await fireEvent.press(screen.getByTestId('child-sex-female'));
    await fireEvent.press(screen.getByTestId('child-submit'));

    await waitFor(() =>
      expect(backend.createChild).toHaveBeenCalledWith(
        {
          name: 'Alya',
          birthDate: '2026-05-20',
          dueDate: null,
          sexForGrowth: 'female',
          timezone: expect.any(String),
          spaceId: 'space-1',
        },
        TEST_SESSION.user.id,
      ),
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(onboarding)/ready',
      params: { childName: 'Alya', spaceName: 'Rumah Kami' },
    });
  });

  it('shows field errors for invalid child dates', async () => {
    mockParams = { spaceId: 'space-1', spaceName: 'Rumah Kami' };
    const backend = createFakeBackend();
    await renderOnboarding(backend, <ChildScreen />);

    await fireEvent.changeText(screen.getByTestId('child-name-input'), 'Alya');
    await fireEvent.changeText(screen.getByTestId('child-birth-date-input'), '2026-02-30');
    await fireEvent.press(screen.getByTestId('child-submit'));

    expect(await screen.findByText('Gunakan format YYYY-MM-DD.')).toBeTruthy();
    expect(backend.createChild).not.toHaveBeenCalled();
  });

  it('marks onboarding complete from the ready screen and enters the tabs', async () => {
    mockParams = { childName: 'Alya', spaceName: 'Rumah Kami' };
    const backend = createFakeBackend();
    await renderOnboarding(backend, <ReadyScreen />);

    expect(screen.getByText('Alya siap dicatat di Rumah Kami.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ready-start'));

    await waitFor(() => expect(backend.markComplete).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)'));
  });
});
