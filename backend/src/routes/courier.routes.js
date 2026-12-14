// backend/src/routes/courier.routes.js
// Public courier webhook endpoints (verified via provider signature/token).

import { Router } from 'express';
import * as courierCtrl from '../controllers/courier.controller.js';

const router = Router();

router.post('/webhooks/:provider', courierCtrl.handleCourierWebhook);

export default router;
