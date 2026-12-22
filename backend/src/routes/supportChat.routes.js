// backend/src/routes/supportChat.routes.js
// Authenticated REST routes for ClothMart Live Chat & Multi-Admin Support Inbox.

import { Router } from 'express';
import * as ctrl from '../controllers/supportChat.controller.js';
import { protect } from '../middlewares/authMiddleware.js';
import { adminOnly, superAdminOnly } from '../middlewares/adminMiddleware.js';
import { handleSupportAttachmentUpload } from '../middlewares/uploadMiddleware.js';
import { createRateLimiter } from '../middlewares/rateLimitMiddleware.js';

const router = Router();

// Rate-limit message creation to prevent abuse while allowing rapid real-time chatting
const chatMessageLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Sending messages too quickly. Please wait a moment.',
});

// Every support chat endpoint requires authentication
router.use(protect);

// Customer / authenticated user's own private conversation
router.get('/my-conversation', ctrl.getMyConversation);

// Shared Support Staff Inbox endpoints (enforces ADMIN + canAccessSupportChat inside service)
router.get('/conversations', adminOnly, ctrl.listStaffConversations);
router.get('/unread-summary', adminOnly, ctrl.getUnreadSummary);
router.get('/staff', adminOnly, ctrl.getSupportStaffList);
router.patch('/staff/:staffId/permission', superAdminOnly, ctrl.setStaffPermission);

// Conversation-scoped endpoints (strict owner-or-authorized-staff check inside service)
router.get('/conversations/:id/messages', ctrl.getMessages);
router.post('/conversations/:id/messages', chatMessageLimiter, ctrl.postMessage);
router.post('/conversations/:id/read', ctrl.markRead);
router.post(
  '/conversations/:id/attachments',
  chatMessageLimiter,
  handleSupportAttachmentUpload,
  ctrl.uploadAttachment
);

// Staff workflow endpoints
router.post('/conversations/:id/claim', adminOnly, ctrl.claim);
router.patch('/conversations/:id/assign', superAdminOnly, ctrl.assign);
router.patch('/conversations/:id/status', adminOnly, ctrl.changeStatus);

export default router;
