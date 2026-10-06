import { Router } from 'express';
import { AmbassadorController } from './ambassador.controller';
import { authenticate } from '../../middleware/auth';
import { requireAmbassador } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { reviewSubmissionSchema, reviewUpdateSuggestionSchema } from '@nxtopp/shared';

const router = Router();

router.use(authenticate, requireAmbassador);

router.get('/review-queue', AmbassadorController.getReviewQueue);
router.get('/submissions/:id', AmbassadorController.getSubmissionDetails);
router.post('/reviews/:id/approve', AmbassadorController.approveSubmission);
router.post('/reviews/:id/reject', AmbassadorController.rejectSubmission);
router.post('/reviews/:id/request-changes', AmbassadorController.requestChanges);

router.get('/update-requests', AmbassadorController.getUpdateRequests);
router.post('/update-requests/:id/review', validateBody(reviewUpdateSuggestionSchema), AmbassadorController.reviewUpdate);

router.get('/reports', AmbassadorController.getReports);
router.get('/my-reviews', AmbassadorController.getMyReviews);

export const ambassadorRoutes = router;

