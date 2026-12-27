// frontend/src/features/products/components/ProductReviewsSection.jsx
// Complete Customer Reviews & Ratings section for Retail and Wholesale Product Details pages.

import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Star,
  CheckCircle2,
  ThumbsUp,
  ImagePlus,
  Edit3,
  Trash2,
  Loader2,
  AlertCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import * as storefrontService from '../../../services/storefrontService.js';
import Button from '../../../components/common/Button.jsx';

function StarRow({ rating, size = 16, interactive = false, onSelect }) {
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= Math.round(rating);
        return (
          <button
            key={star}
            type={interactive ? 'button' : 'button'}
            disabled={!interactive}
            onClick={() => interactive && onSelect?.(star)}
            className={`${interactive ? 'cursor-pointer hover:scale-110 transition' : 'cursor-default'} focus:outline-none`}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
          >
            <Star
              size={size}
              className={filled ? 'text-amber-400 fill-amber-400' : 'text-gray-300'}
            />
          </button>
        );
      })}
    </div>
  );
}

const REVIEW_COLOR_MAP = {
  red: '#DC2626',
  crimson: '#B91C1C',
  maroon: '#7F1D1D',
  white: '#FFFFFF',
  ivory: '#FFFFF0',
  cream: '#FEF3C7',
  'cream gold': '#FDE68A',
  black: '#111827',
  charcoal: '#374151',
  gray: '#6B7280',
  grey: '#6B7280',
  blue: '#2563EB',
  navy: '#1E3A8A',
  'sky blue': '#38BDF8',
  'baby blue': '#93C5FD',
  pink: '#EC4899',
  'pastel pink': '#F9A8D4',
  'soft pink': '#FBCFE8',
  'blush pink': '#FDA4AF',
  rose: '#F43F5E',
  green: '#16A34A',
  olive: '#65A30D',
  mint: '#6EE7B7',
  yellow: '#EAB308',
  mustard: '#CA8A04',
  orange: '#EA580C',
  purple: '#9333EA',
  lavender: '#C4B5FD',
  brown: '#78350F',
  beige: '#E7E5E4',
};

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', '5XL'];

function normalizeColorLabel(raw = '') {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  return trimmed.toLowerCase().replace(/\b([a-z])/g, (ch) => ch.toUpperCase());
}

function getReviewColorSwatchHex(colorName = '') {
  const key = String(colorName).trim().toLowerCase();
  if (REVIEW_COLOR_MAP[key]) return REVIEW_COLOR_MAP[key];
  for (const [name, hex] of Object.entries(REVIEW_COLOR_MAP)) {
    if (key.includes(name)) return hex;
  }
  return null;
}

