import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { createFakeAuthService, TEST_SESSION } from '../../../../tests/fixtures/auth';
import { TestProviders } from '../../../../tests/fixtures/render';
import { ok, err } from '@/lib/result';

import { SessionProvider } from '../SessionProvider';
import { SignInScreen } from '../SignInScreen';
import { VerifyEmailScreen } from '../VerifyEmailScreen';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string | string[] | undefined> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

function renderWithSession(service: ReturnType<typeof createFakeAuthService>, node: ReactNode) {
  return render(
    <TestProviders>
      <SessionProvider service={service}>{node}</SessionProvider>
    </TestProviders>,
  );
}

describe('auth screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
  });

  it('shows sign-in options and signs in with Google or Apple', async () => {
    const service = createFakeAuthService();
    await renderWithSession(service, <SignInScreen />);

    await waitFor(() => expect(screen.getByTestId('sign-in-screen')).toBeTruthy());
    expect(screen.getByText('Masuk ke Kindawn')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lanjut dengan Google' })).toBeTruthy();

    await fireEvent.press(screen.getByTestId('sign-in-google'));
    await waitFor(() => expect(service.signInWithGoogle).toHaveBeenCalledTimes(1));
    expect(mockReplace).toHaveBeenCalledWith('/(onboarding)/profile');

    if (Platform.OS === 'ios') {
      await fireEvent.press(screen.getByTestId('sign-in-apple'));
      await waitFor(() => expect(service.signInWithApple).toHaveBeenCalledTimes(1));
    }
  });

  it('validates email, shows localized errors, and navigates to code verification', async () => {
    const service = createFakeAuthService({
      requestEmailOtp: jest.fn(async (email: string) =>
        email.includes('@') ? ok({ sent: true as const }) : err('invalid_email' as const),
      ),
    });
    await renderWithSession(service, <SignInScreen />);
    await waitFor(() => expect(screen.getByTestId('sign-in-screen')).toBeTruthy());

    await fireEvent.changeText(screen.getByTestId('sign-in-email-input'), 'bukan-email');
    await fireEvent.press(screen.getByTestId('sign-in-send-code'));
    await waitFor(() => expect(screen.getByTestId('auth-error')).toBeTruthy());
    expect(screen.getByText('Alamat email belum benar.')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('sign-in-email-input'), ' Siti@Example.TEST ');
    await fireEvent.press(screen.getByTestId('sign-in-send-code'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(auth)/verify-email',
      params: { email: 'siti@example.test' },
    });
  });

  it('shows the unavailable state when server configuration is missing', async () => {
    const service = createFakeAuthService({
      getSession: jest.fn(async () => err('missing_supabase_config' as const)),
    });
    await renderWithSession(service, <SignInScreen />);

    await waitFor(() => expect(screen.getByTestId('sign-in-unavailable')).toBeTruthy());
    expect(screen.getByText('Server belum diatur')).toBeTruthy();
    expect(screen.queryByTestId('sign-in-google')).toBeNull();
  });

  it('verifies the email code and maps invalid codes to calm copy', async () => {
    mockParams = { email: 'siti@example.test' };
    const service = createFakeAuthService({
      verifyEmailOtp: jest.fn(async (_email: string, token: string) =>
        token === '123456' ? ok(TEST_SESSION) : err('invalid_code' as const),
      ),
    });
    await renderWithSession(service, <VerifyEmailScreen />);
    await waitFor(() => expect(screen.getByTestId('verify-email-screen')).toBeTruthy());

    await fireEvent.changeText(screen.getByTestId('verify-email-code-input'), '000000');
    await fireEvent.press(screen.getByTestId('verify-email-submit'));
    await waitFor(() => expect(screen.getByTestId('auth-error')).toBeTruthy());
    expect(screen.getByText('Kode tidak cocok atau sudah kedaluwarsa.')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('verify-email-code-input'), '123456');
    await fireEvent.press(screen.getByTestId('verify-email-submit'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(onboarding)/profile'));
    expect(service.verifyEmailOtp).toHaveBeenLastCalledWith('siti@example.test', '123456');
  });

  it('asks for an email again when verification opens without one', async () => {
    mockParams = {};
    const service = createFakeAuthService();
    await renderWithSession(service, <VerifyEmailScreen />);

    expect(screen.getByTestId('verify-email-missing')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ganti email' }));
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/sign-in');
  });
});
