// frontend/src/features/admin/pages/ProductsPage.jsx
// Complete Product Management: listing, search, category filter, Add/Edit modal, image management, variants builder.

import { useState, useEffect } from 'react';
import {
  Package,
  Plus,
  Search,
  Edit2,
  Trash2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  getAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getAdminCategories,
} from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Input from '../../../components/common/Input.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';
import { formatPrice } from '../../../utils/formatters.js';

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    retailPrice: '',
    wholesalePrice: '',
    moq: '20',
    isActive: true,
    description: '',
    imageUrl: '',
    variants: [
      { size: 'M', color: 'Black', stock: 50, sku: '' },
      { size: 'L', color: 'Black', stock: 50, sku: '' },
    ],
  });
  const [formErrors, setFormErrors] = useState({});

  const fetchData = async (page = 1) => {
    setLoading(true);
    setFeedback(null);
    try {
      const [prodRes, catRes] = await Promise.all([
        getAdminProducts({
          search,
          categoryId: selectedCategory,
          status: selectedStatus,
          page,
          limit: 10,
        }),
        getAdminCategories(),
      ]);
      setProducts(prodRes.data.products || []);
      setPagination(prodRes.data.pagination || { page: 1, totalPages: 1, total: 0 });
      setCategories(catRes.data.categories || catRes.data || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load products' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(1);
  }, [selectedCategory, selectedStatus]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchData(1);
  };

  const handleOpenAdd = () => {
    setIsEditMode(false);
    setSelectedProduct(null);
    setFormData({
      name: '',
      categoryId: categories[0]?.id || '1',
      retailPrice: '',
      wholesalePrice: '',
      moq: '20',
      isActive: true,
      description: '',
      imageUrl: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600',
      variants: [
        { size: 'M', color: 'Black', stock: 50, sku: '' },
        { size: 'L', color: 'Black', stock: 50, sku: '' },
      ],
    });
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (prod) => {
    setIsEditMode(true);
    setSelectedProduct(prod);
    setFormData({
      name: prod.name,
      categoryId: prod.categoryId,
      retailPrice: prod.retailPrice,
      wholesalePrice: prod.wholesalePrice,
      moq: prod.moq || 1,
      isActive: prod.isActive,
      description: prod.description || '',
      imageUrl: prod.images?.[0]?.url || '',
      variants: prod.variants || [],
    });
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  const handleOpenDelete = (prod) => {
    setSelectedProduct(prod);
    setIsDeleteModalOpen(true);
  };

  const handleAddVariant = () => {
    setFormData((prev) => ({
      ...prev,
      variants: [...prev.variants, { size: 'XL', color: 'Navy', stock: 20, sku: '' }],
    }));
  };

  const handleRemoveVariant = (index) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== index),
    }));
  };

  const handleVariantChange = (index, field, value) => {
    setFormData((prev) => {
      const copy = [...prev.variants];
      copy[index] = { ...copy[index], [field]: value };
      return { ...prev, variants: copy };
    });
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Product name is required';
    if (!formData.retailPrice || Number(formData.retailPrice) <= 0) errs.retailPrice = 'Valid retail price required';
    if (!formData.wholesalePrice || Number(formData.wholesalePrice) <= 0) errs.wholesalePrice = 'Valid wholesale price required';

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setActionLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        categoryId: parseInt(formData.categoryId, 10),
        retailPrice: parseFloat(formData.retailPrice),
        wholesalePrice: parseFloat(formData.wholesalePrice),
        moq: parseInt(formData.moq, 10) || 1,
        isActive: Boolean(formData.isActive),
        description: formData.description,
        images: formData.imageUrl ? [{ url: formData.imageUrl, isPrimary: true }] : [],
        variants: formData.variants.map((v) => ({
          size: v.size,
          color: v.color,
          stock: parseInt(v.stock, 10) || 0,
          sku: v.sku || null,
        })),
      };

      if (isEditMode) {
        await updateProduct(selectedProduct.id, payload);
        setFeedback({ type: 'success', message: `Product "${formData.name}" updated successfully.` });
      } else {
        await createProduct(payload);
        setFeedback({ type: 'success', message: `Product "${formData.name}" published successfully.` });
      }

      setIsFormModalOpen(false);
      fetchData(pagination.page);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to save product' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedProduct) return;
    setActionLoading(true);
    try {
      await deleteProduct(selectedProduct.id);
      setIsDeleteModalOpen(false);
      setFeedback({ type: 'success', message: `Product "${selectedProduct.name}" deleted.` });
      fetchData(pagination.page);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Could not delete product' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
            <Package size={13} /> Product Management
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Apparel Catalogue</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Configure retail & wholesale lot pricing, MOQ requirements, variants, and stock.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenAdd}
          className="bg-purple-600 hover:bg-purple-700 text-xs font-bold gap-2 py-2.5 self-start sm:self-auto shadow-md"
        >
          <Plus size={16} /> Add New Product
        </Button>
      </div>

      {/* Global Feedback */}
      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* Filters and Search Bar */}
      <div className="card p-4 bg-white border border-gray-100 shadow-sm rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="input py-2 text-xs w-auto cursor-pointer"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="input py-2 text-xs w-auto cursor-pointer"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active (Published)</option>
            <option value="INACTIVE">Inactive (Draft)</option>
          </select>
        </div>

        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-sm w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search by product name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 py-2 text-xs w-full"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm" className="text-xs py-2">
            Search
          </Button>
        </form>
      </div>

      {/* Products Table */}
      <div className="card bg-white border border-gray-100 shadow-sm rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-20">
            <Loader message="Loading apparel products..." />
          </div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <Package size={36} className="mx-auto text-gray-300 mb-2" />
            <p className="font-semibold text-gray-700">No products found</p>
            <p className="text-xs text-gray-400 mt-1">Try clearing your filters or create a new product</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50/80 border-b border-gray-100 text-gray-400 text-[11px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Retail Price</th>
                  <th className="py-3 px-4">Wholesale Price</th>
                  <th className="py-3 px-4">MOQ</th>
                  <th className="py-3 px-4">Total Stock</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((p) => {
                  const primaryImg = p.images?.find((img) => img.isPrimary)?.url || p.images?.[0]?.url;
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/60 transition">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={primaryImg || 'https://placehold.co/60x60'}
                            alt={p.name}
                            className="w-10 h-10 object-cover rounded-xl border border-gray-100 shadow-sm shrink-0"
                          />
                          <div>
                            <div className="font-bold text-gray-900">{p.name}</div>
                            <div className="text-[10px] text-gray-400">Slug: {p.slug}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-gray-600 font-medium">
                        {p.category?.name || 'Uncategorized'}
                      </td>

                      <td className="py-3 px-4 font-bold text-gray-900">
                        {formatPrice(p.retailPrice)}
                      </td>

                      <td className="py-3 px-4 font-black text-purple-700">
                        {formatPrice(p.wholesalePrice)}
                      </td>

                      <td className="py-3 px-4 font-semibold text-gray-700">
                        {p.moq || 1} units
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`font-bold px-2 py-0.5 rounded-full text-xs ${
                            p.totalStock < 10
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {p.totalStock} units
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <Badge
                          variant={p.isActive ? 'active' : 'inactive'}
                          label={p.isActive ? 'Active' : 'Draft'}
                        />
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(p)}
                            className="p-1.5 text-gray-500 hover:text-purple-600"
                            title="Edit Product"
                          >
                            <Edit2 size={15} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenDelete(p)}
                            className="p-1.5 text-gray-500 hover:text-red-600"
                            title="Delete Product"
                          >
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchData(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchData(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ── Add / Edit Product Modal ───────────────────────────────────── */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={isEditMode ? `Edit Product: ${selectedProduct?.name}` : 'Create New Apparel Product'}
        size="xl"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4 text-xs sm:text-sm">
          <Input
            label="Product Title"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Premium Cotton Panjabi - Festive Edition"
            error={formErrors.name}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Category *</label>
              <select
                value={formData.categoryId}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                className="input py-2 text-xs"
                required
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Primary Image URL"
              value={formData.imageUrl}
              onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
              placeholder="https://images.unsplash.com/..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Retail Unit Price (৳)"
              type="number"
              value={formData.retailPrice}
              onChange={(e) => setFormData({ ...formData, retailPrice: e.target.value })}
              placeholder="1650"
              error={formErrors.retailPrice}
              required
            />

            <Input
              label="Wholesale Unit Price (৳)"
              type="number"
              value={formData.wholesalePrice}
              onChange={(e) => setFormData({ ...formData, wholesalePrice: e.target.value })}
              placeholder="950"
              error={formErrors.wholesalePrice}
              required
            />

            <Input
              label="Wholesale MOQ (Units)"
              type="number"
              value={formData.moq}
              onChange={(e) => setFormData({ ...formData, moq: e.target.value })}
              placeholder="20"
              required
            />
          </div>

          <div>
            <label className="label">Product Description</label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Fabric details, GSM, comfort, fit..."
              className="input py-2 text-xs resize-none"
            />
          </div>

          {/* Variants Builder */}
          <div className="border-t border-gray-100 pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-gray-900 text-xs">Size & Color Variants</span>
              <button
                type="button"
                onClick={handleAddVariant}
                className="text-xs text-purple-700 hover:underline font-bold flex items-center gap-1"
              >
                <Plus size={12} /> Add Variant
              </button>
            </div>

            <div className="space-y-2 max-h-40 overflow-y-auto">
              {formData.variants.map((v, i) => (
                <div key={i} className="flex items-center gap-2 bg-gray-50 p-2 rounded-xl">
                  <input
                    type="text"
                    placeholder="Size (e.g. M)"
                    value={v.size}
                    onChange={(e) => handleVariantChange(i, 'size', e.target.value)}
                    className="input py-1 text-xs w-20"
                  />
                  <input
                    type="text"
                    placeholder="Color (e.g. Black)"
                    value={v.color}
                    onChange={(e) => handleVariantChange(i, 'color', e.target.value)}
                    className="input py-1 text-xs w-28"
                  />
                  <input
                    type="number"
                    placeholder="Stock"
                    value={v.stock}
                    onChange={(e) => handleVariantChange(i, 'stock', e.target.value)}
                    className="input py-1 text-xs w-20"
                  />
                  <input
                    type="text"
                    placeholder="SKU"
                    value={v.sku || ''}
                    onChange={(e) => handleVariantChange(i, 'sku', e.target.value)}
                    className="input py-1 text-xs flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveVariant(i)}
                    className="p-1 text-red-500 hover:text-red-700"
                    title="Remove variant"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isActiveCheck"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="rounded text-purple-600 focus:ring-purple-500"
            />
            <label htmlFor="isActiveCheck" className="text-xs font-semibold text-gray-700 cursor-pointer">
              Publish immediately on public store
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsFormModalOpen(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={actionLoading}
              className="bg-purple-600 hover:bg-purple-700 font-bold"
            >
              {actionLoading ? 'Saving...' : isEditMode ? 'Update Product' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Delete Confirmation Modal ─────────────────────────────────── */}
      {selectedProduct && (
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          title="Delete Product"
          size="md"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
              <AlertTriangle size={26} />
            </div>
            <div className="text-center">
              <h3 className="font-bold text-gray-900 text-base">
                Delete "{selectedProduct.name}"?
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                This action will remove the product and all associated variants. This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={actionLoading}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmDelete}
                disabled={actionLoading}
                className="bg-red-600 hover:bg-red-700 font-bold"
              >
                {actionLoading ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
