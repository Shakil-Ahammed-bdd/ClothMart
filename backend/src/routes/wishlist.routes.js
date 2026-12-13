// backend/src/routes/wishlist.routes.js
import { Router } from 'express';
import * as wishlistCtrl from '../controllers/wishlist.controller.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(protect);

router.get('/', wishlistCtrl.getWishlist);
router.post('/', wishlistCtrl.addWishlistItem);
router.post('/merge', wishlistCtrl.mergeWishlist);
router.delete('/:productId', wishlistCtrl.removeWishlistItem);

export default router;
