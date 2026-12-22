// backend/src/services/businessFinance.service.js
// Super-Admin-only Business Finance, Investment, Expense, Procurement, P&L & Cash Flow service.
// All figures come strictly from real PostgreSQL tables. Zero dummy data.

import prisma from '../config/prismaClient.js';
import { logAdminAction } from './adminOperations.service.js';

export const INVESTMENT_SOURCES = ['Personal Investment', 'Partner Investment', 'Other'];
export const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Other'];
export const EXPENSE_CATEGORIES = [
  'Office Rent',
  'Employee Salaries',
  'Electricity & Utility Bills',
  'Internet Bills',
  'Marketing & Advertising',
  'Website Hosting & Domain',
  'Packaging Costs',
  'Delivery & Courier Charges',
  'Transportation',
  'Equipment & Maintenance',
  'Other Expenses',
];
export const PROCUREMENT_PAYMENT_STATUSES = ['PAID', 'PARTIAL', 'UNPAID'];

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const round2 = (val) => Math.round((Number(val) || 0) * 100) / 100;

const parsePositiveAmount = (value, label = 'Amount') => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    const err = new Error(`${label} must be a positive number.`);
    err.statusCode = 400;
    throw err;
  }
  return round2(num);
};

const parseDateValue = (value, fallback = new Date()) => {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    const err = new Error('Invalid date format.');
    err.statusCode = 400;
    throw err;
  }
  return parsed;
};

export const getFinanceDateRange = (range = 'all', customStart = null, customEnd = null) => {
  const now = new Date();
  const dhakaNow = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const y = dhakaNow.getUTCFullYear();
  const m = dhakaNow.getUTCMonth(); // 0..11
  const d = dhakaNow.getUTCDate();
  const dow = dhakaNow.getUTCDay(); // 0..6

  const startOfDayUtc = (yr, mo, dy) => new Date(Date.UTC(yr, mo, dy, 0, 0, 0, 0) - DHAKA_OFFSET_MS);
  const endOfDayUtc = (yr, mo, dy) => new Date(Date.UTC(yr, mo, dy, 23, 59, 59, 999) - DHAKA_OFFSET_MS);

  switch (range) {
    case 'today':
      return { start: startOfDayUtc(y, m, d), end: endOfDayUtc(y, m, d) };
    case 'thisWeek': {
      const diffToSun = dow;
      return { start: startOfDayUtc(y, m, d - diffToSun), end: endOfDayUtc(y, m, d) };
    }
    case 'thisMonth':
      return { start: startOfDayUtc(y, m, 1), end: endOfDayUtc(y, m + 1, 0) };
    case 'lastMonth':
      return { start: startOfDayUtc(y, m - 1, 1), end: endOfDayUtc(y, m, 0) };
    case 'last3Months':
      return { start: startOfDayUtc(y, m - 2, 1), end: endOfDayUtc(y, m + 1, 0) };
    case 'last6Months':
      return { start: startOfDayUtc(y, m - 5, 1), end: endOfDayUtc(y, m + 1, 0) };
    case 'thisYear':
      return { start: startOfDayUtc(y, 0, 1), end: endOfDayUtc(y, 11, 31) };
    case 'previousYear':
      return { start: startOfDayUtc(y - 1, 0, 1), end: endOfDayUtc(y - 1, 11, 31) };
    case 'custom': {
      const start = customStart ? new Date(`${customStart}T00:00:00+06:00`) : null;
      const end = customEnd ? new Date(`${customEnd}T23:59:59.999+06:00`) : null;
      return {
        start: start && !Number.isNaN(start.getTime()) ? start : null,
        end: end && !Number.isNaN(end.getTime()) ? end : null,
      };
    }
    case 'all':
    default:
      return { start: null, end: null };
  }
};

const monthKeyOf = (dateVal) => {
  const dt = new Date(new Date(dateVal).getTime() + DHAKA_OFFSET_MS);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
};

const inBounds = (dateVal, start, end) => {
  const ms = new Date(dateVal).getTime();
  if (start && ms < start.getTime()) return false;
  if (end && ms > end.getTime()) return false;
  return true;
};

