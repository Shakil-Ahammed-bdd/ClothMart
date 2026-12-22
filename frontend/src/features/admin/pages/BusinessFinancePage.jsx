// frontend/src/features/admin/pages/BusinessFinancePage.jsx
// Super Admin Only — Business Finance, Investment, Expense, Procurement, P&L & Cash Flow System.

import { useState, useEffect, useCallback } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  Receipt,
  Package,
  Landmark,
  FileSpreadsheet,
  Plus,
  Edit2,
  Trash2,
  ShieldCheck,
  Search,
  AlertTriangle,
  History,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import * as bfApi from '../services/businessFinanceService.js';
import { getAdminProducts } from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Input from '../../../components/common/Input.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';
import { formatPrice } from '../../../utils/formatters.js';

const DATE_RANGES = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'thisWeek', label: 'This Week' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'lastMonth', label: 'Last Month' },
  { value: 'last3Months', label: 'Last 3 Months' },
  { value: 'last6Months', label: 'Last 6 Months' },
  { value: 'thisYear', label: 'This Year' },
  { value: 'previousYear', label: 'Previous Year' },
  { value: 'custom', label: 'Custom Range' },
];

const TABS = [
  { id: 'overview', label: 'Overview & P&L', icon: TrendingUp },
  { id: 'investments', label: 'Investments', icon: Landmark },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'procurements', label: 'Product Purchasing', icon: ShoppingCart },
  { id: 'cashflow', label: 'Cash Flow', icon: Wallet },
  { id: 'reports', label: 'Reports & Audit Log', icon: History },
];

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function BusinessFinancePage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [range, setRange] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [overview, setOverview] = useState(null);
  const [investments, setInvestments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [procurements, setProcurements] = useState([]);
  const [cashEntries, setCashEntries] = useState([]);
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Filters
  const [invSearch, setInvSearch] = useState('');
  const [invSource, setInvSource] = useState('');
  const [expSearch, setExpSearch] = useState('');
  const [expCategory, setExpCategory] = useState('');
  const [expMethod, setExpMethod] = useState('');
  const [procSearch, setProcSearch] = useState('');
  const [procStatus, setProcStatus] = useState('');

  // Modal state
  const [formModal, setFormModal] = useState({ open: false, type: null, editing: null });
  const [deleteModal, setDeleteModal] = useState({ open: false, type: null, item: null });
  const [form, setForm] = useState({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const ovParams = { range };
      if (range === 'custom') {
        if (customStart) ovParams.startDate = customStart;
        if (customEnd) ovParams.endDate = customEnd;
      }
      const [ovRes, invRes, expRes, procRes, cashRes, prodRes] = await Promise.all([
        bfApi.getFinanceOverview(ovParams),
        bfApi.listInvestments({ search: invSearch || undefined, source: invSource || undefined }),
        bfApi.listExpenses({
          search: expSearch || undefined,
          category: expCategory || undefined,
          paymentMethod: expMethod || undefined,
        }),
        bfApi.listProcurements({ search: procSearch || undefined, paymentStatus: procStatus || undefined }),
        bfApi.listCashEntries(),
        getAdminProducts({ limit: 100 }),
      ]);
      setOverview(ovRes.data);
      setInvestments(invRes.data || []);
      setExpenses(expRes.data || []);
      setProcurements(procRes.data || []);
      setCashEntries(cashRes.data || []);
      setProducts(prodRes.data?.products || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load finance data.' });
    } finally {
      setLoading(false);
    }
  }, [range, customStart, customEnd, invSearch, invSource, expSearch, expCategory, expMethod, procSearch, procStatus]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const meta = overview?.meta || {
    investmentSources: ['Personal Investment', 'Partner Investment', 'Other'],
    paymentMethods: ['Cash', 'Bank Transfer', 'Other'],
    expenseCategories: [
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
    ],
    procurementPaymentStatuses: ['PAID', 'PARTIAL', 'UNPAID'],
  };

  const openCreateModal = (type) => {
    if (type === 'investment') {
      setForm({
        title: '',
        amount: '',
        investmentDate: todayIso(),
        source: meta.investmentSources[0],
        paymentMethod: 'Cash',
        description: '',
        receiptUrl: '',
      });
    } else if (type === 'expense') {
      setForm({
        title: '',
        category: meta.expenseCategories[0],
        amount: '',
        expenseDate: todayIso(),
        paymentMethod: 'Cash',
        description: '',
        receiptUrl: '',
      });
    } else if (type === 'procurement') {
      setForm({
        productId: '',
        productName: '',
        categoryName: '',
        supplierName: '',
        supplierContact: '',
        quantity: '1',
        unitCost: '',
        paymentStatus: 'PAID',
        paidAmount: '',
        paymentMethod: 'Cash',
        purchaseDate: todayIso(),
        invoiceUrl: '',
        notes: '',
      });
    } else if (type === 'cash') {
      setForm({
        entryType: 'INFLOW',
        title: '',
        amount: '',
        entryDate: todayIso(),
        paymentMethod: 'Cash',
        description: '',
      });
    }
    setFormModal({ open: true, type, editing: null });
  };

  const openEditModal = (type, item) => {
    if (type === 'investment') {
      setForm({
        title: item.title || '',
        amount: String(item.amount ?? ''),
        investmentDate: new Date(item.investmentDate).toISOString().slice(0, 10),
        source: item.source || 'Personal Investment',
        paymentMethod: item.paymentMethod || 'Cash',
        description: item.description || '',
        receiptUrl: item.receiptUrl || '',
      });
    } else if (type === 'expense') {
      setForm({
        title: item.title || '',
        category: item.category || meta.expenseCategories[0],
        amount: String(item.amount ?? ''),
        expenseDate: new Date(item.expenseDate).toISOString().slice(0, 10),
        paymentMethod: item.paymentMethod || 'Cash',
        description: item.description || '',
        receiptUrl: item.receiptUrl || '',
      });
    } else if (type === 'procurement') {
      setForm({
        productId: item.productId ? String(item.productId) : '',
        productName: item.productName || '',
        categoryName: item.categoryName || '',
        supplierName: item.supplierName || '',
        supplierContact: item.supplierContact || '',
        quantity: String(item.quantity ?? 1),
        unitCost: String(item.unitCost ?? ''),
        paymentStatus: item.paymentStatus || 'UNPAID',
        paidAmount: String(item.paidAmount ?? 0),
        paymentMethod: item.paymentMethod || 'Cash',
        purchaseDate: new Date(item.purchaseDate).toISOString().slice(0, 10),
        invoiceUrl: item.invoiceUrl || '',
        notes: item.notes || '',
      });
    }
    setFormModal({ open: true, type, editing: item });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { type, editing } = formModal;
      if (type === 'investment') {
        if (editing) await bfApi.updateInvestment(editing.id, form);
        else await bfApi.createInvestment(form);
      } else if (type === 'expense') {
        if (editing) await bfApi.updateExpense(editing.id, form);
        else await bfApi.createExpense(form);
      } else if (type === 'procurement') {
        if (editing) await bfApi.updateProcurement(editing.id, form);
        else await bfApi.createProcurement(form);
      } else if (type === 'cash') {
        await bfApi.createCashEntry(form);
      }
      setFormModal({ open: false, type: null, editing: null });
      setFeedback({ type: 'success', message: `${type[0].toUpperCase() + type.slice(1)} saved successfully.` });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to save record.' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    const { type, item } = deleteModal;
    if (!item) return;
    setSaving(true);
    try {
      if (type === 'investment') await bfApi.deleteInvestment(item.id);
      else if (type === 'expense') await bfApi.deleteExpense(item.id);
      else if (type === 'procurement') await bfApi.deleteProcurement(item.id);
      else if (type === 'cash') await bfApi.deleteCashEntry(item.id);
      setDeleteModal({ open: false, type: null, item: null });
      setFeedback({ type: 'success', message: 'Record deleted (preserved in audit history).' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to delete record.' });
    } finally {
      setSaving(false);
    }
  };

  const s = overview?.summary || {};
  const sb = overview?.salesBreakdown || {};
  const cf = overview?.cashFlow || {};
  const computedProcurementTotal =
    Math.max(0, Number(form.quantity || 0)) * Math.max(0, Number(form.unitCost || 0));

  const summaryCards = [
    { label: 'Total Business Investment', value: formatPrice(s.totalBusinessInvestment || 0), tone: 'border-pink-200 bg-pink-50/40 text-pink-800', icon: Landmark },
    { label: 'Product Purchasing Cost', value: formatPrice(s.totalProductPurchasingCost || 0), tone: 'border-amber-200 bg-amber-50/40 text-amber-800', icon: ShoppingCart },
    { label: 'Operational Expenses', value: formatPrice(s.totalOperationalExpenses || 0), tone: 'border-rose-200 bg-rose-50/40 text-rose-800', icon: Receipt },
    { label: 'Total Sales Revenue', value: formatPrice(s.totalSalesRevenue || 0), tone: 'border-purple-200 bg-purple-50/40 text-purple-800', icon: TrendingUp },
    { label: 'Cost of Goods Sold (COGS)', value: formatPrice(s.totalCogs || 0), tone: 'border-indigo-200 bg-indigo-50/40 text-indigo-800', icon: Package },
    { label: 'Net Profit', value: formatPrice(s.netProfit || 0), tone: 'border-emerald-200 bg-emerald-50/40 text-emerald-800', icon: TrendingUp },
    { label: 'Net Loss', value: formatPrice(s.netLoss || 0), tone: 'border-red-200 bg-red-50/40 text-red-800', icon: TrendingDown },
    { label: 'Current Cash Balance', value: formatPrice(s.currentCashBalance || 0), tone: 'border-amber-300 bg-gradient-to-br from-pink-50 to-amber-50 text-gray-900', icon: Wallet },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-pink-100 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-pink-50 text-pink-700 border border-pink-200 mb-1.5">
            <ShieldCheck size={12} /> Super Admin Only
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Business Finance &amp; Investment
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Real PostgreSQL capital investments, procurement, operating expenses, Profit &amp; Loss, and cash flow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="input py-2 text-xs w-auto font-semibold"
          >
            {DATE_RANGES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
          {range === 'custom' && (
            <>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="input py-2 text-xs w-auto" />
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="input py-2 text-xs w-auto" />
            </>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => bfApi.downloadFinanceCsv('pnl', { range, startDate: customStart, endDate: customEnd })}
            className="text-xs gap-1.5 font-bold"
          >
            <FileSpreadsheet size={14} /> Export CSV / Excel
          </Button>
        </div>
      </div>

      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-pink-600 to-amber-500 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-16"><Loader message="Calculating financial statements..." /></div>
      ) : (
        <>
          {/* 8 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {summaryCards.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.label} className={`rounded-2xl border p-4 shadow-sm ${c.tone}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">{c.label}</span>
                    <Icon size={16} className="opacity-70 shrink-0" />
                  </div>
                  <div className="text-xl sm:text-2xl font-black mt-2">{c.value}</div>
                </div>
              );
            })}
          </div>

          {/* TAB: Overview & P&L */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Profit & Loss Statement */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <h2 className="text-base font-black text-gray-900">Profit &amp; Loss Statement</h2>
                <div className="divide-y divide-gray-100 text-xs sm:text-sm">
                  <div className="py-2 flex justify-between"><span className="text-gray-600">Net Sales Revenue (Non-Cancelled)</span><span className="font-bold">{formatPrice(s.totalSalesRevenue || 0)}</span></div>
                  <div className="py-2 flex justify-between"><span className="text-gray-600">Less: Cost of Goods Sold (Weighted Avg.)</span><span className="font-bold text-rose-600">- {formatPrice(s.totalCogs || 0)}</span></div>
                  <div className="py-2 flex justify-between bg-gray-50 px-2 rounded-lg"><span className="font-bold text-gray-900">Gross Profit</span><span className="font-black text-purple-700">{formatPrice(s.grossProfit || 0)}</span></div>
                  <div className="py-2 flex justify-between"><span className="text-gray-600">Less: Operating Expenses</span><span className="font-bold text-rose-600">- {formatPrice(s.totalOperationalExpenses || 0)}</span></div>
                  <div className="py-2.5 flex justify-between bg-pink-50/70 px-2 rounded-lg">
                    <span className="font-black text-gray-900">{(s.netResult || 0) >= 0 ? 'Net Profit' : 'Net Loss'}</span>
                    <span className={`font-black ${(s.netResult || 0) >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatPrice(Math.abs(s.netResult || 0))}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-gray-400">Capital investments are NOT counted as revenue. Unsold inventory remains in inventory valuation.</p>
              </div>

              {/* Automatic Sales Breakdown & Inventory Valuation */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
                <h2 className="text-base font-black text-gray-900">Sales Channels &amp; Balance Info</h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-100"><span className="text-purple-700 font-bold block">Retail Sales</span><span className="text-lg font-black text-gray-900">{formatPrice(sb.retailSales || 0)}</span></div>
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100"><span className="text-amber-800 font-bold block">Wholesale Sales</span><span className="text-lg font-black text-gray-900">{formatPrice(sb.wholesaleSales || 0)}</span></div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100"><span className="text-emerald-700 font-bold block">Paid / Delivered Sales</span><span className="text-lg font-black text-gray-900">{formatPrice(sb.paidSales || 0)}</span></div>
                  <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-100"><span className="text-orange-700 font-bold block">Pending COD Receivable</span><span className="text-lg font-black text-gray-900">{formatPrice(sb.unpaidSales || 0)}</span></div>
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200"><span className="text-gray-600 font-bold block">Inventory Valuation</span><span className="text-base font-black text-gray-900">{formatPrice(s.inventoryValuation || 0)}</span><span className="text-[10px] text-gray-400 block">{s.totalInventoryUnits || 0} units on hand</span></div>
                  <div className="p-3 rounded-xl bg-red-50/70 border border-red-100"><span className="text-red-700 font-bold block">Supplier Payables Due</span><span className="text-base font-black text-red-700">{formatPrice(s.outstandingSupplierPayments || 0)}</span><span className="text-[10px] text-gray-500 block">Cancelled orders: {sb.cancelledOrderCount || 0} ({formatPrice(sb.cancelledAmount || 0)})</span></div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Investments */}
          {activeTab === 'investments' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={invSearch} onChange={(e) => setInvSearch(e.target.value)} placeholder="Search investments..." className="input pl-8 py-1.5 text-xs w-48" />
                  </div>
                  <select value={invSource} onChange={(e) => setInvSource(e.target.value)} className="input py-1.5 text-xs w-auto">
                    <option value="">All Sources</option>
                    {meta.investmentSources.map((src) => <option key={src} value={src}>{src}</option>)}
                  </select>
                </div>
                <Button size="sm" onClick={() => openCreateModal('investment')} className="bg-pink-600 hover:bg-pink-700 text-xs font-bold gap-1.5">
                  <Plus size={14} /> Add Investment
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase">
                    <tr><th className="py-2.5 px-3">Title</th><th className="py-2.5 px-3">Source</th><th className="py-2.5 px-3">Method</th><th className="py-2.5 px-3">Amount</th><th className="py-2.5 px-3">Date</th><th className="py-2.5 px-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {investments.length === 0 ? (
                      <tr><td colSpan={6} className="py-8 text-center text-gray-400">No investments recorded yet.</td></tr>
                    ) : investments.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 px-3 font-bold text-gray-900">{inv.title}</td>
                        <td className="py-2.5 px-3">{inv.source}</td>
                        <td className="py-2.5 px-3">{inv.paymentMethod}</td>
                        <td className="py-2.5 px-3 font-black text-emerald-700">{formatPrice(inv.amount)}</td>
                        <td className="py-2.5 px-3">{new Date(inv.investmentDate).toLocaleDateString('en-BD')}</td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          <button type="button" onClick={() => openEditModal('investment', inv)} className="p-1 text-gray-500 hover:text-purple-600"><Edit2 size={14} /></button>
                          <button type="button" onClick={() => setDeleteModal({ open: true, type: 'investment', item: inv })} className="p-1 text-gray-500 hover:text-red-600"><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: Expenses */}
          {activeTab === 'expenses' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={expSearch} onChange={(e) => setExpSearch(e.target.value)} placeholder="Search expenses..." className="input pl-8 py-1.5 text-xs w-48" />
                  </div>
                  <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="input py-1.5 text-xs w-auto">
                    <option value="">All Categories</option>
                    {meta.expenseCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={expMethod} onChange={(e) => setExpMethod(e.target.value)} className="input py-1.5 text-xs w-auto">
                    <option value="">All Methods</option>
                    {meta.paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <Button size="sm" onClick={() => openCreateModal('expense')} className="bg-pink-600 hover:bg-pink-700 text-xs font-bold gap-1.5">
                  <Plus size={14} /> Add Expense
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase">
                    <tr><th className="py-2.5 px-3">Title</th><th className="py-2.5 px-3">Category</th><th className="py-2.5 px-3">Method</th><th className="py-2.5 px-3">Amount</th><th className="py-2.5 px-3">Date</th><th className="py-2.5 px-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {expenses.length === 0 ? (
                      <tr><td colSpan={6} className="py-8 text-center text-gray-400">No expenses recorded yet.</td></tr>
                    ) : expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="py-2.5 px-3 font-bold text-gray-900">{exp.title}</td>
                        <td className="py-2.5 px-3">{exp.category}</td>
                        <td className="py-2.5 px-3">{exp.paymentMethod}</td>
                        <td className="py-2.5 px-3 font-black text-rose-700">{formatPrice(exp.amount)}</td>
                        <td className="py-2.5 px-3">{new Date(exp.expenseDate).toLocaleDateString('en-BD')}</td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          <button type="button" onClick={() => openEditModal('expense', exp)} className="p-1 text-gray-500 hover:text-purple-600"><Edit2 size={14} /></button>
                          <button type="button" onClick={() => setDeleteModal({ open: true, type: 'expense', item: exp })} className="p-1 text-gray-500 hover:text-red-600"><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: Product Purchasing */}
          {activeTab === 'procurements' && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={procSearch} onChange={(e) => setProcSearch(e.target.value)} placeholder="Search product or supplier..." className="input pl-8 py-1.5 text-xs w-52" />
                  </div>
                  <select value={procStatus} onChange={(e) => setProcStatus(e.target.value)} className="input py-1.5 text-xs w-auto">
                    <option value="">All Payment Status</option>
                    {meta.procurementPaymentStatuses.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <Button size="sm" onClick={() => openCreateModal('procurement')} className="bg-pink-600 hover:bg-pink-700 text-xs font-bold gap-1.5">
                  <Plus size={14} /> Record Purchase
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase">
                    <tr><th className="py-2.5 px-3">Product</th><th className="py-2.5 px-3">Supplier</th><th className="py-2.5 px-3">Qty</th><th className="py-2.5 px-3">Unit</th><th className="py-2.5 px-3">Total</th><th className="py-2.5 px-3">Paid / Due</th><th className="py-2.5 px-3">Status</th><th className="py-2.5 px-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {procurements.length === 0 ? (
                      <tr><td colSpan={8} className="py-8 text-center text-gray-400">No product purchases recorded yet.</td></tr>
                    ) : procurements.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-3 font-bold text-gray-900">{p.productName}</td>
                        <td className="py-2.5 px-3">{p.supplierName}</td>
                        <td className="py-2.5 px-3">{p.quantity}</td>
                        <td className="py-2.5 px-3">{formatPrice(p.unitCost)}</td>
                        <td className="py-2.5 px-3 font-bold">{formatPrice(p.totalCost)}</td>
                        <td className="py-2.5 px-3"><span className="text-emerald-700 font-semibold">{formatPrice(p.paidAmount)}</span> / <span className="text-red-600 font-semibold">{formatPrice(p.dueAmount)}</span></td>
                        <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.paymentStatus === 'PAID' ? 'bg-emerald-100 text-emerald-700' : p.paymentStatus === 'PARTIAL' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700'}`}>{p.paymentStatus}</span></td>
                        <td className="py-2.5 px-3 text-right space-x-1">
                          <button type="button" onClick={() => openEditModal('procurement', p)} className="p-1 text-gray-500 hover:text-purple-600"><Edit2 size={14} /></button>
                          <button type="button" onClick={() => setDeleteModal({ open: true, type: 'procurement', item: p })} className="p-1 text-gray-500 hover:text-red-600"><Trash2 size={14} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: Cash Flow */}
          {activeTab === 'cashflow' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <h2 className="text-base font-black text-gray-900">Cash Flow Statement</h2>
                <div className="divide-y divide-gray-100 text-xs sm:text-sm">
                  <div className="py-2 flex justify-between"><span>Opening Cash Balance</span><span className="font-bold">{formatPrice(cf.openingCashBalance || 0)}</span></div>
                  <div className="py-2 flex justify-between text-emerald-700"><span>+ Capital Investments</span><span className="font-bold">{formatPrice(cf.capitalInvestments || 0)}</span></div>
                  <div className="py-2 flex justify-between text-emerald-700"><span>+ Customer Payment Inflows (Delivered)</span><span className="font-bold">{formatPrice(cf.customerPaymentInflows || 0)}</span></div>
                  <div className="py-2 flex justify-between text-emerald-700"><span>+ Other Cash Inflows</span><span className="font-bold">{formatPrice(cf.otherInflows || 0)}</span></div>
                  <div className="py-2 flex justify-between text-rose-600"><span>- Supplier Payments</span><span className="font-bold">{formatPrice(cf.supplierPayments || 0)}</span></div>
                  <div className="py-2 flex justify-between text-rose-600"><span>- Operating Expense Payments</span><span className="font-bold">{formatPrice(cf.operatingExpensePayments || 0)}</span></div>
                  <div className="py-2 flex justify-between text-rose-600"><span>- Other Cash Outflows</span><span className="font-bold">{formatPrice(cf.otherOutflows || 0)}</span></div>
                  <div className="py-2.5 flex justify-between bg-amber-50 px-2 rounded-lg"><span className="font-black">Closing Cash Balance</span><span className="font-black text-gray-900">{formatPrice(cf.closingCashBalance || 0)}</span></div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-black text-gray-900">Other Cash Entries</h2>
                  <Button size="sm" onClick={() => openCreateModal('cash')} className="bg-pink-600 hover:bg-pink-700 text-xs font-bold gap-1.5">
                    <Plus size={14} /> Add Entry
                  </Button>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {cashEntries.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-6">No other cash inflows/outflows recorded.</p>
                  ) : cashEntries.map((ce) => (
                    <div key={ce.id} className="p-3 rounded-xl border border-gray-100 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {ce.entryType === 'INFLOW' ? <ArrowDownLeft size={15} className="text-emerald-600" /> : <ArrowUpRight size={15} className="text-rose-600" />}
                        <div>
                          <div className="font-bold text-gray-900">{ce.title}</div>
                          <div className="text-[10px] text-gray-400">{ce.paymentMethod} · {new Date(ce.entryDate).toLocaleDateString('en-BD')}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`font-black ${ce.entryType === 'INFLOW' ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {ce.entryType === 'INFLOW' ? '+' : '-'}{formatPrice(ce.amount)}
                        </span>
                        <button type="button" onClick={() => setDeleteModal({ open: true, type: 'cash', item: ce })} className="p-1 text-gray-400 hover:text-red-600"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: Reports & Audit Log */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-black text-gray-900">Monthly Financial Reports</h2>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => bfApi.downloadFinanceCsv('investments')} className="text-[11px]">Investments CSV</Button>
                    <Button size="sm" variant="secondary" onClick={() => bfApi.downloadFinanceCsv('expenses')} className="text-[11px]">Expenses CSV</Button>
                    <Button size="sm" variant="secondary" onClick={() => bfApi.downloadFinanceCsv('procurements')} className="text-[11px]">Purchases CSV</Button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-gray-500 uppercase">
                      <tr><th className="py-2 px-3">Month</th><th className="py-2 px-3">Retail</th><th className="py-2 px-3">Wholesale</th><th className="py-2 px-3">Investments</th><th className="py-2 px-3">Purchasing</th><th className="py-2 px-3">COGS</th><th className="py-2 px-3">Gross Profit</th><th className="py-2 px-3">Expenses</th><th className="py-2 px-3">Net P/L</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {(overview?.monthlyReports || []).length === 0 ? (
                        <tr><td colSpan={9} className="py-8 text-center text-gray-400">No financial activity in this period.</td></tr>
                      ) : overview.monthlyReports.map((r) => (
                        <tr key={r.month}>
                          <td className="py-2 px-3 font-bold">{r.month}</td>
                          <td className="py-2 px-3">{formatPrice(r.retailSales)}</td>
                          <td className="py-2 px-3">{formatPrice(r.wholesaleSales)}</td>
                          <td className="py-2 px-3">{formatPrice(r.investments)}</td>
                          <td className="py-2 px-3">{formatPrice(r.purchasing)}</td>
                          <td className="py-2 px-3">{formatPrice(r.cogs)}</td>
                          <td className="py-2 px-3 font-bold">{formatPrice(r.grossProfit)}</td>
                          <td className="py-2 px-3 text-rose-600">{formatPrice(r.expenses)}</td>
                          <td className={`py-2 px-3 font-black ${r.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{formatPrice(r.netProfit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                <h2 className="text-base font-black text-gray-900">Immutable Financial Audit Log</h2>
                <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                  {(overview?.auditLogs || []).length === 0 ? (
                    <p className="text-gray-400 text-center py-6">No financial audit events yet.</p>
                  ) : overview.auditLogs.map((log) => (
                    <div key={log.id} className="p-3 rounded-xl bg-gray-50 border border-gray-100 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-gray-900">{log.action}</span>{' '}
                        <span className="text-gray-500">on {log.entityType} #{log.entityId}</span>
                        <div className="text-[11px] text-gray-500">By {log.admin?.name || 'Admin'} ({log.admin?.email || '—'})</div>
                      </div>
                      <span className="text-[10px] text-gray-400">{new Date(log.createdAt).toLocaleString('en-BD')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formModal.open}
        onClose={() => setFormModal({ open: false, type: null, editing: null })}
        title={`${formModal.editing ? 'Edit' : 'Add'} ${formModal.type || ''}`}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          {(formModal.type === 'investment' || formModal.type === 'expense' || formModal.type === 'cash') && (
            <Input label="Title *" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          )}

          {formModal.type === 'investment' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Amount (৳) *" type="number" step="0.01" min="0.01" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
                <Input label="Date *" type="date" value={form.investmentDate || ''} onChange={(e) => setForm({ ...form, investmentDate: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Source</label><select className="input py-2 text-xs" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>{meta.investmentSources.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
                <div><label className="label">Payment Method</label><select className="input py-2 text-xs" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>{meta.paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
              </div>
              <Input label="Receipt URL (Optional)" value={form.receiptUrl || ''} onChange={(e) => setForm({ ...form, receiptUrl: e.target.value })} />
              <textarea rows={2} className="input text-xs" placeholder="Description..." value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </>
          )}

          {formModal.type === 'expense' && (
            <>
              <div><label className="label">Category *</label><select className="input py-2 text-xs" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{meta.expenseCategories.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Amount (৳) *" type="number" step="0.01" min="0.01" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
                <Input label="Date *" type="date" value={form.expenseDate || ''} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} required />
              </div>
              <div><label className="label">Payment Method</label><select className="input py-2 text-xs" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>{meta.paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
              <Input label="Receipt URL (Optional)" value={form.receiptUrl || ''} onChange={(e) => setForm({ ...form, receiptUrl: e.target.value })} />
              <textarea rows={2} className="input text-xs" placeholder="Notes / Description..." value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </>
          )}

          {formModal.type === 'procurement' && (
            <>
              <div>
                <label className="label">Link Existing Product (Optional)</label>
                <select
                  className="input py-2 text-xs"
                  value={form.productId || ''}
                  onChange={(e) => {
                    const picked = products.find((p) => String(p.id) === e.target.value);
                    setForm({
                      ...form,
                      productId: e.target.value,
                      productName: picked ? picked.name : form.productName,
                      categoryName: picked?.category?.name || form.categoryName,
                    });
                  }}
                >
                  <option value="">-- Standalone / Custom Product --</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Product Name *" value={form.productName || ''} onChange={(e) => setForm({ ...form, productName: e.target.value })} required />
                <Input label="Supplier Name *" value={form.supplierName || ''} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} required />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Input label="Quantity *" type="number" min="1" value={form.quantity || ''} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
                <Input label="Unit Cost (৳) *" type="number" step="0.01" min="0.01" value={form.unitCost || ''} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} required />
                <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 flex flex-col justify-center">
                  <span className="text-[10px] font-bold text-amber-700 uppercase">Total Cost</span>
                  <span className="font-black text-gray-900 text-sm">{formatPrice(computedProcurementTotal)}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Payment Status</label><select className="input py-2 text-xs" value={form.paymentStatus} onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}>{meta.procurementPaymentStatuses.map((st) => <option key={st} value={st}>{st}</option>)}</select></div>
                {form.paymentStatus === 'PARTIAL' && (
                  <Input label="Paid Amount (৳)" type="number" step="0.01" min="0" value={form.paidAmount || ''} onChange={(e) => setForm({ ...form, paidAmount: e.target.value })} />
                )}
                <Input label="Purchase Date *" type="date" value={form.purchaseDate || ''} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Supplier Contact" value={form.supplierContact || ''} onChange={(e) => setForm({ ...form, supplierContact: e.target.value })} />
                <Input label="Invoice URL (Optional)" value={form.invoiceUrl || ''} onChange={(e) => setForm({ ...form, invoiceUrl: e.target.value })} />
              </div>
              <textarea rows={2} className="input text-xs" placeholder="Additional notes..." value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </>
          )}

          {formModal.type === 'cash' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Type</label><select className="input py-2 text-xs" value={form.entryType} onChange={(e) => setForm({ ...form, entryType: e.target.value })}><option value="INFLOW">Cash Inflow (+)</option><option value="OUTFLOW">Cash Outflow (-)</option></select></div>
                <Input label="Amount (৳) *" type="number" step="0.01" min="0.01" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Date *" type="date" value={form.entryDate || ''} onChange={(e) => setForm({ ...form, entryDate: e.target.value })} required />
                <div><label className="label">Payment Method</label><select className="input py-2 text-xs" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>{meta.paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
              </div>
              <textarea rows={2} className="input text-xs" placeholder="Description..." value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <Button type="button" variant="ghost" size="sm" onClick={() => setFormModal({ open: false, type: null, editing: null })}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving} className="bg-pink-600 hover:bg-pink-700 font-bold">{saving ? 'Saving...' : 'Save Record'}</Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModal.open}
        onClose={() => setDeleteModal({ open: false, type: null, item: null })}
        title="Confirm Delete"
        size="sm"
      >
        <div className="space-y-4 text-center">
          <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle size={22} />
          </div>
          <p className="text-xs text-gray-600">
            Delete <strong>{deleteModal.item?.title || deleteModal.item?.productName}</strong>? Its audit log history will remain permanently preserved.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <Button variant="ghost" size="sm" onClick={() => setDeleteModal({ open: false, type: null, item: null })}>Cancel</Button>
            <Button size="sm" disabled={saving} onClick={handleConfirmDelete} className="bg-red-600 hover:bg-red-700 font-bold">{saving ? 'Deleting...' : 'Confirm Delete'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
