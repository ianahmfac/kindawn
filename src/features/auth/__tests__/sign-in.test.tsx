import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { createFakeAuthService, TEST_SESSION } from '../../../../tests/fixtures/auth';
import { TestProviders } from '../../../../tests/fixtures/render';
import { err, ok } from '@/lib/result';

import AuthCallbackRoute from '../../../app/auth/callback';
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

jest.mock('expo-linking', () => ({
  createURL: (path: string) => `kindawn://${path}`,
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

  it('validates email, shows localized errors, and requests a magic link', async () => {
    const service = createFakeAuthService({
      requestEmailLink: jest.fn(async (email: string, _redirectTo: string) =>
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
    expect(service.requestEmailLink).toHaveBeenCalledWith(
      'siti@example.test',
      'kindawn://auth/callback',
    );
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

  it('explains the email link and lets the parent resend it', async () => {
    mockParams = { email: 'siti@example.test' };
    const service = createFakeAuthService();
    await renderWithSession(service, <VerifyEmailScreen />);
    await waitFor(() => expect(screen.getByTestId('verify-email-screen')).toBeTruthy());

    expect(screen.getByText(/Kami mengirim tautan masuk ke siti@example\.test/)).toBeTruthy();
    expect(screen.queryByTestId('verify-email-code-input')).toBeNull();

    await fireEvent.press(screen.getByTestId('verify-email-resend'));
    await waitFor(() => expect(screen.getByText('Tautan baru sudah dikirim.')).toBeTruthy());
    expect(service.requestEmailLink).toHaveBeenCalledWith(
      'siti@example.test',
      'kindawn://auth/callback',
    );
  });

  it('completes the magic-link callback and falls back to sign-in on error', async () => {
    mockParams = { code: 'code-123' };
    const successService = createFakeAuthService();
    const success = await renderWithSession(successService, <AuthCallbackRoute />);
    await waitFor(() => expect(successService.completeEmailLink).toHaveBeenCalledWith('code-123'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(onboarding)/profile'));
    await success.unmount();

    mockReplace.mockClear();
    mockParams = {};
    const missingService = createFakeAuthService();
    await renderWithSession(missingService, <AuthCallbackRoute />);
    expect(await screen.findByTestId('auth-error')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('auth-callback-back'));
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/sign-in');
    expect(missingService.completeEmailLink).not.toHaveBeenCalled();

    mockReplace.mockClear();
    mockParams = { code: 'expired' };
    const failService = createFakeAuthService({
      completeEmailLink: jest.fn(async (_code: string) => err('invalid_code' as const)),
    });
    await renderWithSession(failService, <AuthCallbackRoute />);
    expect(await screen.findByTestId('auth-error')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalledWith('/(onboarding)/profile');
    expect(TEST_SESSION.user.email).toBe('siti@example.test');
  });
});
