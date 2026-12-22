// frontend/src/features/admin/pages/AdminWebsiteContentPage.jsx
import { useState, useEffect } from 'react';
import {
  Globe,
  Save,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  AlertCircle,
} from 'lucide-react';
import {
  getStoreSettings,
  updateStoreSettings,
  uploadBannerImage,
} from '../services/adminService.js';
import ImageUploadField from '../../../components/common/ImageUploadField.jsx';
import Button from '../../../components/common/Button.jsx';
import Input from '../../../components/common/Input.jsx';
import FooterManagementSection from '../components/FooterManagementSection.jsx';

export default function AdminWebsiteContentPage() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    getStoreSettings()
      .then((res) => {
        const data = res.data || {};
        setForm({
          ...data,
          heroBanners: Array.isArray(data.heroBanners) ? data.heroBanners : [],
        });
      })
      .catch(() => {});
  }, []);

  if (!form) return <p className="text-sm text-gray-500 py-10">Loading storefront content...</p>;

  const banners = form.heroBanners || [];

  const handleAddBanner = () => {
    if (banners.length >= 4) return;
    const next = [
      ...banners,
      {
        id: `banner-${Date.now()}`,
        imageUrl: '',
        title: '',
        subtitle: '',
        buttonText: 'Shop Now',
        buttonLink: '/shop',
        sortOrder: banners.length + 1,
        isActive: true,
      },
    ];
    setForm((p) => ({ ...p, heroBanners: next }));
  };

  const handleUpdateBanner = (idx, patch) => {
    setForm((p) => {
      const next = [...(p.heroBanners || [])];
      next[idx] = { ...next[idx], ...patch };
      return { ...p, heroBanners: next };
    });
  };

  const handleMoveBanner = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= banners.length) return;
    setForm((p) => {
      const next = [...(p.heroBanners || [])];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return {
        ...p,
        heroBanners: next.map((b, i) => ({ ...b, sortOrder: i + 1 })),
      };
    });
  };

  const handleDeleteBanner = (idx) => {
    setForm((p) => ({
      ...p,
      heroBanners: (p.heroBanners || [])
        .filter((_, i) => i !== idx)
        .map((b, i) => ({ ...b, sortOrder: i + 1 })),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');

    const incomplete = banners.find((b) => !b.imageUrl);
    if (incomplete) {
      setErrorMsg('Please upload an image for every banner slide or remove empty banner slots before publishing.');
      setSaving(false);
      return;
    }

    try {
      const res = await updateStoreSettings(form);
      if (res.data) {
        setForm({
          ...res.data,
          heroBanners: Array.isArray(res.data.heroBanners) ? res.data.heroBanners : [],
        });
      }
      setSavedMsg('Website content, hero banners, and delivery settings saved to PostgreSQL.');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save website content.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <Globe size={22} className="text-primary-600" /> Website Content &amp; Banner Carousel
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Upload up to 4 homepage hero banners, manage fallback copy, announcement bar, contact info, and shipping charges.
        </p>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={15} /> {savedMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={15} /> {errorMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* ── Homepage Banner Carousel Manager ── */}
        <div className="card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <ImageIcon size={18} className="text-primary-600" />
                Retail Homepage Banner Carousel ({banners.length} / 4)
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Active banners rotate automatically every 5 seconds on the retail homepage. If none are active, the default ClothMart hero banner is displayed.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddBanner}
              disabled={banners.length >= 4}
              className="gap-1.5"
            >
              <Plus size={14} /> Add Banner ({banners.length}/4)
            </Button>
          </div>

          {banners.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/70 p-8 text-center">
              <p className="text-xs font-semibold text-gray-600">
                No custom banner images uploaded yet. Click &ldquo;Add Banner&rdquo; to upload up to 4 hero banners.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {banners.map((banner, idx) => (
                <div
                  key={banner.id || idx}
                  className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-gray-900">
                        Banner #{idx + 1}
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 cursor-pointer ml-2">
                        <input
                          type="checkbox"
                          checked={banner.isActive !== false}
                          onChange={(e) => handleUpdateBanner(idx, { isActive: e.target.checked })}
                          className="rounded text-primary-600"
                        />
                        Active
                      </label>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMoveBanner(idx, -1)}
                        disabled={idx === 0}
                        title="Move up"
                        className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveBanner(idx, 1)}
                        disabled={idx === banners.length - 1}
                        title="Move down"
                        className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBanner(idx)}
                        title="Delete banner"
                        className="p-1.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <div className="lg:col-span-5">
                      <ImageUploadField
                        label="Banner Image (JPG, PNG, WebP)"
                        value={banner.imageUrl}
                        aspectRatio={16 / 5}
                        onChange={(url) => handleUpdateBanner(idx, { imageUrl: url })}
                        onUploadFile={async (file, onProgress) => {
                          const res = await uploadBannerImage(file, onProgress);
                          return res.data.url;
                        }}
                      />
                    </div>
                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Banner Title (Optional)"
                        value={banner.title || ''}
                        onChange={(e) => handleUpdateBanner(idx, { title: e.target.value })}
                        placeholder="e.g. Winter Collection 2026"
                      />
                      <Input
                        label="Button Text (Optional)"
                        value={banner.buttonText || ''}
                        onChange={(e) => handleUpdateBanner(idx, { buttonText: e.target.value })}
                        placeholder="e.g. Shop Now"
                      />
                      <div className="sm:col-span-2">
                        <Input
                          label="Banner Subtitle (Optional)"
                          value={banner.subtitle || ''}
                          onChange={(e) => handleUpdateBanner(idx, { subtitle: e.target.value })}
                          placeholder="e.g. Discover cozy knits and festive dresses across Bangladesh."
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Input
                          label="Destination Link (Optional)"
                          value={banner.buttonLink || ''}
                          onChange={(e) => handleUpdateBanner(idx, { buttonLink: e.target.value })}
                          placeholder="e.g. /category/winter or /shop"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Fallback Hero Copy, Announcement & Store Settings ── */}
        <div className="card p-6 space-y-4">
          <h2 className="text-base font-bold text-gray-900 border-b border-gray-100 pb-2">
            Announcement Bar, Fallback Hero &amp; Shipping Settings
          </h2>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="annEnabled"
              checked={form.announcementEnabled !== false}
              onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })}
            />
            <label htmlFor="annEnabled" className="text-xs font-bold text-gray-700">
              Show Promotional Announcement Bar
            </label>
          </div>

          <Input
            label="Promotional Announcement Text"
            value={form.announcementText || ''}
            onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
          />
          <Input
            label="Fallback Hero Badge Text"
            value={form.heroBadge || ''}
            onChange={(e) => setForm({ ...form, heroBadge: e.target.value })}
          />
          <Input
            label="Fallback Hero Main Title"
            value={form.heroTitle || ''}
            onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
          />
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Fallback Hero Subtitle
            </label>
            <textarea
              rows={2}
              className="input text-xs"
              value={form.heroSubtitle || ''}
              onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t">
            <Input
              label="Support Phone"
              value={form.supportPhone || ''}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
            />
            <Input
              label="Support Email"
              value={form.supportEmail || ''}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            />
            <Input
              label="Office Address"
              value={form.officeAddress || ''}
              onChange={(e) => setForm({ ...form, officeAddress: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Input
              label="Inside Dhaka (৳)"
              type="number"
              value={form.deliveryChargeInsideDhaka ?? 60}
              onChange={(e) =>
                setForm({ ...form, deliveryChargeInsideDhaka: Number(e.target.value) })
              }
            />
            <Input
              label="Outside Dhaka (৳)"
              type="number"
              value={form.deliveryChargeOutsideDhaka ?? 120}
              onChange={(e) =>
                setForm({ ...form, deliveryChargeOutsideDhaka: Number(e.target.value) })
              }
            />
            <Input
              label="Free Shipping Over (৳)"
              type="number"
              value={form.freeShippingThreshold ?? 1500}
              onChange={(e) =>
                setForm({ ...form, freeShippingThreshold: Number(e.target.value) })
              }
            />
            <Input
              label="Wholesale Fee (৳)"
              type="number"
              value={form.wholesaleDeliveryFee ?? 150}
              onChange={(e) =>
                setForm({ ...form, wholesaleDeliveryFee: Number(e.target.value) })
              }
            />
          </div>

          <Button type="submit" variant="primary" disabled={saving}>
            <Save size={15} /> {saving ? 'Saving...' : 'Publish Website Content'}
          </Button>
        </div>
      </form>

      {/* ── Footer Management (Policies & Support) & Rich-Text Policy Pages ── */}
      <FooterManagementSection />
    </div>
  );
}
