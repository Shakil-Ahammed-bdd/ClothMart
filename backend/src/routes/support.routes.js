// backend/src/routes/support.routes.js
import { Router } from 'express';
import * as ctrl from '../controllers/returnSupport.controller.js';
import { protect, optionalProtect } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/', optionalProtect, ctrl.createSupportTicket);
router.get('/my', protect, ctrl.getMySupportTickets);

export default router;
