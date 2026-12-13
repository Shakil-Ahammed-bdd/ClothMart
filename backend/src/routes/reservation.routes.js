// backend/src/routes/reservation.routes.js
import { Router } from 'express';
import * as resCtrl from '../controllers/reservation.controller.js';
import { protect, optionalProtect } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/', optionalProtect, resCtrl.getReservations);
router.post('/', optionalProtect, resCtrl.reserveItems);
router.post('/merge', protect, resCtrl.mergeGuestReservations);
router.patch('/:variantId', optionalProtect, resCtrl.updateReservationQty);
router.delete('/:variantId', optionalProtect, resCtrl.releaseReservation);

export default router;
