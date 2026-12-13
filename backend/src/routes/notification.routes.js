// backend/src/routes/notification.routes.js
import { Router } from 'express';
import * as notifCtrl from '../controllers/notification.controller.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(protect);

router.get('/', notifCtrl.getNotifications);
router.patch('/:id/read', notifCtrl.markAsRead);
router.patch('/read-all', notifCtrl.markAllAsRead);

export default router;