const isBeforeStart = (dateVal, start) => {
  if (!start) return false;
  return new Date(dateVal).getTime() < start.getTime();
};

const buildWeightedAverageCostMap = (procurements = []) => {
  const agg = new Map();
  for (const p of procurements) {
    if (!p.productId) continue;
    const prev = agg.get(p.productId) || { qty: 0, totalCost: 0 };
    prev.qty += Number(p.quantity || 0);
    prev.totalCost += Number(p.totalCost || 0);
    agg.set(p.productId, prev);
  }
  const wacMap = new Map();
  for (const [productId, { qty, totalCost }] of agg.entries()) {
    wacMap.set(productId, qty > 0 ? totalCost / qty : 0);
  }
  return wacMap;
};

const serializeInvestment = (r) => ({ ...r, amount: round2(r.amount) });
const serializeExpense = (r) => ({ ...r, amount: round2(r.amount) });
const serializeProcurement = (r) => {
  const totalCost = round2(r.totalCost);
  const paidAmount = round2(r.paidAmount);
  return {
    ...r,
    unitCost: round2(r.unitCost),
    totalCost,
    paidAmount,
    dueAmount: round2(Math.max(0, totalCost - paidAmount)),
  };
};
const serializeCashEntry = (r) => ({ ...r, amount: round2(r.amount) });

