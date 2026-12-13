// backend/src/routes/review.routes.js
import { Router } from 'express';
import * as reviewCtrl from '../controllers/review.controller.js';
import { protect, optionalProtect } from '../middlewares/authMiddleware.js';
import { handleReviewImageUpload } from '../middlewares/uploadMiddleware.js';

const router = Router();

router.get('/product/:productId', reviewCtrl.getProductReviews);
router.post('/:id/helpful', optionalProtect, reviewCtrl.markHelpful);

router.post('/uploads', protect, handleReviewImageUpload, reviewCtrl.uploadReviewImages);
router.get('/my', protect, reviewCtrl.getMyReviews);
router.post('/', protect, reviewCtrl.createReview);
router.patch('/:id', protect, reviewCtrl.updateReview);
router.delete('/:id', protect, reviewCtrl.deleteReview);

export default router;
