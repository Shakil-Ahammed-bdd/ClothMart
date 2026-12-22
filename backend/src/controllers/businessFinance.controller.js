// backend/src/controllers/businessFinance.controller.js
import * as bfService from '../services/businessFinance.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getOverview = async (req, res, next) => {
  try {
    const data = await bfService.getBusinessFinanceOverview(req.query);
    sendSuccess(res, data, 'Business finance overview retrieved');
  } catch (err) {
    next(err);
  }
};

export const listInvestments = async (req, res, next) => {
  try {
    const rows = await bfService.listInvestments(req.query);
    sendSuccess(res, rows, 'Investments retrieved');
  } catch (err) {
    next(err);
  }
};

export const createInvestment = async (req, res, next) => {
  try {
    const created = await bfService.createInvestment(req.body, req.user.id);
    sendSuccess(res, created, 'Investment recorded successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateInvestment = async (req, res, next) => {
  try {
    const updated = await bfService.updateInvestment(req.params.id, req.body, req.user.id);
    sendSuccess(res, updated, 'Investment updated successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteInvestment = async (req, res, next) => {
  try {
    const result = await bfService.deleteInvestment(req.params.id, req.user.id);
    sendSuccess(res, result, 'Investment deleted successfully');
  } catch (err) {
    next(err);
  }
};

export const listExpenses = async (req, res, next) => {
  try {
    const rows = await bfService.listExpenses(req.query);
    sendSuccess(res, rows, 'Expenses retrieved');
  } catch (err) {
    next(err);
  }
};

export const createExpense = async (req, res, next) => {
  try {
    const created = await bfService.createExpense(req.body, req.user.id);
    sendSuccess(res, created, 'Expense recorded successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateExpense = async (req, res, next) => {
  try {
    const updated = await bfService.updateExpense(req.params.id, req.body, req.user.id);
    sendSuccess(res, updated, 'Expense updated successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteExpense = async (req, res, next) => {
  try {
    const result = await bfService.deleteExpense(req.params.id, req.user.id);
    sendSuccess(res, result, 'Expense deleted successfully');
  } catch (err) {
    next(err);
  }
};

export const listProcurements = async (req, res, next) => {
  try {
    const rows = await bfService.listProcurements(req.query);
    sendSuccess(res, rows, 'Procurements retrieved');
  } catch (err) {
    next(err);
  }
};

export const createProcurement = async (req, res, next) => {
  try {
    const created = await bfService.createProcurement(req.body, req.user.id);
    sendSuccess(res, created, 'Product purchase recorded successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const updateProcurement = async (req, res, next) => {
  try {
    const updated = await bfService.updateProcurement(req.params.id, req.body, req.user.id);
    sendSuccess(res, updated, 'Product purchase updated successfully');
  } catch (err) {
    next(err);
  }
};

export const deleteProcurement = async (req, res, next) => {
  try {
    const result = await bfService.deleteProcurement(req.params.id, req.user.id);
    sendSuccess(res, result, 'Product purchase deleted successfully');
  } catch (err) {
    next(err);
  }
};

export const listCashEntries = async (req, res, next) => {
  try {
    const rows = await bfService.listCashEntries();
    sendSuccess(res, rows, 'Cash entries retrieved');
  } catch (err) {
    next(err);
  }
};

export const createCashEntry = async (req, res, next) => {
  try {
    const created = await bfService.createCashEntry(req.body, req.user.id);
    sendSuccess(res, created, 'Cash entry recorded successfully', 201);
  } catch (err) {
    next(err);
  }
};

export const deleteCashEntry = async (req, res, next) => {
  try {
    const result = await bfService.deleteCashEntry(req.params.id, req.user.id);
    sendSuccess(res, result, 'Cash entry deleted successfully');
  } catch (err) {
    next(err);
  }
};

export const exportCsv = async (req, res, next) => {
  try {
    const reportType = req.params.reportType || 'pnl';
    const csv = await bfService.generateFinanceCsv(reportType, req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="clothmart-finance-${reportType}-${Date.now()}.csv"`
    );
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
};