// ── 1. Overview, P&L, Cash Flow & Reports ────────────────────────────
export const getBusinessFinanceOverview = async ({ range = 'all', startDate, endDate } = {}) => {
  const { start, end } = getFinanceDateRange(range, startDate, endDate);

  const [investments, expenses, procurements, cashEntries, orders, variants, auditLogs] =
    await Promise.all([
      prisma.businessInvestment.findMany({ where: { isDeleted: false }, orderBy: { investmentDate: 'desc' } }),
      prisma.businessExpense.findMany({ where: { isDeleted: false }, orderBy: { expenseDate: 'desc' } }),
      prisma.productProcurement.findMany({ where: { isDeleted: false }, orderBy: { purchaseDate: 'desc' } }),
      prisma.financeCashEntry.findMany({ where: { isDeleted: false }, orderBy: { entryDate: 'desc' } }),
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderType: true,
          status: true,
          deliveryStatus: true,
          totalAmount: true,
          paymentMethod: true,
          createdAt: true,
          items: { select: { productId: true, quantity: true, subtotal: true } },
        },
      }),
      prisma.productVariant.findMany({
        where: { product: { isActive: true } },
        select: {
          id: true,
          productId: true,
          stock: true,
          product: { select: { name: true } },
        },
      }),
      prisma.auditLog.findMany({
        where: {
          entityType: {
            in: ['BusinessInvestment', 'BusinessExpense', 'ProductProcurement', 'FinanceCashEntry'],
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { admin: { select: { id: true, name: true, email: true } } },
      }),
    ]);

  // Weighted average unit purchase cost per product across ALL non-deleted procurement records
  const wacMap = buildWeightedAverageCostMap(procurements);

  // Inventory valuation (unsold stock on hand × WAC)
  let totalInventoryUnits = 0;
  let totalInventoryValue = 0;
  for (const v of variants) {
    const qty = Math.max(0, Number(v.stock || 0));
    totalInventoryUnits += qty;
    totalInventoryValue += qty * (wacMap.get(v.productId) || 0);
  }
  totalInventoryValue = round2(totalInventoryValue);

  // Period accumulators
  let totalInvestment = 0;
  let totalPurchasingCost = 0;
  let supplierPaymentsInPeriod = 0;
  let totalOperatingExpenses = 0;
  let otherInflows = 0;
  let otherOutflows = 0;

  let retailSales = 0;
  let wholesaleSales = 0;
  let paidSales = 0;
  let unpaidSales = 0;
  let cancelledAmount = 0;
  let validOrderCount = 0;
  let cancelledOrderCount = 0;
  let cogs = 0;

  // Opening cash balance (strictly prior to selected `start`)
  let openingCashBalance = 0;

  const monthlyMap = new Map();
  const ensureMonth = (key) => {
    if (!monthlyMap.has(key)) {
      monthlyMap.set(key, {
        month: key,
        retailSales: 0,
        wholesaleSales: 0,
        totalSales: 0,
        investments: 0,
        expenses: 0,
        purchasing: 0,
        cogs: 0,
        grossProfit: 0,
        netProfit: 0,
      });
    }
    return monthlyMap.get(key);
  };

  for (const inv of investments) {
    const amt = Number(inv.amount || 0);
    if (isBeforeStart(inv.investmentDate, start)) openingCashBalance += amt;
    if (inBounds(inv.investmentDate, start, end)) {
      totalInvestment += amt;
      ensureMonth(monthKeyOf(inv.investmentDate)).investments += amt;
    }
  }

  for (const exp of expenses) {
    const amt = Number(exp.amount || 0);
    if (isBeforeStart(exp.expenseDate, start)) openingCashBalance -= amt;
    if (inBounds(exp.expenseDate, start, end)) {
      totalOperatingExpenses += amt;
      ensureMonth(monthKeyOf(exp.expenseDate)).expenses += amt;
    }
  }

  let totalSupplierDueAllTime = 0;
  const outstandingProcurements = [];
  for (const p of procurements) {
    const tc = Number(p.totalCost || 0);
    const paid = Number(p.paidAmount || 0);
    const due = Math.max(0, tc - paid);
    if (due > 0.009) {
      totalSupplierDueAllTime += due;
      outstandingProcurements.push(serializeProcurement(p));
    }
    if (isBeforeStart(p.purchaseDate, start)) openingCashBalance -= paid;
    if (inBounds(p.purchaseDate, start, end)) {
      totalPurchasingCost += tc;
      supplierPaymentsInPeriod += paid;
      ensureMonth(monthKeyOf(p.purchaseDate)).purchasing += tc;
    }
  }

  for (const ce of cashEntries) {
    const amt = Number(ce.amount || 0);
    const signed = ce.entryType === 'INFLOW' ? amt : -amt;
    if (isBeforeStart(ce.entryDate, start)) openingCashBalance += signed;
    if (inBounds(ce.entryDate, start, end)) {
      if (ce.entryType === 'INFLOW') otherInflows += amt;
      else otherOutflows += amt;
    }
  }

  for (const ord of orders) {
    const amt = Number(ord.totalAmount || 0);
    const isPaid = ord.status === 'DELIVERED' || ord.deliveryStatus === 'DELIVERED';
    if (ord.status !== 'CANCELLED' && isPaid && isBeforeStart(ord.createdAt, start)) {
      openingCashBalance += amt;
    }

    if (!inBounds(ord.createdAt, start, end)) continue;
    if (ord.status === 'CANCELLED') {
      cancelledAmount += amt;
      cancelledOrderCount += 1;
      continue;
    }

    validOrderCount += 1;
    const mk = ensureMonth(monthKeyOf(ord.createdAt));
    if (ord.orderType === 'WHOLESALE') {
      wholesaleSales += amt;
      mk.wholesaleSales += amt;
    } else {
      retailSales += amt;
      mk.retailSales += amt;
    }
    mk.totalSales += amt;

    if (isPaid) paidSales += amt;
    else unpaidSales += amt;

    for (const item of ord.items || []) {
      const unitWac = item.productId ? wacMap.get(item.productId) || 0 : 0;
      const itemCogs = Number(item.quantity || 0) * unitWac;
      cogs += itemCogs;
      mk.cogs += itemCogs;
    }
  }

  const netSalesRevenue = round2(retailSales + wholesaleSales);
  cogs = round2(cogs);
  const grossProfit = round2(netSalesRevenue - cogs);
  totalOperatingExpenses = round2(totalOperatingExpenses);
  const netResult = round2(grossProfit - totalOperatingExpenses);
  const netProfit = netResult >= 0 ? netResult : 0;
  const netLoss = netResult < 0 ? Math.abs(netResult) : 0;

  openingCashBalance = round2(openingCashBalance);
  totalInvestment = round2(totalInvestment);
  paidSales = round2(paidSales);
  supplierPaymentsInPeriod = round2(supplierPaymentsInPeriod);
  otherInflows = round2(otherInflows);
  otherOutflows = round2(otherOutflows);

  const closingCashBalance = round2(
    openingCashBalance +
      totalInvestment +
      paidSales +
      otherInflows -
      supplierPaymentsInPeriod -
      totalOperatingExpenses -
      otherOutflows
  );

  const monthlyReports = Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((row) => {
      const gp = round2(row.totalSales - row.cogs);
      const np = round2(gp - row.expenses);
      return {
        month: row.month,
        retailSales: round2(row.retailSales),
        wholesaleSales: round2(row.wholesaleSales),
        totalSales: round2(row.totalSales),
        investments: round2(row.investments),
        expenses: round2(row.expenses),
        purchasing: round2(row.purchasing),
        cogs: round2(row.cogs),
        grossProfit: gp,
        netProfit: np,
      };
    });

  return {
    filter: { range, startDate: start, endDate: end },
    summary: {
      totalBusinessInvestment: totalInvestment,
      totalProductPurchasingCost: round2(totalPurchasingCost),
      totalOperationalExpenses: totalOperatingExpenses,
      totalSalesRevenue: netSalesRevenue,
      totalCogs: cogs,
      grossProfit,
      netProfit,
      netLoss,
      netResult,
      currentCashBalance: closingCashBalance,
      outstandingSupplierPayments: round2(totalSupplierDueAllTime),
      inventoryValuation: totalInventoryValue,
      totalInventoryUnits,
    },
    salesBreakdown: {
      retailSales: round2(retailSales),
      wholesaleSales: round2(wholesaleSales),
      combinedSalesRevenue: netSalesRevenue,
      orderCount: validOrderCount,
      paidSales,
      unpaidSales: round2(unpaidSales),
      cancelledOrderCount,
      cancelledAmount: round2(cancelledAmount),
    },
    cashFlow: {
      openingCashBalance,
      capitalInvestments: totalInvestment,
      customerPaymentInflows: paidSales,
      supplierPayments: supplierPaymentsInPeriod,
      operatingExpensePayments: totalOperatingExpenses,
      otherInflows,
      otherOutflows,
      closingCashBalance,
    },
    monthlyReports,
    outstandingProcurements,
    auditLogs,
    meta: {
      investmentSources: INVESTMENT_SOURCES,
      paymentMethods: PAYMENT_METHODS,
      expenseCategories: EXPENSE_CATEGORIES,
      procurementPaymentStatuses: PROCUREMENT_PAYMENT_STATUSES,
    },
  };
};

