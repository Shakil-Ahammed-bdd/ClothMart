// backend/src/routes/businessFinance.routes.js
// STRICTLY SUPER ADMIN ONLY — Regular Admins, Staff, Wholesale & Customers receive 403.

import { Router } from 'express';
import * as ctrl from '../controllers/businessFinance.controller.js';
import { protect } from '../middlewares/authMiddleware.js';
import { superAdminOnly } from '../middlewares/adminMiddleware.js';

const router = Router();

// Enforce authentication AND Super Admin privilege on EVERY endpoint
router.use(protect, superAdminOnly);

router.get('/overview', ctrl.getOverview);
router.get('/export/:reportType', ctrl.exportCsv);

router.get('/investments', ctrl.listInvestments);
router.post('/investments', ctrl.createInvestment);
router.put('/investments/:id', ctrl.updateInvestment);
router.delete('/investments/:id', ctrl.deleteInvestment);

router.get('/expenses', ctrl.listExpenses);
router.post('/expenses', ctrl.createExpense);
router.put('/expenses/:id', ctrl.updateExpense);
router.delete('/expenses/:id', ctrl.deleteExpense);

router.get('/procurements', ctrl.listProcurements);
router.post('/procurements', ctrl.createProcurement);
router.put('/procurements/:id', ctrl.updateProcurement);
router.delete('/procurements/:id', ctrl.deleteProcurement);

router.get('/cash-entries', ctrl.listCashEntries);
router.post('/cash-entries', ctrl.createCashEntry);
router.delete('/cash-entries/:id', ctrl.deleteCashEntry);

export default router;
