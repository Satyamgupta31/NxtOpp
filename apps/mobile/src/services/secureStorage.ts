import * as Keychain from 'react-native-keychain';

const SERVICE = 'org.nxtopp.student.refresh-token';

export async function getStoredRefreshToken(): Promise<string | null> {
  const credentials = await Keychain.getGenericPassword({ service: SERVICE });
  return credentials ? credentials.password : null;
}

export async function storeRefreshToken(token: string): Promise<void> {
  await Keychain.setGenericPassword('nxtopp-session', token, {
    service: SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY
  });
}

export async function clearStoredRefreshToken(): Promise<void> {
  await Keychain.resetGenericPassword({ service: SERVICE });
}