// ── 2. Investments CRUD ──────────────────────────────────────────────
export const listInvestments = async ({ search, source, paymentMethod } = {}) => {
  const where = { isDeleted: false };
  if (source) where.source = source;
  if (paymentMethod) where.paymentMethod = paymentMethod;
  if (search?.trim()) {
    where.OR = [
      { title: { contains: search.trim(), mode: 'insensitive' } },
      { description: { contains: search.trim(), mode: 'insensitive' } },
    ];
  }
  const rows = await prisma.businessInvestment.findMany({ where, orderBy: { investmentDate: 'desc' } });
  return rows.map(serializeInvestment);
};

export const createInvestment = async (payload, adminId) => {
  const title = String(payload.title || '').trim();
  if (!title) {
    const err = new Error('Investment title is required.');
    err.statusCode = 400;
    throw err;
  }
  const amount = parsePositiveAmount(payload.amount, 'Investment amount');
  const created = await prisma.businessInvestment.create({
    data: {
      title,
      amount,
      investmentDate: parseDateValue(payload.investmentDate),
      source: payload.source || 'Personal Investment',
      paymentMethod: payload.paymentMethod || 'Cash',
      description: payload.description ? String(payload.description).trim() : null,
      receiptUrl: payload.receiptUrl ? String(payload.receiptUrl).trim() : null,
      createdById: adminId || null,
    },
  });
  await logAdminAction(adminId, 'CREATE_INVESTMENT', 'BusinessInvestment', created.id, {
    title: created.title,
    amount,
  });
  return serializeInvestment(created);
};

