// frontend/src/features/admin/pages/AdminBannersPage.jsx
// Dedicated Admin Banner Management (/admin/banners) with separate Retail & Wholesale tabs.

import { useState, useEffect, useCallback } from 'react';
import {
  Image as ImageIcon,
  Plus,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Store,
  Building2,
  CheckCircle2,
  AlertCircle,
  Power,
  Eye,
} from 'lucide-react';
import {
  getAdminBanners,
  createAdminBanner,
  updateAdminBanner,
  reorderAdminBanners,
  deleteAdminBanner,
  uploadBannerImage,
} from '../services/adminService.js';
import ImageUploadField from '../../../components/common/ImageUploadField.jsx';
import Button from '../../../components/common/Button.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Input from '../../../components/common/Input.jsx';
import Loader from '../../../components/common/Loader.jsx';
import Badge from '../../../components/common/Badge.jsx';

const EMPTY_FORM = {
  imageUrl: '',
  title: '',
  subtitle: '',
  buttonText: '',
  buttonLink: '',
  sortOrder: 1,
  isActive: true,
};

export default function AdminBannersPage() {
  const [activePortal, setActivePortal] = useState('RETAIL');
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [previewBanner, setPreviewBanner] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const fetchBanners = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAdminBanners(activePortal);
      setBanners(res.data || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load banners.',
      });
    } finally {
      setLoading(false);
    }
  }, [activePortal]);

  useEffect(() => {
    fetchBanners();
  }, [fetchBanners]);

  const handleOpenAdd = () => {
    setEditingBanner(null);
    setFormData({
      ...EMPTY_FORM,
      buttonText: activePortal === 'RETAIL' ? 'Shop Now' : 'Browse Wholesale',
      buttonLink: activePortal === 'RETAIL' ? '/shop' : '/shop/wholesale',
      sortOrder: banners.length + 1,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (banner) => {
    setEditingBanner(banner);
    setFormData({
      imageUrl: banner.imageUrl || '',
      title: banner.title || '',
      subtitle: banner.subtitle || '',
      buttonText: banner.buttonText || '',
      buttonLink: banner.buttonLink || '',
      sortOrder: banner.sortOrder || 1,
      isActive: banner.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSaveBanner = async (e) => {
    e.preventDefault();
    if (!formData.imageUrl) {
      setFeedback({ type: 'error', message: 'Please upload a banner image before saving.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        ...formData,
        portal: activePortal,
        sortOrder: Number(formData.sortOrder) || 1,
      };
      if (editingBanner) {
        await updateAdminBanner(editingBanner.id, payload);
        setFeedback({
          type: 'success',
          message: `${activePortal === 'RETAIL' ? 'Retail' : 'Wholesale'} banner updated successfully.`,
        });
      } else {
        await createAdminBanner(payload);
        setFeedback({
          type: 'success',
          message: `New ${activePortal === 'RETAIL' ? 'Retail' : 'Wholesale'} banner created successfully.`,
        });
      }
      setModalOpen(false);
      await fetchBanners();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Could not save banner.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner) => {
    try {
      await updateAdminBanner(banner.id, { isActive: !banner.isActive });
      setFeedback({
        type: 'success',
        message: `Banner ${!banner.isActive ? 'activated' : 'deactivated'}.`,
      });
      await fetchBanners();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Could not update banner status.',
      });
    }
  };

  const handleMove = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= banners.length) return;
    const next = [...banners];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    const orderedIds = next.map((b) => b.id);
    try {
      const res = await reorderAdminBanners(activePortal, orderedIds);
      setBanners(res.data || next);
      setFeedback({ type: 'success', message: 'Banner display order updated.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Could not reorder banners.',
      });
    }
  };

  const handleDelete = async (banner) => {
    if (!window.confirm(`Delete this ${activePortal.toLowerCase()} banner?`)) return;
    try {
      await deleteAdminBanner(banner.id);
      setFeedback({ type: 'success', message: 'Banner deleted successfully.' });
      await fetchBanners();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Could not delete banner.',
      });
    }
  };

  const isRetailTab = activePortal === 'RETAIL';

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-0.5 rounded-full mb-1">
            <ImageIcon size={13} /> Storefront &amp; B2B Media
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Banner Management</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Independently upload, reorder, activate, and manage homepage carousel banners for Retail and Wholesale portals.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleOpenAdd}
          className="gap-1.5 font-bold self-start sm:self-auto"
        >
          <Plus size={15} /> Add New {isRetailTab ? 'Retail' : 'Wholesale'} Banner
        </Button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Portal Tabs */}
      <div className="bg-white p-2 rounded-2xl border border-gray-100 shadow-sm inline-flex gap-2">
        <button
          type="button"
          onClick={() => setActivePortal('RETAIL')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
            isRetailTab
              ? 'bg-primary-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Store size={15} /> Retail Banners
        </button>
        <button
          type="button"
          onClick={() => setActivePortal('WHOLESALE')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
            !isRetailTab
              ? 'bg-gray-900 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Building2 size={15} /> Wholesale Banners
        </button>
      </div>

      {/* Banner List */}
      {loading ? (
        <Loader message={`Loading ${isRetailTab ? 'retail' : 'wholesale'} banners...`} />
      ) : banners.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-12 text-center">
          <ImageIcon size={36} className="mx-auto text-gray-300 mb-3" />
          <h2 className="text-base font-bold text-gray-900 mb-1">
            No {isRetailTab ? 'Retail' : 'Wholesale'} Banners Yet
          </h2>
          <p className="text-xs text-gray-500 max-w-md mx-auto mb-5">
            Upload 3–4 promotional banners for the {isRetailTab ? 'Retail Homepage' : 'Wholesale Portal'}. Active banners rotate automatically every 5 seconds.
          </p>
          <Button variant="primary" size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus size={14} /> Add New {isRetailTab ? 'Retail' : 'Wholesale'} Banner
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {banners.map((banner, idx) => (
            <div
              key={banner.id}
              className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm flex flex-col"
            >
              <div className="relative aspect-[16/7] bg-gray-100 overflow-hidden">
                <img
                  src={banner.imageUrl}
                  alt={banner.title || `Banner ${idx + 1}`}
                  className="w-full h-full object-contain mx-auto"
                />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="bg-gray-900/85 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                    Order #{banner.sortOrder}
                  </span>
                  <Badge
                    variant={banner.isActive ? 'active' : 'inactive'}
                    label={banner.isActive ? 'Active' : 'Inactive'}
                  />
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 line-clamp-1">
                    {banner.title || '(Image-only Banner)'}
                  </h3>
                  {banner.subtitle && (
                    <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">{banner.subtitle}</p>
                  )}
                  {(banner.buttonText || banner.buttonLink) && (
                    <p className="text-[11px] text-primary-600 font-medium mt-1.5 truncate">
                      CTA: {banner.buttonText || 'Link'} → {banner.buttonLink || '/'}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === banners.length - 1}
                      title="Move down"
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewBanner(banner)}
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-primary-600 hover:bg-gray-50"
                      title="Preview Banner"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(banner)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        banner.isActive
                          ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Power size={12} /> {banner.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(banner)}
                      className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-primary-600 hover:bg-gray-50"
                      title="Edit Banner"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(banner)}
                      className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      title="Delete Banner"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Banner Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingBanner
            ? `Edit ${isRetailTab ? 'Retail' : 'Wholesale'} Banner`
            : `Add New ${isRetailTab ? 'Retail' : 'Wholesale'} Banner`
        }
        size="lg"
      >
        <form onSubmit={handleSaveBanner} className="space-y-4 text-xs sm:text-sm">
          <ImageUploadField
            label="Banner Image (JPG, PNG, WebP)"
            value={formData.imageUrl}
            aspectRatio={16 / 5}
            onChange={(url) => setFormData((p) => ({ ...p, imageUrl: url }))}
            onUploadFile={async (file, onProgress) => {
              const res = await uploadBannerImage(file, onProgress);
              return res.data.url;
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Banner Title (Optional)"
              value={formData.title}
              onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
              placeholder={isRetailTab ? 'e.g. Winter Collection 2026' : 'e.g. Bulk Lot Deals'}
            />
            <Input
              label="Display Order"
              type="number"
              min={1}
              value={formData.sortOrder}
              onChange={(e) => setFormData((p) => ({ ...p, sortOrder: e.target.value }))}
            />
          </div>

          <div>
            <label className="label">Subtitle / Description (Optional)</label>
            <textarea
              rows={2}
              value={formData.subtitle}
              onChange={(e) => setFormData((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder="Short promotional copy displayed over the banner..."
              className="input py-2 text-xs resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Button Text (Optional)"
              value={formData.buttonText}
              onChange={(e) => setFormData((p) => ({ ...p, buttonText: e.target.value }))}
              placeholder="e.g. Shop Now"
            />
            <Input
              label="Button Destination URL (Optional)"
              value={formData.buttonLink}
              onChange={(e) => setFormData((p) => ({ ...p, buttonLink: e.target.value }))}
              placeholder={isRetailTab ? '/shop' : '/shop/wholesale'}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={formData.isActive}
              onChange={(e) => setFormData((p) => ({ ...p, isActive: e.target.checked }))}
              className="rounded text-primary-600"
            />
            Active (Visible in {isRetailTab ? 'Retail Homepage' : 'Wholesale Portal'} Carousel)
          </label>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            {formData.imageUrl && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPreviewBanner({ ...formData, portal: activePortal })}
              >
                <Eye size={14} /> Preview
              </Button>
            )}
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? 'Saving...' : editingBanner ? 'Update Banner' : 'Save Banner'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Banner Preview Modal */}
      <Modal
        isOpen={Boolean(previewBanner)}
        onClose={() => setPreviewBanner(null)}
        title="Banner Preview (Full Uncropped View)"
        size="lg"
      >
        {previewBanner && (
          <div className="space-y-4">
            <div className="relative w-full rounded-xl overflow-hidden bg-gradient-to-r from-gray-900 via-primary-950 to-gray-900">
              <img
                src={previewBanner.imageUrl}
                alt={previewBanner.title || 'Banner preview'}
                className="w-full h-auto max-h-[440px] object-contain mx-auto block"
              />
              {(previewBanner.title || previewBanner.subtitle || previewBanner.buttonText) && (
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/15 flex items-center justify-center px-6 text-center text-white">
                  <div className="max-w-xl">
                    {previewBanner.title && (
                      <h3 className="text-xl sm:text-3xl font-black">{previewBanner.title}</h3>
                    )}
                    {previewBanner.subtitle && (
                      <p className="mt-1.5 text-xs sm:text-sm text-white/90">{previewBanner.subtitle}</p>
                    )}
                    {previewBanner.buttonText && (
                      <span className="mt-3 inline-block px-5 py-2 rounded-xl bg-white text-primary-700 font-bold text-xs">
                        {previewBanner.buttonText}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setPreviewBanner(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
