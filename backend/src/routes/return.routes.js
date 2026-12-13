// backend/src/routes/return.routes.js
import { Router } from 'express';
import * as ctrl from '../controllers/returnSupport.controller.js';
import { protect } from '../middlewares/authMiddleware.js';
import { handleReturnImageUpload } from '../middlewares/uploadMiddleware.js';

const router = Router();
router.use(protect);

router.post('/uploads', handleReturnImageUpload, ctrl.uploadReturnImages);
router.get('/my', ctrl.getMyReturns);
router.post('/', ctrl.createReturnRequest);

export default router;