export const updateInvestment = async (id, payload, adminId) => {
  const itemId = parseInt(id, 10);
  const existing = await prisma.businessInvestment.findFirst({ where: { id: itemId, isDeleted: false } });
  if (!existing) {
    const err = new Error('Investment record not found.');
    err.statusCode = 404;
    throw err;
  }
  const data = { updatedById: adminId || null };
  if (payload.title !== undefined) data.title = String(payload.title).trim();
  if (payload.amount !== undefined) data.amount = parsePositiveAmount(payload.amount, 'Investment amount');
  if (payload.investmentDate !== undefined) data.investmentDate = parseDateValue(payload.investmentDate);
  if (payload.source !== undefined) data.source = payload.source;
  if (payload.paymentMethod !== undefined) data.paymentMethod = payload.paymentMethod;
  if (payload.description !== undefined) data.description = payload.description ? String(payload.description).trim() : null;
  if (payload.receiptUrl !== undefined) data.receiptUrl = payload.receiptUrl ? String(payload.receiptUrl).trim() : null;

  const updated = await prisma.businessInvestment.update({ where: { id: itemId }, data });
  await logAdminAction(adminId, 'UPDATE_INVESTMENT', 'BusinessInvestment', itemId, {
    previousAmount: round2(existing.amount),
    updatedAmount: round2(updated.amount),
    title: updated.title,
  });
  return serializeInvestment(updated);
};

export const deleteInvestment = async (id, adminId) => {
  const itemId = parseInt(id, 10);
  const existing = await prisma.businessInvestment.findFirst({ where: { id: itemId, isDeleted: false } });
  if (!existing) {
    const err = new Error('Investment record not found.');
    err.statusCode = 404;
    throw err;
  }
  await prisma.businessInvestment.update({
    where: { id: itemId },
    data: { isDeleted: true, deletedById: adminId || null, deletedAt: new Date() },
  });
  await logAdminAction(adminId, 'DELETE_INVESTMENT', 'BusinessInvestment', itemId, {
    title: existing.title,
    previousAmount: round2(existing.amount),
  });
  return { deleted: true, id: itemId };
};

// ── 3. Operating Expenses CRUD ───────────────────────────────────────
export const listExpenses = async ({ search, category, paymentMethod } = {}) => {
  const where = { isDeleted: false };
  if (category) where.category = category;
  if (paymentMethod) where.paymentMethod = paymentMethod;
  if (search?.trim()) {
    where.OR = [
      { title: { contains: search.trim(), mode: 'insensitive' } },
      { description: { contains: search.trim(), mode: 'insensitive' } },
    ];
  }
  const rows = await prisma.businessExpense.findMany({ where, orderBy: { expenseDate: 'desc' } });
  return rows.map(serializeExpense);
};

export const createExpense = async (payload, adminId) => {
  const title = String(payload.title || '').trim();
  const category = String(payload.category || 'Other Expenses').trim();
  if (!title) {
    const err = new Error('Expense title is required.');
    err.statusCode = 400;
    throw err;
  }
  const amount = parsePositiveAmount(payload.amount, 'Expense amount');
  const created = await prisma.businessExpense.create({
    data: {
      title,
      category,
      amount,
      expenseDate: parseDateValue(payload.expenseDate),
      paymentMethod: payload.paymentMethod || 'Cash',
      description: payload.description ? String(payload.description).trim() : null,
      receiptUrl: payload.receiptUrl ? String(payload.receiptUrl).trim() : null,
      createdById: adminId || null,
    },
  });
  await logAdminAction(adminId, 'CREATE_EXPENSE', 'BusinessExpense', created.id, {
    title: created.title,
    category: created.category,
    amount,
  });
  return serializeExpense(created);
};

