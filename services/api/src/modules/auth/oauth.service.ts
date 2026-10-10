import { createHash, createHmac, randomBytes, randomUUID } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../middleware/error';
import { env } from '../../config/env';
import { AuthService } from './auth.service';

export type OAuthProvider = 'GOOGLE' | 'ORCID';
type OAuthIntent = 'LOGIN' | 'LINK';

function requireOAuthConfig(provider: OAuthProvider) {
  if (provider !== 'GOOGLE' && provider !== 'ORCID') throw new AppError(404, 'OAUTH_PROVIDER_UNSUPPORTED', 'This OAuth provider is not supported.');
  if (!env.oauth.stateSecret) throw new AppError(503, 'OAUTH_NOT_CONFIGURED', 'OAuth state protection is not configured.');
  if (provider === 'GOOGLE' && (!env.oauth.googleClientId || !env.oauth.googleClientSecret || !env.oauth.googleRedirectUri)) {
    throw new AppError(503, 'GOOGLE_NOT_CONFIGURED', 'Google sign-in is not configured.');
  }
  if (provider === 'ORCID' && (!env.oauth.orcidClientId || !env.oauth.orcidClientSecret || !env.oauth.orcidRedirectUri)) {
    throw new AppError(503, 'ORCID_NOT_CONFIGURED', 'ORCID sign-in is not configured.');
  }
}

function stateHash(state: string) {
  return createHmac('sha256', env.oauth.stateSecret).update(state).digest('hex');
}

function base64Url(value: Buffer) { return value.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, ''); }

export class OAuthService {
  static async verifyGoogleIdToken(idToken: string) {
    const audiences = [env.oauth.googleWebClientId, env.oauth.googleAndroidClientId, env.oauth.googleIosClientId].filter(Boolean);
    if (!audiences.length) throw new AppError(503, 'GOOGLE_NOT_CONFIGURED', 'Google client IDs are not configured.');
    let ticket;
    try {
      ticket = await new OAuth2Client().verifyIdToken({ idToken, audience: audiences });
    } catch {
      throw new AppError(401, 'GOOGLE_IDENTITY_INVALID', 'Google identity verification failed.');
    }
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.iss || !['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss) || (payload.exp ?? 0) <= Math.floor(Date.now() / 1000)) {
      throw new AppError(401, 'GOOGLE_IDENTITY_INVALID', 'Google identity verification failed.');
    }
    if (!payload.email || payload.email_verified !== true) throw new AppError(401, 'GOOGLE_EMAIL_UNVERIFIED', 'Google account email is not verified.');
    return { provider: 'GOOGLE', issuer: 'https://accounts.google.com', subject: payload.sub, email: payload.email, name: payload.name };
  }

  static async start(provider: OAuthProvider, intent: OAuthIntent, userId?: string) {
    requireOAuthConfig(provider);
    const state = base64Url(randomBytes(32));
    const codeVerifier = base64Url(randomBytes(32));
    const challenge = base64Url(createHash('sha256').update(codeVerifier).digest());
    const redirectUri = provider === 'GOOGLE' ? env.oauth.googleRedirectUri : env.oauth.orcidRedirectUri;
    await prisma.oAuthState.create({ data: { id: randomUUID(), stateHash: stateHash(state), provider, intent, userId: userId || null, codeVerifier, redirectUri, expiresAt: new Date(Date.now() + 10 * 60 * 1000) } });
    const params = new URLSearchParams({ client_id: provider === 'GOOGLE' ? env.oauth.googleClientId : env.oauth.orcidClientId, response_type: 'code', redirect_uri: redirectUri, state, code_challenge: challenge, code_challenge_method: 'S256' });
    if (provider === 'GOOGLE') {
      params.set('scope', 'openid email profile'); params.set('access_type', 'offline'); params.set('prompt', 'select_account');
      return { authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` };
    }
    params.set('scope', 'openid /authenticate');
    return { authorizationUrl: `${env.oauth.orcidAuthorizeUrl}?${params.toString()}` };
  }

  private static async consumeState(provider: OAuthProvider, state: string) {
    if (!state) throw new AppError(400, 'OAUTH_STATE_INVALID', 'OAuth state is invalid.');
    const hash = stateHash(state);
    const updated = await prisma.oAuthState.updateMany({ where: { stateHash: hash, provider, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
    if (updated.count !== 1) throw new AppError(400, 'OAUTH_STATE_INVALID', 'OAuth state is invalid or expired.');
    const record = await prisma.oAuthState.findUnique({ where: { stateHash: hash } });
    if (!record) throw new AppError(400, 'OAUTH_STATE_INVALID', 'OAuth state is invalid.');
    return record;
  }

  static async callback(provider: OAuthProvider, code: string, state: string) {
    requireOAuthConfig(provider);
    if (!code) throw new AppError(400, 'OAUTH_CODE_MISSING', 'OAuth authorization code is missing.');
    const oauthState = await this.consumeState(provider, state);
    const identity = provider === 'GOOGLE' ? await this.exchangeGoogle(code, oauthState.codeVerifier, oauthState.redirectUri) : await this.exchangeOrcid(code, oauthState.codeVerifier, oauthState.redirectUri);
    if (oauthState.intent === 'LINK') {
      if (!oauthState.userId) throw new AppError(400, 'OAUTH_STATE_INVALID', 'OAuth link state is invalid.');
      await AuthService.linkIdentity(oauthState.userId, identity);
      return { linked: true };
    }
    return AuthService.authenticateIdentity(identity);
  }

  private static async exchangeGoogle(code: string, codeVerifier: string, redirectUri: string) {
    const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: env.oauth.googleClientId, client_secret: env.oauth.googleClientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: codeVerifier }) });
    if (!response.ok) throw new AppError(401, 'GOOGLE_OAUTH_FAILED', 'Google authorization could not be completed.');
    const body = await response.json() as { id_token?: string };
    if (!body.id_token) throw new AppError(401, 'GOOGLE_ID_TOKEN_MISSING', 'Google did not return an identity token.');
    return this.verifyGoogleIdToken(body.id_token);
  }

  private static async exchangeOrcid(code: string, codeVerifier: string, redirectUri: string) {
    const response = await fetch(env.oauth.orcidTokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams({ client_id: env.oauth.orcidClientId, client_secret: env.oauth.orcidClientSecret, grant_type: 'authorization_code', redirect_uri: redirectUri, code, code_verifier: codeVerifier }) });
    if (!response.ok) throw new AppError(401, 'ORCID_OAUTH_FAILED', 'ORCID authorization could not be completed.');
    const body = await response.json() as { orcid?: string; name?: { given_names?: string; family_name?: string } };
    if (!body.orcid || !/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(body.orcid)) throw new AppError(401, 'ORCID_IDENTITY_INVALID', 'ORCID identity verification failed.');
    const issuer = new URL(env.oauth.orcidTokenUrl).origin;
    return { provider: 'ORCID', issuer, subject: body.orcid, name: [body.name?.given_names, body.name?.family_name].filter(Boolean).join(' ') || null };
  }
}
