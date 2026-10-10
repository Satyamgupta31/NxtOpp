import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

declare const process: { env: { GOOGLE_WEB_CLIENT_ID?: string } };

const webClientId = process.env.GOOGLE_WEB_CLIENT_ID || '';
let configured = false;

function configureGoogle() {
  if (configured) return;
  if (!webClientId) throw new Error('Google Sign-In is not configured for this build.');
  GoogleSignin.configure({ webClientId, scopes: ['openid', 'email', 'profile'] });
  configured = true;
}

export async function signInWithGoogle(): Promise<string> {
  configureGoogle();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  try {
    const result = await GoogleSignin.signIn();
    if (result.type !== 'success' || !result.data.idToken) throw new Error('Google did not return an identity token.');
    return result.data.idToken;
  } catch (error: any) {
    if (error?.code === statusCodes.SIGN_IN_CANCELLED) throw new Error('Google sign-in was cancelled.');
    if (error?.code === statusCodes.IN_PROGRESS) throw new Error('Google sign-in is already in progress.');
    throw error;
  }
}