export const updateExpense = async (id, payload, adminId) => {
  const itemId = parseInt(id, 10);
  const existing = await prisma.businessExpense.findFirst({ where: { id: itemId, isDeleted: false } });
  if (!existing) {
    const err = new Error('Expense record not found.');
    err.statusCode = 404;
    throw err;
  }
  const data = { updatedById: adminId || null };
  if (payload.title !== undefined) data.title = String(payload.title).trim();
  if (payload.category !== undefined) data.category = String(payload.category).trim();
  if (payload.amount !== undefined) data.amount = parsePositiveAmount(payload.amount, 'Expense amount');
  if (payload.expenseDate !== undefined) data.expenseDate = parseDateValue(payload.expenseDate);
  if (payload.paymentMethod !== undefined) data.paymentMethod = payload.paymentMethod;
  if (payload.description !== undefined) data.description = payload.description ? String(payload.description).trim() : null;
  if (payload.receiptUrl !== undefined) data.receiptUrl = payload.receiptUrl ? String(payload.receiptUrl).trim() : null;

  const updated = await prisma.businessExpense.update({ where: { id: itemId }, data });
  await logAdminAction(adminId, 'UPDATE_EXPENSE', 'BusinessExpense', itemId, {
    previousAmount: round2(existing.amount),
    updatedAmount: round2(updated.amount),
    category: updated.category,
  });
  return serializeExpense(updated);
};

export const deleteExpense = async (id, adminId) => {
  const itemId = parseInt(id, 10);
  const existing = await prisma.businessExpense.findFirst({ where: { id: itemId, isDeleted: false } });
  if (!existing) {
    const err = new Error('Expense record not found.');
    err.statusCode = 404;
    throw err;
  }
  await prisma.businessExpense.update({
    where: { id: itemId },
    data: { isDeleted: true, deletedById: adminId || null, deletedAt: new Date() },
  });
  await logAdminAction(adminId, 'DELETE_EXPENSE', 'BusinessExpense', itemId, {
    title: existing.title,
    previousAmount: round2(existing.amount),
  });
  return { deleted: true, id: itemId };
};

// ── 4. Product Procurements CRUD ─────────────────────────────────────
export const listProcurements = async ({ search, paymentStatus } = {}) => {
  const where = { isDeleted: false };
  if (paymentStatus) where.paymentStatus = paymentStatus;
  if (search?.trim()) {
    where.OR = [
      { productName: { contains: search.trim(), mode: 'insensitive' } },
      { supplierName: { contains: search.trim(), mode: 'insensitive' } },
    ];
  }
  const rows = await prisma.productProcurement.findMany({ where, orderBy: { purchaseDate: 'desc' } });
  return rows.map(serializeProcurement);
};

const resolveProcurementPayment = (totalCost, paymentStatus, paidAmountInput) => {
  const status = PROCUREMENT_PAYMENT_STATUSES.includes(paymentStatus) ? paymentStatus : 'UNPAID';
  if (status === 'PAID') return { paymentStatus: 'PAID', paidAmount: totalCost };
  if (status === 'UNPAID') return { paymentStatus: 'UNPAID', paidAmount: 0 };
  const paid = Math.min(totalCost, Math.max(0, round2(paidAmountInput)));
  return {
    paymentStatus: paid >= totalCost ? 'PAID' : paid <= 0 ? 'UNPAID' : 'PARTIAL',
    paidAmount: paid,
  };
};

export const createProcurement = async (payload, adminId) => {
  const productName = String(payload.productName || '').trim();
  const supplierName = String(payload.supplierName || '').trim();
  if (!productName || !supplierName) {
    const err = new Error('Product name and supplier name are required.');
    err.statusCode = 400;
    throw err;
  }
  const quantity = parseInt(payload.quantity, 10);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    const err = new Error('Quantity purchased must be a positive integer.');
    err.statusCode = 400;
    throw err;
  }
  const unitCost = parsePositiveAmount(payload.unitCost, 'Purchase price per unit');
  const totalCost = round2(quantity * unitCost);
  const { paymentStatus, paidAmount } = resolveProcurementPayment(
    totalCost,
    payload.paymentStatus,
    payload.paidAmount
  );

  const created = await prisma.productProcurement.create({
    data: {
      productId: payload.productId ? parseInt(payload.productId, 10) : null,
      productName,
      categoryName: payload.categoryName ? String(payload.categoryName).trim() : null,
      supplierName,
      supplierContact: payload.supplierContact ? String(payload.supplierContact).trim() : null,
      quantity,
      unitCost,
      totalCost,
      paidAmount,
      paymentStatus,
      paymentMethod: payload.paymentMethod || 'Cash',
      purchaseDate: parseDateValue(payload.purchaseDate),
      invoiceUrl: payload.invoiceUrl ? String(payload.invoiceUrl).trim() : null,
      notes: payload.notes ? String(payload.notes).trim() : null,
      createdById: adminId || null,
    },
  });
  await logAdminAction(adminId, 'CREATE_PROCUREMENT', 'ProductProcurement', created.id, {
    productName,
    supplierName,
    quantity,
    unitCost,
    totalCost,
    paidAmount,
    paymentStatus,
  });
  return serializeProcurement(created);
};

