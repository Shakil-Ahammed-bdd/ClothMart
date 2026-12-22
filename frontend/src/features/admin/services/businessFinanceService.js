// frontend/src/features/admin/services/businessFinanceService.js
import api from '../../../services/api.js';

const BASE = '/admin/business-finance';

export const getFinanceOverview = async (params = {}) => (await api.get(`${BASE}/overview`, { params })).data;

export const listInvestments = async (params = {}) => (await api.get(`${BASE}/investments`, { params })).data;
export const createInvestment = async (data) => (await api.post(`${BASE}/investments`, data)).data;
export const updateInvestment = async (id, data) => (await api.put(`${BASE}/investments/${id}`, data)).data;
export const deleteInvestment = async (id) => (await api.delete(`${BASE}/investments/${id}`)).data;

export const listExpenses = async (params = {}) => (await api.get(`${BASE}/expenses`, { params })).data;
export const createExpense = async (data) => (await api.post(`${BASE}/expenses`, data)).data;
export const updateExpense = async (id, data) => (await api.put(`${BASE}/expenses/${id}`, data)).data;
export const deleteExpense = async (id) => (await api.delete(`${BASE}/expenses/${id}`)).data;

export const listProcurements = async (params = {}) => (await api.get(`${BASE}/procurements`, { params })).data;
export const createProcurement = async (data) => (await api.post(`${BASE}/procurements`, data)).data;
export const updateProcurement = async (id, data) => (await api.put(`${BASE}/procurements/${id}`, data)).data;
export const deleteProcurement = async (id) => (await api.delete(`${BASE}/procurements/${id}`)).data;

export const listCashEntries = async () => (await api.get(`${BASE}/cash-entries`)).data;
export const createCashEntry = async (data) => (await api.post(`${BASE}/cash-entries`, data)).data;
export const deleteCashEntry = async (id) => (await api.delete(`${BASE}/cash-entries/${id}`)).data;

export const downloadFinanceCsv = async (reportType, params = {}) => {
  const response = await api.get(`${BASE}/export/${reportType}`, { params, responseType: 'blob' });
  const blobUrl = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', `clothmart-finance-${reportType}-${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
};
