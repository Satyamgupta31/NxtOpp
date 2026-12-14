import { Router } from 'express';
import { AuthController } from './auth.controller';
import { validateBody } from '../../middleware/validate';
import { authenticate } from '../../middleware/auth';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  verifyOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  googleIdTokenSchema,
  acceptInvitationSchema
} from '@nxtopp/shared';

const router = Router();

router.get('/invitations/verify', AuthController.verifyInvitation);
router.post('/invitations/accept', validateBody(acceptInvitationSchema), AuthController.acceptInvitation);

router.post('/register', validateBody(registerSchema), AuthController.register);
router.post('/login', validateBody(loginSchema), AuthController.login);
router.post('/verify-email', validateBody(verifyOtpSchema), AuthController.verifyEmail);
router.post('/resend-verification', validateBody(verifyOtpSchema.pick({ challengeId: true })), AuthController.resendVerification);
router.post('/forgot-password', validateBody(forgotPasswordSchema), AuthController.forgotPassword);
router.post('/reset-password', validateBody(resetPasswordSchema), AuthController.resetPassword);
router.post('/google/token', validateBody(googleIdTokenSchema), AuthController.googleIdToken);
router.post('/google/link', authenticate, validateBody(googleIdTokenSchema), AuthController.googleLinkIdToken);
router.get('/oauth/:provider/start', AuthController.oauthStart);
router.get('/oauth/:provider/link/start', authenticate, AuthController.oauthLinkStart);
router.get('/oauth/:provider/callback', AuthController.oauthCallback);
router.get('/identities', authenticate, AuthController.identities);
router.delete('/identities/:provider', authenticate, AuthController.unlinkIdentity);
router.post('/refresh', validateBody(refreshTokenSchema), AuthController.refreshToken);
router.post('/logout', AuthController.logout);
router.post('/logout-all', authenticate, AuthController.logoutAll);

export const authRoutes = router;