export const updateProcurement = async (id, payload, adminId) => {
  const itemId = parseInt(id, 10);
  const existing = await prisma.productProcurement.findFirst({ where: { id: itemId, isDeleted: false } });
  if (!existing) {
    const err = new Error('Procurement record not found.');
    err.statusCode = 404;
    throw err;
  }
  const quantity = payload.quantity !== undefined ? parseInt(payload.quantity, 10) : existing.quantity;
  const unitCost = payload.unitCost !== undefined ? parsePositiveAmount(payload.unitCost, 'Unit cost') : Number(existing.unitCost);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    const err = new Error('Quantity must be a positive integer.');
    err.statusCode = 400;
    throw err;
  }
  const totalCost = round2(quantity * unitCost);
  const { paymentStatus, paidAmount } = resolveProcurementPayment(
    totalCost,
    payload.paymentStatus ?? existing.paymentStatus,
    payload.paidAmount !== undefined ? payload.paidAmount : existing.paidAmount
  );

  const updated = await prisma.productProcurement.update({
    where: { id: itemId },
    data: {
      productId: payload.productId !== undefined ? (payload.productId ? parseInt(payload.productId, 10) : null) : existing.productId,
      productName: payload.productName !== undefined ? String(payload.productName).trim() : existing.productName,
      categoryName: payload.categoryName !== undefined ? (payload.categoryName ? String(payload.categoryName).trim() : null) : existing.categoryName,
      supplierName: payload.supplierName !== undefined ? String(payload.supplierName).trim() : existing.supplierName,
      supplierContact: payload.supplierContact !== undefined ? (payload.supplierContact ? String(payload.supplierContact).trim() : null) : existing.supplierContact,
      quantity,
      unitCost,
      totalCost,
      paidAmount,
      paymentStatus,
      paymentMethod: payload.paymentMethod ?? existing.paymentMethod,
      purchaseDate: payload.purchaseDate !== undefined ? parseDateValue(payload.purchaseDate) : existing.purchaseDate,
      invoiceUrl: payload.invoiceUrl !== undefined ? (payload.invoiceUrl ? String(payload.invoiceUrl).trim() : null) : existing.invoiceUrl,
      notes: payload.notes !== undefined ? (payload.notes ? String(payload.notes).trim() : null) : existing.notes,
      updatedById: adminId || null,
    },
  });
  await logAdminAction(adminId, 'UPDATE_PROCUREMENT', 'ProductProcurement', itemId, {
    previousTotalCost: round2(existing.totalCost),
    updatedTotalCost: totalCost,
    previousPaidAmount: round2(existing.paidAmount),
    updatedPaidAmount: paidAmount,
    paymentStatus,
  });
  return serializeProcurement(updated);
};

export const deleteProcurement = async (id, adminId) => {
  const itemId = parseInt(id, 10);
  const existing = await prisma.productProcurement.findFirst({ where: { id: itemId, isDeleted: false } });
  if (!existing) {
    const err = new Error('Procurement record not found.');
    err.statusCode = 404;
    throw err;
  }
  await prisma.productProcurement.update({
    where: { id: itemId },
    data: { isDeleted: true, deletedById: adminId || null, deletedAt: new Date() },
  });
  await logAdminAction(adminId, 'DELETE_PROCUREMENT', 'ProductProcurement', itemId, {
    productName: existing.productName,
    previousTotalCost: round2(existing.totalCost),
  });
  return { deleted: true, id: itemId };
};

