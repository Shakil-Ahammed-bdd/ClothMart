// frontend/src/features/admin/pages/CategoriesPage.jsx
// Complete Category Management: listing, Add/Edit modal, active toggle, and safe deletion checks.

import { useState, useEffect } from 'react';
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  AlertTriangle,
  Package,
  ExternalLink,
} from 'lucide-react';
import {
  getAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  uploadCategoryImage,
} from '../services/adminService.js';
import ImageUploadField from '../../../components/common/ImageUploadField.jsx';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Input from '../../../components/common/Input.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';

const getVisibilityLabel = (item) => {
  const retail = item?.showOnRetail !== false;
  const wholesale = item?.showOnWholesale !== false;
  if (retail && wholesale) return 'Both';
  if (retail) return 'Retail';
  if (wholesale) return 'Wholesale';
  return 'Hidden';
};

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [formError, setFormError] = useState('');
  const [reassignTargetId, setReassignTargetId] = useState('');

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    heading: '',
    subtitle: '',
    description: '',
    imageUrl: '',
    bannerUrl: '',
    mobileBannerUrl: '',
    bannerAlt: '',
    showBanner: true,
    showDescription: true,
    isFeatured: false,
    showInNav: true,
    showOnRetail: true,
    showOnWholesale: true,
    seoTitle: '',
    seoDescription: '',
    seoKeywords: '',
    sortOrder: 0,
    isActive: true,
  });
  const [slugTouched, setSlugTouched] = useState(false);

  const fetchCategories = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await getAdminCategories({ search, limit: 100 });
      setCategories(res.data.categories || res.data || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load categories' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleOpenAdd = () => {
    setIsEditMode(false);
    setSelectedCategory(null);
    setSlugTouched(false);
    setFormError('');
    setFormData({
      name: '',
      slug: '',
      heading: '',
      subtitle: '',
      description: '',
      imageUrl: '',
      bannerUrl: '',
      mobileBannerUrl: '',
      bannerAlt: '',
      showBanner: true,
      showDescription: true,
      isFeatured: false,
      showInNav: true,
      showOnRetail: true,
      showOnWholesale: true,
      seoTitle: '',
      seoDescription: '',
      seoKeywords: '',
      sortOrder: categories.length + 1,
      isActive: true,
    });
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (cat) => {
    setIsEditMode(true);
    setSelectedCategory(cat);
    setSlugTouched(true);
    setFormError('');
    setFormData({
      name: cat.name,
      slug: cat.slug || '',
      heading: cat.heading || '',
      subtitle: cat.subtitle || '',
      description: cat.description || '',
      imageUrl: cat.imageUrl || '',
      bannerUrl: cat.bannerUrl || '',
      mobileBannerUrl: cat.mobileBannerUrl || '',
      bannerAlt: cat.bannerAlt || '',
      showBanner: cat.showBanner !== false,
      showDescription: cat.showDescription !== false,
      isFeatured: Boolean(cat.isFeatured),
      showInNav: cat.showInNav !== false,
      showOnRetail: cat.showOnRetail !== false,
      showOnWholesale: cat.showOnWholesale !== false,
      seoTitle: cat.seoTitle || '',
      seoDescription: cat.seoDescription || '',
      seoKeywords: cat.seoKeywords || '',
      sortOrder: cat.sortOrder || 0,
      isActive: cat.isActive !== false,
    });
    setIsFormModalOpen(true);
  };

  const handleOpenDelete = (cat) => {
    setSelectedCategory(cat);
    setReassignTargetId('');
    setIsDeleteModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formData.name.trim()) {
      setFormError('Category name is required.');
      return;
    }
    if (!formData.showOnRetail && !formData.showOnWholesale) {
      setFormError('Please select at least one storefront (Retail or Wholesale).');
      return;
    }

    setActionLoading(true);
    try {
      if (isEditMode) {
        await updateCategory(selectedCategory.id, formData);
        setFeedback({ type: 'success', message: `Category "${formData.name}" updated successfully.` });
      } else {
        await createCategory(formData);
        setFeedback({ type: 'success', message: `Category "${formData.name}" created successfully.` });
      }
      setIsFormModalOpen(false);
      window.dispatchEvent(new CustomEvent('clothmart:categories-updated'));
      await fetchCategories();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save category';
      setFormError(msg);
      setFeedback({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedCategory) return;
    setActionLoading(true);
    try {
      const deletedId = selectedCategory.id;
      const deletedName = selectedCategory.name;
      const hasProducts = (selectedCategory.productCount || 0) > 0;
      const res = await deleteCategory(
        deletedId,
        hasProducts && reassignTargetId
          ? { reassignToCategoryId: parseInt(reassignTargetId, 10) }
          : undefined
      );
      setIsDeleteModalOpen(false);
      setCategories((prev) => prev.filter((item) => item.id !== deletedId));
      setFeedback({
        type: 'success',
        message: res?.message || `Category "${deletedName}" deleted successfully.`,
      });
      setSelectedCategory(null);
      setReassignTargetId('');
      window.dispatchEvent(new CustomEvent('clothmart:categories-updated'));
      await fetchCategories();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Cannot delete category' });
      setIsDeleteModalOpen(false);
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
            <Layers size={13} /> Categories
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Apparel Categories</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Organize retail and wholesale apparel collections, navigation menus, and department filters.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenAdd}
          className="bg-purple-600 hover:bg-purple-700 text-xs font-bold gap-2 py-2.5 self-start sm:self-auto shadow-md"
        >
          <Plus size={16} /> Add Category
        </Button>
      </div>

      {/* Global Feedback */}
      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* Categories Grid */}
      {loading ? (
        <div className="py-20">
          <Loader message="Loading categories..." />
        </div>
      ) : categories.length === 0 ? (
        <div className="card p-12 bg-white text-center text-gray-400 rounded-2xl border border-gray-100">
          <Layers size={36} className="mx-auto text-gray-300 mb-2" />
          <p className="font-semibold text-gray-700">No categories found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="card p-5 bg-white border border-gray-100 shadow-sm rounded-2xl hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    Order #{cat.sortOrder || 0}
                  </span>
                  <Badge
                    variant={cat.isActive !== false ? 'active' : 'inactive'}
                    label={cat.isActive !== false ? 'Active' : 'Inactive'}
                  />
                </div>

                <h3 className="font-bold text-gray-900 text-base mb-1">{cat.name}</h3>
                <p className="text-xs text-gray-500 line-clamp-2 min-h-[32px]">
                  {cat.description || 'No description provided'}
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-lg w-fit">
                    <Package size={13} /> {cat.productCount || 0} Products
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      cat.showOnRetail !== false && cat.showOnWholesale !== false
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : cat.showOnRetail !== false
                        ? 'bg-pink-50 text-pink-700 border border-pink-200'
                        : cat.showOnWholesale !== false
                        ? 'bg-purple-50 text-purple-700 border border-purple-200'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {getVisibilityLabel(cat)}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      cat.showInNav !== false
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-gray-100 text-gray-500 border border-gray-200'
                    }`}
                  >
                    {cat.showInNav !== false ? 'In Navbar' : 'Hidden from Navbar'}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 mt-4 flex items-center justify-between">
                <span className="text-[10px] text-gray-400">Slug: {cat.slug}</span>
                <div className="flex items-center gap-1">
                  {cat.isActive !== false && cat.slug && (
                    <a
                      href={`/category/${cat.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-lg text-gray-500 hover:text-primary-600 hover:bg-gray-100 transition"
                      title="Preview Category Landing Page"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenEdit(cat)}
                    className="p-1.5 text-gray-500 hover:text-purple-600"
                    title="Edit Category"
                  >
                    <Edit2 size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenDelete(cat)}
                    className="p-1.5 text-gray-500 hover:text-red-600"
                    title="Delete Category"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Add / Edit Modal ───────────────────────────────────────────── */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={isEditMode ? `Edit Category: ${selectedCategory?.name}` : 'Create Category'}
        size="lg"
      >
        <form onSubmit={handleFormSubmit} className="space-y-5 text-xs sm:text-sm max-h-[75vh] overflow-y-auto pr-1">
          {formError && (
            <Alert type="error" message={formError} onClose={() => setFormError('')} />
          )}
          {/* Basic Information */}
          <div className="space-y-3 bg-gray-50/70 p-4 rounded-xl border border-gray-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">Basic Information</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Category Name"
                value={formData.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    name: val,
                    ...( !slugTouched
                      ? {
                          slug: val
                            .toLowerCase()
                            .trim()
                            .replace(/\s+/g, '-')
                            .replace(/[^\w-]+/g, '')
                            .replace(/--+/g, '-'),
                        }
                      : {}),
                  }));
                }}
                placeholder="e.g. Baby Girls"
                required
              />
              <Input
                label="Category Slug (URL)"
                value={formData.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setFormData((prev) => ({ ...prev, slug: e.target.value }));
                }}
                placeholder="e.g. baby-girls"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Category Heading (Optional)"
                value={formData.heading}
                onChange={(e) => setFormData((prev) => ({ ...prev, heading: e.target.value }))}
                placeholder="e.g. BABY GIRLS COLLECTION"
              />
              <Input
                label="Promotional Subtitle (Optional)"
                value={formData.subtitle}
                onChange={(e) => setFormData((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="e.g. GIRLS T-SHIRTS & PARTY DRESSES"
              />
            </div>

            <div>
              <label className="label">Category Description</label>
              <textarea
                rows={3}
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Collection overview shown above the category banner..."
                className="input py-2 text-xs resize-y"
              />
            </div>
          </div>

          {/* Visual Content */}
          <div className="space-y-3 bg-gray-50/70 p-4 rounded-xl border border-gray-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">Visual Content &amp; Banners</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ImageUploadField
                label="Desktop Banner Image"
                value={formData.bannerUrl}
                aspectRatio={16 / 5}
                onChange={(url) => setFormData((prev) => ({ ...prev, bannerUrl: url }))}
                onUploadFile={async (file, onProgress) => {
                  const res = await uploadCategoryImage(file, onProgress);
                  return res.data.url;
                }}
              />
              <ImageUploadField
                label="Mobile Banner Image (Optional)"
                value={formData.mobileBannerUrl}
                aspectRatio={16 / 9}
                onChange={(url) => setFormData((prev) => ({ ...prev, mobileBannerUrl: url }))}
                onUploadFile={async (file, onProgress) => {
                  const res = await uploadCategoryImage(file, onProgress);
                  return res.data.url;
                }}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <ImageUploadField
                label="Category Thumbnail"
                value={formData.imageUrl}
                aspectRatio={1}
                onChange={(url) => setFormData((prev) => ({ ...prev, imageUrl: url }))}
                onUploadFile={async (file, onProgress) => {
                  const res = await uploadCategoryImage(file, onProgress);
                  return res.data.url;
                }}
              />
              <Input
                label="Banner Alt Text"
                value={formData.bannerAlt}
                onChange={(e) => setFormData((prev) => ({ ...prev, bannerAlt: e.target.value }))}
                placeholder="Descriptive alt text for banner image"
              />
            </div>
          </div>

          {/* Storefront Visibility */}
          <div className="space-y-3 bg-pink-50/40 p-4 rounded-xl border border-pink-200/80">
            <div>
              <h4 className="text-sm font-semibold text-gray-900">Storefront Visibility *</h4>
              <p className="text-xs text-gray-600 mt-1">
                Choose where this category will be displayed. You must select Retail, Wholesale, or both.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 cursor-pointer text-sm transition ${
                  formData.showOnRetail
                    ? 'bg-white border-pink-400 ring-2 ring-pink-200/70 text-gray-900 font-semibold'
                    : 'bg-white/70 border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(formData.showOnRetail)}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, showOnRetail: e.target.checked }));
                    setFormError('');
                  }}
                  className="rounded text-pink-600 focus:ring-pink-500 h-4 w-4"
                />
                <div>
                  <span className="text-xs font-bold block">Retail</span>
                  <span className="text-[10px] text-gray-500 font-normal">Show in Retail storefront</span>
                </div>
              </label>
              <label
                className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 cursor-pointer text-sm transition ${
                  formData.showOnWholesale
                    ? 'bg-white border-amber-400 ring-2 ring-amber-200/70 text-gray-900 font-semibold'
                    : 'bg-white/70 border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(formData.showOnWholesale)}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, showOnWholesale: e.target.checked }));
                    setFormError('');
                  }}
                  className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                />
                <div>
                  <span className="text-xs font-bold block">Wholesale</span>
                  <span className="text-[10px] text-gray-500 font-normal">Show in Wholesale storefront</span>
                </div>
              </label>
            </div>
            <label
              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 cursor-pointer text-sm transition ${
                formData.showInNav
                  ? 'bg-white border-emerald-400 ring-2 ring-emerald-200/70 text-gray-900 font-semibold'
                  : 'bg-white/70 border-gray-200 text-gray-600 hover:border-gray-300'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(formData.showInNav)}
                onChange={(e) => setFormData((prev) => ({ ...prev, showInNav: e.target.checked }))}
                className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
              />
              <div>
                <span className="text-xs font-bold block">Show in Navbar</span>
                <span className="text-[10px] text-gray-500 font-normal">
                  {formData.showInNav
                    ? 'Yes, show this category in Navbar (auto-moves overflow to More).'
                    : 'No, keep this category hidden from Navbar.'}
                </span>
              </div>
            </label>
          </div>

          {/* Display Settings */}
          <div className="space-y-3 bg-gray-50/70 p-4 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between gap-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">Display Settings</h4>
              <div className="w-32">
                <Input
                  label="Display Order"
                  type="number"
                  value={formData.sortOrder}
                  onChange={(e) => setFormData((prev) => ({ ...prev, sortOrder: e.target.value }))}
                  placeholder="1"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                ['isActive', 'Active Category'],
                ['showBanner', 'Show Category Banner'],
                ['showDescription', 'Show Category Description'],
                ['isFeatured', 'Featured Category'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer text-gray-700 font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(formData[key])}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="rounded text-purple-600 focus:ring-purple-500"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* SEO Settings */}
          <div className="space-y-3 bg-gray-50/70 p-4 rounded-xl border border-gray-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">SEO Settings</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="SEO Title"
                value={formData.seoTitle}
                onChange={(e) => setFormData((prev) => ({ ...prev, seoTitle: e.target.value }))}
                placeholder="e.g. Baby Girls Dresses | ClothMart"
              />
              <Input
                label="SEO Keywords (Optional)"
                value={formData.seoKeywords}
                onChange={(e) => setFormData((prev) => ({ ...prev, seoKeywords: e.target.value }))}
                placeholder="baby girls, party dress, frocks"
              />
            </div>
            <div>
              <label className="label">SEO Meta Description</label>
              <textarea
                rows={2}
                value={formData.seoDescription}
                onChange={(e) => setFormData((prev) => ({ ...prev, seoDescription: e.target.value }))}
                placeholder="Search engine meta description..."
                className="input py-2 text-xs resize-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 sticky bottom-0 bg-white py-2">
            <div>
              {isEditMode && formData.slug && formData.isActive && (
                <a
                  href={`/category/${formData.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:text-primary-700"
                >
                  <ExternalLink size={14} /> Preview Category Page
                </a>
              )}
            </div>
            <div className="flex items-center gap-3">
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
                {actionLoading ? 'Saving...' : isEditMode ? 'Update Category' : 'Create Category'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* ── Safe Deletion Modal ────────────────────────────────────────── */}
      {selectedCategory && (
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          title="Delete Category"
          size="md"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
              <AlertTriangle size={26} />
            </div>
            <div className="text-center space-y-2">
              <h3 className="font-bold text-gray-900 text-base">
                Delete "{selectedCategory.name}"?
              </h3>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-pink-50 text-pink-800 border border-pink-200">
                Visibility: {getVisibilityLabel(selectedCategory)}
              </div>
              {selectedCategory.productCount > 0 ? (
                <div className="mt-2 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 text-left space-y-2.5">
                  <div>
                    <span className="font-bold block mb-1">SAFEGUARD WARNING:</span>
                    This category is currently assigned to{' '}
                    <span className="font-black">{selectedCategory.productCount} product(s)</span>.
                    ClothMart never silently deletes products when removing a category.
                  </div>
                  {categories.filter((c) => c.id !== selectedCategory.id).length > 0 ? (
                    <div className="space-y-1">
                      <label className="block font-bold text-red-900">
                        Move all {selectedCategory.productCount} product(s) to another category before deleting:
                      </label>
                      <select
                        value={reassignTargetId}
                        onChange={(e) => setReassignTargetId(e.target.value)}
                        className="input py-2 text-xs bg-white border-red-300"
                      >
                        <option value="">-- Select target category --</option>
                        {categories
                          .filter((c) => c.id !== selectedCategory.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({getVisibilityLabel(c)})
                            </option>
                          ))}
                      </select>
                    </div>
                  ) : (
                    <p className="text-[11px] font-semibold">
                      Create another category first so these products can be reassigned safely.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-gray-500 mt-1">
                  This category has no products assigned and can be safely removed.
                </p>
              )}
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
                disabled={
                  actionLoading ||
                  (selectedCategory.productCount > 0 && !reassignTargetId)
                }
                className="bg-red-600 hover:bg-red-700 font-bold disabled:opacity-50"
              >
                {actionLoading
                  ? 'Deleting...'
                  : selectedCategory.productCount > 0
                  ? 'Move Products & Delete'
                  : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
