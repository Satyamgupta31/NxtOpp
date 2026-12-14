import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { AppError } from '../../middleware/error';
import { env } from '../../config/env';
import { OAuthService } from './oauth.service';
import { RbacService } from '../rbac/rbac.service';

function getCookie(req: Request, name: string): string | undefined {
  const cookie = req.headers.cookie;
  if (!cookie) return undefined;

  return cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function isWebClient(req: Request): boolean {
  return req.get('X-NxtOpp-Client') === 'web';
}

function validateCookieOrigin(req: Request): void {
  const origin = req.headers.origin;
  if (origin) {
    if (env.corsOrigin !== '*') {
      const allowed = env.corsOrigin.split(',').map((o) => o.trim());
      if (!allowed.includes(origin)) {
        throw new AppError(403, 'CSRF_DETECTED', 'Cross-origin cookie requests are forbidden');
      }
    }
  } else if (req.headers.referer) {
    try {
      const refererOrigin = new URL(req.headers.referer).origin;
      if (env.corsOrigin !== '*') {
        const allowed = env.corsOrigin.split(',').map((o) => o.trim());
        if (!allowed.includes(refererOrigin)) {
          throw new AppError(403, 'CSRF_DETECTED', 'Cross-origin cookie requests are forbidden');
        }
      }
    } catch {
      throw new AppError(403, 'CSRF_DETECTED', 'Invalid referer header');
    }
  }
}

function refreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: env.nodeEnv === 'production',
    path: '/api/v1/auth'
  };
}

export class AuthController {
  private static sendAuthResponse(req: Request, res: Response, status: number, result: any) {
    if (!result.refreshToken) {
      res.status(status).json({ success: true, data: result });
      return;
    }
    const isCookieAuth = !req.body?.refreshToken && Boolean(getCookie(req, 'nxtopp_refresh_token'));
    if (isWebClient(req) || isCookieAuth) {
      res.cookie('nxtopp_refresh_token', result.refreshToken, refreshCookieOptions());
      const { refreshToken: _refreshToken, ...data } = result;
      res.status(status).json({ success: true, data });
      return;
    }

    res.status(status).json({ success: true, data: result });
  }

  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.register(req.body);
      AuthController.sendAuthResponse(req, res, 201, result);
    } catch (error) {
      next(error);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.login(req.body);
      AuthController.sendAuthResponse(req, res, 200, result);
    } catch (error) {
      next(error);
    }
  }

  static async refreshToken(req: Request, res: Response, next: NextFunction) {
    try {
      const isCookieAuth = !req.body?.refreshToken && Boolean(getCookie(req, 'nxtopp_refresh_token'));
      if (isCookieAuth) {
        validateCookieOrigin(req);
      }

      const refreshToken = req.body?.refreshToken || getCookie(req, 'nxtopp_refresh_token');
      if (!refreshToken) throw new AppError(401, 'UNAUTHORIZED', 'Refresh token is required');

      const result = await AuthService.refreshToken(refreshToken);
      AuthController.sendAuthResponse(req, res, 200, result);
    } catch (error) {
      next(error);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const isCookieAuth = !req.body?.refreshToken && Boolean(getCookie(req, 'nxtopp_refresh_token'));
      if (isCookieAuth) {
        validateCookieOrigin(req);
      }

      const refreshToken = req.body?.refreshToken || getCookie(req, 'nxtopp_refresh_token');
      if (refreshToken) await AuthService.logout(refreshToken);
      if (isWebClient(req) || Boolean(getCookie(req, 'nxtopp_refresh_token'))) {
        res.clearCookie('nxtopp_refresh_token', refreshCookieOptions());
      }

      res.status(200).json({
        success: true,
        data: { message: 'Logged out successfully' }
      });
    } catch (error) {
      next(error);
    }
  }

  static async logoutAll(req: Request, res: Response, next: NextFunction) {
    try {
      await AuthService.logoutAll(req.user!.id);
      if (isWebClient(req) || Boolean(getCookie(req, 'nxtopp_refresh_token'))) {
        res.clearCookie('nxtopp_refresh_token', refreshCookieOptions());
      }
      res.status(200).json({ success: true, data: { message: 'All sessions logged out successfully' } });
    } catch (error) {
      next(error);
    }
  }

  static async verifyEmail(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.verifyEmail(req.body.challengeId, req.body.code);
      AuthController.sendAuthResponse(req, res, 200, result);
    } catch (error) { next(error); }
  }

  static async resendVerification(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.resendVerification(req.body.challengeId);
      res.status(200).json({ success: true, data: result });
    } catch (error) { next(error); }
  }

  static async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.requestPasswordReset(req.body.email);
      res.status(200).json({ success: true, data: result });
    } catch (error) { next(error); }
  }

  static async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      await AuthService.resetPassword(req.body.challengeId, req.body.code, req.body.password);
      res.status(200).json({ success: true, data: { message: 'Password reset successfully.' } });
    } catch (error) { next(error); }
  }

  static async oauthStart(req: Request, res: Response, next: NextFunction) {
    try {
      const provider = String(req.params.provider).toUpperCase() as 'GOOGLE' | 'ORCID';
      const intent = req.body?.intent === 'LINK' ? 'LINK' : 'LOGIN';
      const result = await OAuthService.start(provider, intent, intent === 'LINK' ? req.user?.id : undefined);
      res.status(200).json({ success: true, data: result });
    } catch (error) { next(error); }
  }

  static async oauthLinkStart(req: Request, res: Response, next: NextFunction) {
    try {
      const provider = String(req.params.provider).toUpperCase() as 'GOOGLE' | 'ORCID';
      const result = await OAuthService.start(provider, 'LINK', req.user!.id);
      res.status(200).json({ success: true, data: result });
    } catch (error) { next(error); }
  }

  static async oauthCallback(req: Request, res: Response, next: NextFunction) {
    try {
      const provider = String(req.params.provider).toUpperCase() as 'GOOGLE' | 'ORCID';
      const result = await OAuthService.callback(provider, String(req.query.code || ''), String(req.query.state || ''));
      if ('accessToken' in result) AuthController.sendAuthResponse(req, res, 200, result);
      else res.status(200).json({ success: true, data: result });
    } catch (error) { next(error); }
  }

  static async googleIdToken(req: Request, res: Response, next: NextFunction) {
    try {
      const identity = await OAuthService.verifyGoogleIdToken(req.body.idToken);
      const result = await AuthService.authenticateIdentity(identity);
      AuthController.sendAuthResponse(req, res, 200, result);
    } catch (error) { next(error); }
  }

  static async googleLinkIdToken(req: Request, res: Response, next: NextFunction) {
    try {
      const identity = await OAuthService.verifyGoogleIdToken(req.body.idToken);
      const result = await AuthService.linkIdentity(req.user!.id, identity);
      res.status(200).json({ success: true, data: result });
    } catch (error) { next(error); }
  }

  static async identities(req: Request, res: Response, next: NextFunction) {
    try { res.status(200).json({ success: true, data: await AuthService.listIdentities(req.user!.id) }); } catch (error) { next(error); }
  }

  static async unlinkIdentity(req: Request, res: Response, next: NextFunction) {
    try { res.status(200).json({ success: true, data: await AuthService.unlinkIdentity(req.user!.id, String(req.params.provider).toUpperCase()) }); } catch (error) { next(error); }
  }

  static async verifyInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const token = req.query.token as string;
      const result = await RbacService.verifyInvitationToken(token);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async acceptInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RbacService.acceptStaffInvitation(req.body);
      AuthController.sendAuthResponse(req, res, 201, result);
    } catch (error) {
      next(error);
    }
  }
}