// ── 5. Other Cash Inflows / Outflows CRUD ────────────────────────────
export const listCashEntries = async () => {
  const rows = await prisma.financeCashEntry.findMany({ where: { isDeleted: false }, orderBy: { entryDate: 'desc' } });
  return rows.map(serializeCashEntry);
};

export const createCashEntry = async (payload, adminId) => {
  const title = String(payload.title || '').trim();
  const entryType = payload.entryType === 'OUTFLOW' ? 'OUTFLOW' : 'INFLOW';
  if (!title) {
    const err = new Error('Entry title is required.');
    err.statusCode = 400;
    throw err;
  }
  const amount = parsePositiveAmount(payload.amount, 'Cash entry amount');
  const created = await prisma.financeCashEntry.create({
    data: {
      entryType,
      title,
      amount,
      entryDate: parseDateValue(payload.entryDate),
      paymentMethod: payload.paymentMethod || 'Cash',
      description: payload.description ? String(payload.description).trim() : null,
      createdById: adminId || null,
    },
  });
  await logAdminAction(adminId, 'CREATE_CASH_ENTRY', 'FinanceCashEntry', created.id, {
    entryType,
    title,
    amount,
  });
  return serializeCashEntry(created);
};

export const deleteCashEntry = async (id, adminId) => {
  const itemId = parseInt(id, 10);
  const existing = await prisma.financeCashEntry.findFirst({ where: { id: itemId, isDeleted: false } });
  if (!existing) {
    const err = new Error('Cash entry not found.');
    err.statusCode = 404;
    throw err;
  }
  await prisma.financeCashEntry.update({
    where: { id: itemId },
    data: { isDeleted: true, deletedById: adminId || null, deletedAt: new Date() },
  });
  await logAdminAction(adminId, 'DELETE_CASH_ENTRY', 'FinanceCashEntry', itemId, {
    title: existing.title,
    previousAmount: round2(existing.amount),
  });
  return { deleted: true, id: itemId };
};

// ── 6. CSV / Excel Export ────────────────────────────────────────────
const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export const generateFinanceCsv = async (reportType, filters = {}) => {
  const overview = await getBusinessFinanceOverview(filters);
  if (reportType === 'investments') {
    const rows = await listInvestments();
    return [
      ['ID', 'Title', 'Amount (BDT)', 'Source', 'Payment Method', 'Date', 'Description'].join(','),
      ...rows.map((r) => [r.id, r.title, r.amount, r.source, r.paymentMethod, new Date(r.investmentDate).toISOString().slice(0, 10), r.description || ''].map(escapeCsv).join(',')),
    ].join('\n');
  }
  if (reportType === 'expenses') {
    const rows = await listExpenses();
    return [
      ['ID', 'Title', 'Category', 'Amount (BDT)', 'Payment Method', 'Date', 'Description'].join(','),
      ...rows.map((r) => [r.id, r.title, r.category, r.amount, r.paymentMethod, new Date(r.expenseDate).toISOString().slice(0, 10), r.description || ''].map(escapeCsv).join(',')),
    ].join('\n');
  }
  if (reportType === 'procurements') {
    const rows = await listProcurements();
    return [
      ['ID', 'Product', 'Supplier', 'Qty', 'Unit Cost', 'Total Cost', 'Paid', 'Due', 'Status', 'Date'].join(','),
      ...rows.map((r) => [r.id, r.productName, r.supplierName, r.quantity, r.unitCost, r.totalCost, r.paidAmount, r.dueAmount, r.paymentStatus, new Date(r.purchaseDate).toISOString().slice(0, 10)].map(escapeCsv).join(',')),
    ].join('\n');
  }
  // Default: monthly P&L
  return [
    ['Month', 'Retail Sales', 'Wholesale Sales', 'Total Sales', 'Investments', 'Purchasing', 'COGS', 'Gross Profit', 'Expenses', 'Net Profit/Loss'].join(','),
    ...overview.monthlyReports.map((r) => [r.month, r.retailSales, r.wholesaleSales, r.totalSales, r.investments, r.purchasing, r.cogs, r.grossProfit, r.expenses, r.netProfit].map(escapeCsv).join(',')),
  ].join('\n');
};