function extractNormalizedVariants(variants = []) {
  const sizeMap = new Map();
  const colorMap = new Map();
  for (const v of Array.isArray(variants) ? variants : []) {
    const rawSize = String(v?.size || '').trim();
    if (rawSize) {
      const sKey = rawSize.toLowerCase();
      if (!sizeMap.has(sKey)) sizeMap.set(sKey, rawSize);
    }
    const rawColor = String(v?.color || '').trim();
    if (rawColor) {
      const cKey = rawColor.toLowerCase();
      if (!colorMap.has(cKey)) colorMap.set(cKey, normalizeColorLabel(rawColor));
    }
  }
  const sizes = [...sizeMap.values()].sort((a, b) => {
    const aUpper = a.toUpperCase();
    const bUpper = b.toUpperCase();
    const ai = SIZE_ORDER.indexOf(aUpper);
    const bi = SIZE_ORDER.indexOf(bUpper);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });
  const colors = [...colorMap.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
  return { sizes, colors };
}

export default function ProductReviewsSection({
  productId,
  productName,
  variants = [],
  embedded = false,
}) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { sizes: availableSizes, colors: availableColors } = extractNormalizedVariants(variants);

  const [summary, setSummary] = useState({ averageRating: 0, totalReviews: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } });
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  // Filters & sorting
  const [sort, setSort] = useState('recent');
  const [ratingFilter, setRatingFilter] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [page, setPage] = useState(1);

  // Review form state
  const [showForm, setShowForm] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const loadReviews = useCallback(async () => {
    if (!productId) return;
    try {
      setLoading(true);
      const res = await storefrontService.getProductReviews(productId, {
        sort,
        rating: ratingFilter || undefined,
        verifiedOnly: verifiedOnly ? 'true' : undefined,
        page,
        limit: 6,
      });
      setSummary(res.data?.summary || { averageRating: 0, totalReviews: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } });
      setReviews(res.data?.reviews || []);
      setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch {
      // keep existing state on error
    } finally {
      setLoading(false);
    }
  }, [productId, sort, ratingFilter, verifiedOnly, page]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleImageSelect = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - images.length);
    if (!files.length) return;
    try {
      setUploading(true);
      setFormError('');
      const res = await storefrontService.uploadReviewImages(files);
      const urls = (res.data?.images || []).map((i) => i.url);
      setImages((prev) => [...prev, ...urls].slice(0, 3));
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to upload review photos.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const resetForm = () => {
    setEditingReviewId(null);
    setRating(5);
    setTitle('');
    setComment('');
    setImages([]);
    setFormError('');
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');
    setFormSuccess('');

    if (comment.trim().length < 5) {
      setFormError('Please write at least 5 characters for your review.');
      return;
    }

    try {
      setSubmitting(true);
      if (editingReviewId) {
        await storefrontService.updateReview(editingReviewId, {
          rating,
          title: title.trim() || undefined,
          comment: comment.trim(),
          images,
        });
        setFormSuccess('Your review has been updated.');
      } else {
        await storefrontService.createReview({
          productId,
          rating,
          title: title.trim() || undefined,
          comment: comment.trim(),
          images,
        });
        setFormSuccess('Thank you! Your review has been published.');
      }
      resetForm();
      setPage(1);
      await loadReviews();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Could not submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (rev) => {
    setEditingReviewId(rev.id);
    setRating(rev.rating);
    setTitle(rev.title || '');
    setComment(rev.comment);
    setImages(rev.images || []);
    setFormError('');
    setFormSuccess('');
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await storefrontService.deleteReview(id);
      await loadReviews();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete review.');
    }
  };

  const handleHelpful = async (id) => {
    try {
      const res = await storefrontService.markReviewHelpful(id);
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, helpfulCount: res.data?.helpfulCount ?? r.helpfulCount + 1 } : r))
      );
    } catch {
      // ignore
    }
  };

  const userHasReviewed = isAuthenticated && reviews.some((r) => r.userId === user?.id);

  return (
    <section id="customer-reviews" className={embedded ? '' : 'mt-14 pt-10 border-t border-gray-200'}>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-black text-gray-900">Customer Reviews & Ratings</h2>
          <p className="text-sm text-gray-500 mt-1">
            Verified buyer feedback for {productName}
          </p>
        </div>

        {isAuthenticated ? (
          !userHasReviewed && !showForm && (
            <Button variant="primary" onClick={() => { setShowForm(true); setFormSuccess(''); }}>
              Write a Review
            </Button>
          )
        ) : (
          <Link to="/login">
            <Button variant="outline">Sign In to Write a Review</Button>
          </Link>
        )}
      </div>

      {formSuccess && (
        <div className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={16} /> {formSuccess}
        </div>
      )}

      {/* Available Size & Color Display (matches Wholesale Size & Color styling on both pages) */}
      {(availableSizes.length > 0 || availableColors.length > 0) && (
        <div className="mb-6 bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4">
          {availableSizes.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold uppercase tracking-wider text-gray-500">Size</span>
                <span className="text-[11px] text-gray-400">
                  {availableSizes.length} {availableSizes.length === 1 ? 'option' : 'options'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((sz) => (
                  <span
                    key={sz}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold border border-gray-200 bg-white text-gray-800"
                  >
                    {sz}
                  </span>
                ))}
              </div>
            </div>
          )}

          {availableColors.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold uppercase tracking-wider text-gray-500">Color</span>
                <span className="text-[11px] text-gray-400">
                  {availableColors.length} {availableColors.length === 1 ? 'option' : 'options'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {availableColors.map((clr) => {
                  const hex = getReviewColorSwatchHex(clr);
                  return (
                    <span
                      key={clr}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border border-gray-200 bg-white text-gray-700"
                    >
                      {hex && (
                        <span
                          className="w-3 h-3 rounded-full border border-gray-300 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                      )}
                      <span>{clr}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Summary & Distribution */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 flex flex-col justify-center items-center text-center">
          <div className="text-4xl font-black text-gray-900">{summary.averageRating.toFixed(1)}</div>
          <div className="my-2">
            <StarRow rating={summary.averageRating} size={20} />
          </div>
          <p className="text-xs text-gray-500 font-medium">
            Based on {summary.totalReviews} {summary.totalReviews === 1 ? 'review' : 'reviews'}
          </p>
        </div>

        <div className="md:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 space-y-2.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.distribution?.[star] || 0;
            const pct = summary.totalReviews > 0 ? Math.round((count / summary.totalReviews) * 100) : 0;
            return (
              <button
                key={star}
                type="button"
                onClick={() => {
                  setRatingFilter((prev) => (prev === String(star) ? '' : String(star)));
                  setPage(1);
                }}
                className={`w-full flex items-center gap-3 text-xs group ${
                  ratingFilter === String(star) ? 'font-bold text-primary-700' : 'text-gray-600'
                }`}
              >
                <span className="w-12 text-left">{star} star</span>
                <div className="flex-1 h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-12 text-right font-semibold">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Write / Edit Review Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-primary-200 rounded-2xl p-6 mb-8 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-gray-900">
                {editingReviewId ? 'Edit Your Review' : 'Share Your Experience'}
              </h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Your email address will not be published. Required fields are marked *.
              </p>
            </div>
            <button type="button" onClick={resetForm} className="text-gray-400 hover:text-gray-600">
              <X size={18} />
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle size={15} /> {formError}
            </div>
          )}

          <div>
            <label className="label">Your Rating *</label>
            <div className="flex items-center gap-3">
              <StarRow rating={rating} size={24} interactive onSelect={setRating} />
              <span className="text-xs font-bold text-gray-600">{rating} / 5</span>
            </div>
          </div>

          <div>
            <label htmlFor="review-title" className="label">Review Title (Optional)</label>
            <input
              id="review-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Great fabric quality and fit"
              className="input"
              maxLength={120}
            />
          </div>

          <div>
            <label htmlFor="review-comment" className="label">Your Review *</label>
            <textarea
              id="review-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell other shoppers about the fabric, sizing, stitching, or delivery experience..."
              className="input"
              required
            />
          </div>

          <div>
            <label className="label">Photos (Optional, max 3 images)</label>
            <div className="flex flex-wrap items-center gap-3">
              {images.map((url, idx) => (
                <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-gray-200">
                  <img src={url} alt="Review" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {images.length < 3 && (
                <label className="w-16 h-16 rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-400 hover:border-primary-500 hover:text-primary-600 cursor-pointer">
                  {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                  <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handleImageSelect} className="hidden" />
                </label>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={submitting || uploading}>
              {submitting ? 'Submitting...' : editingReviewId ? 'Save Changes' : 'Submit Review'}
            </Button>
          </div>
        </form>
      )}

      {/* Sort & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 bg-white border border-gray-200 px-3 py-2 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => { setVerifiedOnly(e.target.checked); setPage(1); }}
              className="rounded text-primary-600"
            />
            Verified Purchases Only
          </label>
          {ratingFilter && (
            <button
              type="button"
              onClick={() => { setRatingFilter(''); setPage(1); }}
              className="text-xs font-semibold text-primary-700 bg-primary-50 px-3 py-2 rounded-xl"
            >
              {ratingFilter} Star Filter ×
            </button>
          )}
        </div>

        <select
          value={sort}
          onChange={(e) => { setSort(e.target.value); setPage(1); }}
          className="input w-auto text-xs py-2"
          aria-label="Sort reviews"
        >
          <option value="recent">Most Recent</option>
          <option value="highest">Highest Rated</option>
          <option value="lowest">Lowest Rated</option>
          <option value="verified">Verified Purchases First</option>
          <option value="helpful">Most Helpful</option>
        </select>
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="py-10 text-center text-sm text-gray-500">Loading reviews...</div>
      ) : reviews.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <Star size={32} className="mx-auto text-gray-300 mb-2" />
          <p className="text-sm font-bold text-gray-800">No reviews yet</p>
          <p className="text-xs text-gray-500 mt-1">Be the first to review this product.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => {
            const isOwner = isAuthenticated && user?.id === rev.userId;
            return (
              <div key={rev.id} className="bg-white border border-gray-200 rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-gray-900">{rev.authorName}</span>
                      {rev.isVerifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <CheckCircle2 size={11} /> Verified Purchase
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <StarRow rating={rev.rating} size={14} />
                      <span className="text-[11px] text-gray-400">
                        {new Date(rev.createdAt).toLocaleDateString('en-BD', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  </div>

                  {(isOwner || isAdmin) && (
                    <div className="flex items-center gap-2">
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => handleEdit(rev)}
                          className="text-xs text-gray-500 hover:text-primary-600 inline-flex items-center gap-1"
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(rev.id)}
                        className="text-xs text-gray-500 hover:text-red-600 inline-flex items-center gap-1"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  )}
                </div>

                {rev.title && <h4 className="text-sm font-bold text-gray-900 mb-1">{rev.title}</h4>}
                <p className="text-sm text-gray-700 whitespace-pre-line">{rev.comment}</p>

                {rev.images?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {rev.images.map((imgUrl, idx) => (
                      <a key={idx} href={imgUrl} target="_blank" rel="noreferrer" className="w-16 h-16 rounded-lg overflow-hidden border border-gray-200 block">
                        <img src={imgUrl} alt="Customer review" className="w-full h-full object-cover" loading="lazy" />
                      </a>
                    ))}
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleHelpful(rev.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-primary-600"
                  >
                    <ThumbsUp size={13} /> Helpful ({rev.helpfulCount || 0})
                  </button>
                </div>
              </div>
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs font-semibold text-gray-600">
                Page {page} of {pagination.totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
