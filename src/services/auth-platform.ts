import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

import { err, ok, type Result } from '@/lib/result';
import { secureRandomBytes } from '@/lib/random';

import type { AuthErrorCode } from './auth';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function signInWithApplePlatform(): Promise<
  Result<{ idToken: string; rawNonce: string }, AuthErrorCode>
> {
  try {
    const available = await AppleAuthentication.isAvailableAsync();
    if (!available) return err('provider_unavailable');

    const rawNonce = bytesToHex(secureRandomBytes(16));
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce,
    );
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) return err('missing_identity_token');
    return ok({ idToken: credential.identityToken, rawNonce });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'ERR_REQUEST_CANCELED' || code === 'ERR_CANCELED') return err('cancelled');
    return err('provider_unavailable');
  }
}

export async function signInWithGooglePlatform(): Promise<
  Result<{ idToken: string }, AuthErrorCode>
> {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!webClientId) return err('provider_unavailable');
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined;

  try {
    GoogleSignin.configure({
      webClientId,
      iosClientId,
      offlineAccess: false,
    });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') return err('cancelled');
    const idToken = response.data.idToken;
    if (!idToken) return err('missing_identity_token');
    return ok({ idToken });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === statusCodes.SIGN_IN_CANCELLED) return err('cancelled');
    if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return err('provider_unavailable');
    return err('provider_unavailable');
  }
}
