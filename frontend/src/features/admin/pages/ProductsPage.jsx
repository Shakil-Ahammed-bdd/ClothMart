// frontend/src/features/admin/pages/ProductsPage.jsx
// Complete Product Management: listing, search, category filter, Add/Edit modal, image management, variants builder.

import { useState, useEffect, useRef } from 'react';
import {
  Package,
  Plus,
  Search,
  Edit2,
  Trash2,
  AlertTriangle,
  X,
  Upload,
  Star,
  Sparkles,
  Image as ImageIcon,
  RefreshCw,
} from 'lucide-react';
import {
  getAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getAdminCategories,
  uploadProductImages,
} from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Input from '../../../components/common/Input.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';
import UniversalImageEditor from '../../../components/common/UniversalImageEditor.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../utils/productImage.js';

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const STANDARD_COLORS = [
  { name: 'Black', hex: '#111827' },
  { name: 'White', hex: '#F9FAFB' },
  { name: 'Navy', hex: '#1E3A8A' },
  { name: 'Gray', hex: '#6B7280' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Beige', hex: '#D6C7B2' },
  { name: 'Maroon', hex: '#7F1D1D' },
];
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const getVisibilityLabel = (item) => {
  const retail = item?.showOnRetail !== false;
  const wholesale = item?.showOnWholesale !== false;
  if (retail && wholesale) return 'Both';
  if (retail) return 'Retail';
  if (wholesale) return 'Wholesale';
  return 'Hidden';
};

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [modalError, setModalError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Image upload & builder states
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [editorQueue, setEditorQueue] = useState({ files: [], index: 0, replaceIndex: null });
  const previewUrlsRef = useRef(new Set());
  const [selectedSizes, setSelectedSizes] = useState(['M', 'L']);
  const [selectedColors, setSelectedColors] = useState(['Black']);
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [customColorInput, setCustomColorInput] = useState('');
  const [defaultVariantStock, setDefaultVariantStock] = useState('30');

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    basePrice: '',
    retailDiscountPct: '0',
    wholesaleDiscountPct: '25',
    moq: '20',
    isActive: true,
    showOnRetail: true,
    showOnWholesale: true,
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    isPreOrder: false,
    preOrderEnabled: true,
    preOrderExpectedArrival: '',
    preOrderEstimatedDelivery: '',
    preOrderQuantityLimit: '',
    preOrderDescription: '',
    preOrderStartDate: '',
    preOrderEndDate: '',
    description: '',
    productType: '',
    totalPieces: '',
    material: '',
    gender: '',
    season: '',
    suitableFor: '',
    sizeLabel: '',
    approxBabyWeight: '',
    featuresText: '',
    careText: '',
    importantNotes: '',
    fbtProductIdsText: '',
    relatedProductIdsText: '',
    measurementsJson: '',
    sizeGuideJson: '',
    internalNotes: '',
    images: [],
    variants: [
      { size: 'M', color: 'Black', stock: 30, sku: '' },
      { size: 'L', color: 'Black', stock: 30, sku: '' },
    ],
  });
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    const activePreviewUrls = new Set(formData.images.map((image) => image.previewUrl).filter(Boolean));
    for (const url of previewUrlsRef.current) {
      if (!activePreviewUrls.has(url)) {
        URL.revokeObjectURL(url);
        previewUrlsRef.current.delete(url);
      }
    }
  }, [formData.images]);

  useEffect(() => () => {
    for (const url of previewUrlsRef.current) URL.revokeObjectURL(url);
    previewUrlsRef.current.clear();
  }, []);

  useEffect(() => {
    if (!isFormModalOpen) {
      setFormData((prev) => {
        const images = prev.images.filter((image) => !image.previewUrl);
        return images.length === prev.images.length ? prev : { ...prev, images };
      });
    }
  }, [isFormModalOpen]);

  const computedBase = parseFloat(formData.basePrice) || 0;
  const computedRetailDisc = Math.min(100, Math.max(0, parseFloat(formData.retailDiscountPct) || 0));
  const computedWholesaleDisc = Math.min(100, Math.max(0, parseFloat(formData.wholesaleDiscountPct) || 0));
  const computedRetailPrice = Math.round(computedBase * (1 - computedRetailDisc / 100) * 100) / 100;
  const computedWholesalePrice = Math.round(computedBase * (1 - computedWholesaleDisc / 100) * 100) / 100;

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
        getAdminCategories({ limit: 100 }),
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
    setModalError('');
    setUploadError('');
    setUploadProgress(0);
    setSelectedSizes(['M', 'L']);
    setSelectedColors(['Black']);
    setFormData({
      name: '',
      categoryId: categories[0]?.id || '',
      basePrice: '',
      retailDiscountPct: '0',
      wholesaleDiscountPct: '25',
      moq: '20',
      isActive: true,
      showOnRetail: true,
      showOnWholesale: true,
      isFeatured: false,
      isNewArrival: true,
      isBestSeller: false,
      isPreOrder: false,
      preOrderEnabled: true,
      preOrderExpectedArrival: '',
      preOrderEstimatedDelivery: '',
      preOrderQuantityLimit: '',
      preOrderDescription: '',
      preOrderStartDate: '',
      preOrderEndDate: '',
      description: '',
      productType: '',
      totalPieces: '',
      material: '',
      gender: '',
      season: '',
      suitableFor: '',
      sizeLabel: '',
      approxBabyWeight: '',
      featuresText: '',
      careText: '',
      importantNotes: '',
      fbtProductIdsText: '',
      relatedProductIdsText: '',
      measurementsJson: '',
      sizeGuideJson: '',
      internalNotes: '',
      images: [],
      variants: [
        { size: 'M', color: 'Black', stock: 30, sku: '' },
        { size: 'L', color: 'Black', stock: 30, sku: '' },
      ],
    });
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (prod) => {
    setIsEditMode(true);
    setSelectedProduct(prod);
    setModalError('');
    setUploadError('');
    setUploadProgress(0);

    const existingVars = (prod.variants || []).map((v) => ({
      id: v.id,
      size: v.size,
      color: v.color,
      stock: v.stock ?? 0,
      sku: v.sku || '',
    }));
    const existingSizes = [...new Set(existingVars.map((v) => v.size).filter(Boolean))];
    const existingColors = [...new Set(existingVars.map((v) => v.color).filter(Boolean))];
    setSelectedSizes(existingSizes.length > 0 ? existingSizes : ['M']);
    setSelectedColors(existingColors.length > 0 ? existingColors : ['Black']);

    const baseVal = Number(prod.basePrice ?? prod.retailPrice ?? 0);
    const rDiscVal = Number(prod.retailDiscountPct ?? 0);
    const wDiscVal =
      prod.wholesaleDiscountPct !== undefined && Number(prod.wholesaleDiscountPct) > 0
        ? Number(prod.wholesaleDiscountPct)
        : baseVal > 0 && Number(prod.wholesalePrice) < baseVal
        ? Math.round(((baseVal - Number(prod.wholesalePrice)) / baseVal) * 10000) / 100
        : 0;

    setFormData({
      name: prod.name || '',
      categoryId: prod.categoryId || categories[0]?.id || '',
      basePrice: String(baseVal || ''),
      retailDiscountPct: String(rDiscVal),
      wholesaleDiscountPct: String(wDiscVal),
      moq: String(prod.moq || 1),
      isActive: prod.isActive !== undefined ? Boolean(prod.isActive) : true,
      showOnRetail: prod.showOnRetail !== false,
      showOnWholesale: prod.showOnWholesale !== false,
      isFeatured: Boolean(prod.isFeatured),
      isNewArrival: Boolean(prod.isNewArrival),
      isBestSeller: Boolean(prod.isBestSeller),
      isPreOrder: Boolean(prod.isPreOrder),
      preOrderEnabled: prod.preOrderEnabled !== false,
      preOrderExpectedArrival: prod.preOrderExpectedArrival ? String(prod.preOrderExpectedArrival).slice(0, 10) : '',
      preOrderEstimatedDelivery: prod.preOrderEstimatedDelivery || '',
      preOrderQuantityLimit: prod.preOrderQuantityLimit ?? '',
      preOrderDescription: prod.preOrderDescription || '',
      preOrderStartDate: prod.preOrderStartDate ? String(prod.preOrderStartDate).slice(0, 10) : '',
      preOrderEndDate: prod.preOrderEndDate ? String(prod.preOrderEndDate).slice(0, 10) : '',
      description: prod.description || '',
      productType: prod.details?.productDetails?.productType || '',
      totalPieces: prod.details?.productDetails?.totalPieces || '',
      material: prod.details?.productDetails?.material || '',
      gender: prod.details?.productDetails?.gender || '',
      season: prod.details?.productDetails?.season || '',
      suitableFor: prod.details?.productDetails?.suitableFor || '',
      sizeLabel: prod.details?.productDetails?.sizeLabel || '',
      approxBabyWeight: prod.details?.productDetails?.approxBabyWeight || '',
      featuresText: Array.isArray(prod.details?.features) ? prod.details.features.join('\n') : '',
      careText: Array.isArray(prod.details?.careInstructions) ? prod.details.careInstructions.join('\n') : '',
      importantNotes: prod.details?.importantNotes || '',
      fbtProductIdsText: Array.isArray(prod.details?.fbtProductIds) ? prod.details.fbtProductIds.join(', ') : '',
      relatedProductIdsText: Array.isArray(prod.details?.relatedProductIds) ? prod.details.relatedProductIds.join(', ') : '',
      measurementsJson: Array.isArray(prod.details?.measurements) ? JSON.stringify(prod.details.measurements, null, 2) : '',
      sizeGuideJson: Array.isArray(prod.details?.sizeGuide) ? JSON.stringify(prod.details.sizeGuide, null, 2) : '',
      internalNotes: prod.internalNotes || '',
      images: (prod.images || []).map((img, idx) => ({
        id: img.id,
        url: img.url,
        isPrimary: img.isPrimary !== undefined ? Boolean(img.isPrimary) : idx === 0,
      })),
      variants: existingVars,
    });
    setFormErrors({});
    setIsFormModalOpen(true);
  };

  const uploadSingleEditedProductImage = async (editedFile, replaceIndex = null) => {
    setUploadingImages(true);
    setUploadProgress(15);
    setUploadError('');
    try {
      const res = await uploadProductImages([editedFile], (evt) => {
        if (evt.total) {
          setUploadProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
        }
      });
      const uploaded = res.data?.images?.[0];
      if (!uploaded?.url) throw new Error('Upload response did not contain an image URL.');
      setFormData((prev) => {
        if (replaceIndex !== null && replaceIndex >= 0) {
          return {
            ...prev,
            images: prev.images.map((img, i) => (i === replaceIndex ? { ...img, url: uploaded.url } : img)),
          };
        }
        const hasPrimary = prev.images.some((img) => img.isPrimary);
        return {
          ...prev,
          images: [...prev.images, { url: uploaded.url, isPrimary: !hasPrimary }],
        };
      });
      setUploadProgress(100);
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Image upload failed.';
      setUploadError(message);
    } finally {
      setUploadingImages(false);
    }
  };

  const handleImageFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setUploadError('');
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.has((file.type || '').toLowerCase())) {
        setUploadError(`Unsupported format "${file.name}". Please upload JPG, JPEG, PNG, or WebP.`);
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setUploadError(`"${file.name}" exceeds the 5 MB limit.`);
        return;
      }
    }

    // Open Universal Image Editor for each selected image sequentially
    setEditorQueue({ files, index: 0, replaceIndex: null });
  };

  const handleReplaceSingleImage = async (index, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    if (!ALLOWED_IMAGE_TYPES.has((file.type || '').toLowerCase())) {
      setUploadError(`Unsupported format "${file.name}". Please upload JPG, JPEG, PNG, or WebP.`);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setUploadError(`"${file.name}" exceeds the 5 MB limit.`);
      return;
    }

    setEditorQueue({ files: [file], index: 0, replaceIndex: index });
  };

  const handleEditorCancel = () => {
    setEditorQueue({ files: [], index: 0, replaceIndex: null });
  };

  const handleEditorApply = async (editedFile) => {
    const { files, index, replaceIndex } = editorQueue;
    await uploadSingleEditedProductImage(editedFile, replaceIndex);
    if (index + 1 < files.length) {
      setEditorQueue({ files, index: index + 1, replaceIndex: null });
    } else {
      setEditorQueue({ files: [], index: 0, replaceIndex: null });
    }
  };

  const handleSetPrimaryImage = (index) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => ({ ...img, isPrimary: i === index })),
    }));
  };

  const handleRemoveImage = (index) => {
    setFormData((prev) => {
      const next = prev.images.filter((_, i) => i !== index);
      if (next.length > 0 && !next.some((i) => i.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return { ...prev, images: next };
    });
  };

  const toggleSizeOption = (sz) => {
    setSelectedSizes((prev) =>
      prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
    );
  };

  const handleAddCustomSize = () => {
    const clean = customSizeInput.trim().toUpperCase();
    if (!clean) return;
    if (!selectedSizes.includes(clean)) {
      setSelectedSizes((prev) => [...prev, clean]);
    }
    setCustomSizeInput('');
  };

  const toggleColorOption = (clr) => {
    setSelectedColors((prev) =>
      prev.includes(clr) ? prev.filter((c) => c !== clr) : [...prev, clr]
    );
  };

  const handleAddCustomColor = () => {
    const clean = customColorInput.trim();
    if (!clean) return;
    if (!selectedColors.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setSelectedColors((prev) => [...prev, clean]);
    }
    setCustomColorInput('');
  };

  const handleGenerateVariantMatrix = () => {
    if (selectedSizes.length === 0 || selectedColors.length === 0) {
      setModalError('Select at least one size and one color to generate variants.');
      return;
    }
    setModalError('');
    const stockDefault = Math.max(0, parseInt(defaultVariantStock, 10) || 0);
    setFormData((prev) => {
      const existingMap = new Map(
        prev.variants.map((v) => [`${v.size.toLowerCase()}::${v.color.toLowerCase()}`, v])
      );
      const generated = [];
      for (const color of selectedColors) {
        for (const size of selectedSizes) {
          const key = `${size.toLowerCase()}::${color.toLowerCase()}`;
          const existing = existingMap.get(key);
          generated.push(
            existing || {
              size,
              color,
              stock: stockDefault,
              sku: '',
            }
          );
        }
      }
      return { ...prev, variants: generated };
    });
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
    if (actionLoading) return;
    setModalError('');

    if (formData.images.some((image) => image.previewUrl)) {
      setModalError('An image is still waiting for upload. Retry the upload before saving this product.');
      return;
    }

    const errs = {};
    const baseNum = parseFloat(formData.basePrice);
    const rDiscNum = parseFloat(formData.retailDiscountPct || 0);
    const wDiscNum = parseFloat(formData.wholesaleDiscountPct || 0);

    if (!formData.name.trim()) errs.name = 'Product name is required';
    if (!formData.categoryId) errs.categoryId = 'Category is required';
    if (Number.isNaN(baseNum) || baseNum <= 0) errs.basePrice = 'Base price must be greater than 0';
    if (Number.isNaN(rDiscNum) || rDiscNum < 0 || rDiscNum > 100) {
      errs.retailDiscountPct = 'Retail discount must be 0–100%';
    }
    if (Number.isNaN(wDiscNum) || wDiscNum < 0 || wDiscNum > 100) {
      errs.wholesaleDiscountPct = 'Wholesale discount must be 0–100%';
    }
    if (!formData.variants || formData.variants.length === 0) {
      errs.variants = 'At least one size/color variant is required';
    }
    if (!formData.showOnRetail && !formData.showOnWholesale) {
      errs.visibility = 'Select at least one storefront (Retail or Wholesale).';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      setModalError('Please fix the highlighted fields before saving.');
      return;
    }

    setActionLoading(true);
    try {
      if (import.meta.env.DEV) console.debug('[product-save] Request started', { mode: isEditMode ? 'update' : 'create', imageCount: formData.images.length });
      const payload = {
        name: formData.name.trim(),
        categoryId: parseInt(formData.categoryId, 10),
        basePrice: baseNum,
        retailDiscountPct: rDiscNum,
        wholesaleDiscountPct: wDiscNum,
        retailPrice: computedRetailPrice,
        wholesalePrice: computedWholesalePrice,
        moq: parseInt(formData.moq, 10) || 1,
        isActive: Boolean(formData.isActive),
        showOnRetail: Boolean(formData.showOnRetail),
        showOnWholesale: Boolean(formData.showOnWholesale),
        isPreOrder: Boolean(formData.isPreOrder),
        preOrderEnabled: Boolean(formData.preOrderEnabled),
        preOrderExpectedArrival: formData.preOrderExpectedArrival || null,
        preOrderEstimatedDelivery: formData.preOrderEstimatedDelivery || null,
        preOrderQuantityLimit: formData.preOrderQuantityLimit === '' ? null : Number(formData.preOrderQuantityLimit),
        preOrderDescription: formData.preOrderDescription || null,
        preOrderStartDate: formData.preOrderStartDate || null,
        preOrderEndDate: formData.preOrderEndDate || null,
        isFeatured: Boolean(formData.isFeatured),
        isNewArrival: Boolean(formData.isNewArrival),
        isBestSeller: Boolean(formData.isBestSeller),
        description: formData.description,
        internalNotes: formData.internalNotes || null,
        details: (() => {
          const parseIds = (str) =>
            String(str || '')
              .split(',')
              .map((s) => parseInt(s.trim(), 10))
              .filter((n) => !Number.isNaN(n) && n > 0);
          let parsedMeas = undefined;
          if (formData.measurementsJson?.trim()) {
            try { parsedMeas = JSON.parse(formData.measurementsJson); } catch { /* ignore invalid json */ }
          }
          let parsedSg = undefined;
          if (formData.sizeGuideJson?.trim()) {
            try { parsedSg = JSON.parse(formData.sizeGuideJson); } catch { /* ignore invalid json */ }
          }
          return {
            overview: formData.description || '',
            productDetails: {
              productType: formData.productType || undefined,
              totalPieces: formData.totalPieces || undefined,
              material: formData.material || undefined,
              gender: formData.gender || undefined,
              season: formData.season || undefined,
              suitableFor: formData.suitableFor || undefined,
              sizeLabel: formData.sizeLabel || undefined,
              approxBabyWeight: formData.approxBabyWeight || undefined,
            },
            features: String(formData.featuresText || '').split('\n').map((s) => s.trim()).filter(Boolean),
            careInstructions: String(formData.careText || '').split('\n').map((s) => s.trim()).filter(Boolean),
            importantNotes: formData.importantNotes || undefined,
            fbtProductIds: parseIds(formData.fbtProductIdsText),
            relatedProductIds: parseIds(formData.relatedProductIdsText),
            ...(parsedMeas ? { measurements: parsedMeas } : {}),
            ...(parsedSg ? { sizeGuide: parsedSg } : {}),
          };
        })(),
        images: formData.images.map((img, idx) => ({
          url: img.url,
          isPrimary: img.isPrimary !== undefined ? Boolean(img.isPrimary) : idx === 0,
        })),
        variants: formData.variants.map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          size: (v.size || 'Free Size').trim(),
          color: (v.color || 'Standard').trim(),
          stock: Math.max(0, parseInt(v.stock, 10) || 0),
          sku: v.sku && String(v.sku).trim() ? String(v.sku).trim() : null,
        })),
      };

      if (isEditMode) {
        await updateProduct(selectedProduct.id, payload);
        setFeedback({ type: 'success', message: `Product "${formData.name}" updated successfully.` });
      } else {
        await createProduct(payload);
        setFeedback({ type: 'success', message: `Product "${formData.name}" published successfully.` });
      }
      if (import.meta.env.DEV) console.debug('[product-save] Request succeeded', { mode: isEditMode ? 'update' : 'create', imageCount: payload.images.length });

      setIsFormModalOpen(false);
      await fetchData(pagination.page);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to save product';
      if (import.meta.env.DEV) console.error('[product-save] Request failed', { status: err.response?.status || null, message: msg, stack: err.stack });
      setModalError(msg);
      setFeedback({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedProduct) return;
    setActionLoading(true);
    try {
      const deletedId = selectedProduct.id;
      const deletedName = selectedProduct.name;
      const res = await deleteProduct(deletedId);
      setIsDeleteModalOpen(false);
      setProducts((prev) => prev.filter((item) => item.id !== deletedId));
      setFeedback({
        type: 'success',
        message: res?.message || `Product "${deletedName}" deleted successfully.`,
      });
      setSelectedProduct(null);
      await fetchData(pagination.page);
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not delete product';
      setIsDeleteModalOpen(false);
      setFeedback({ type: 'error', message: msg });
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
                  <th className="py-3 px-4">Visibility</th>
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
                            src={primaryImg || PRODUCT_IMAGE_PLACEHOLDER}
                            alt={p.name}
                            className="w-10 h-10 object-cover rounded-xl border border-gray-100 shadow-sm shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-gray-900">{p.name}</span>
                              {p.isPreOrder && (
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                                    p.preOrderOpen
                                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                      : 'bg-gray-100 text-gray-500 border border-gray-300'
                                  }`}
                                >
                                  PRE-ORDER{!p.preOrderEnabled ? ' (Closed)' : ''}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-gray-400">
                              Slug: {p.slug}
                              {p.isPreOrder && p.preOrderSoldCount > 0 ? ` • ${p.preOrderSoldCount} pre-ordered` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-gray-600 font-medium">
                        {p.category?.name || 'Uncategorized'}
                      </td>

                      <td className="py-3 px-4 font-bold text-gray-900">
                        <div>{formatPrice(p.retailPrice)}</div>
                        {Number(p.retailDiscountPct) > 0 && (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
                            -{Math.round(Number(p.retailDiscountPct))}% from {formatPrice(p.basePrice)}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 font-black text-purple-700">
                        <div>{formatPrice(p.wholesalePrice)}</div>
                        {Number(p.wholesaleDiscountPct) > 0 && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            -{Math.round(Number(p.wholesaleDiscountPct))}%
                          </span>
                        )}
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
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            p.showOnRetail !== false && p.showOnWholesale !== false
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : p.showOnRetail !== false
                              ? 'bg-pink-50 text-pink-700 border border-pink-200'
                              : p.showOnWholesale !== false
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {getVisibilityLabel(p)}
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
        <form onSubmit={handleFormSubmit} className="space-y-5 text-xs sm:text-sm max-h-[75vh] overflow-y-auto pr-1">
          {modalError && (
            <Alert type="error" message={modalError} onClose={() => setModalError('')} />
          )}

          {/* 1. Basic Information & Category */}
          <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-3">
            <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
              1. Basic Information &amp; Category
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Input
                  label="Product Title *"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Premium Cotton Panjabi - Festive Edition"
                  error={formErrors.name}
                  required
                />
              </div>
              <div>
                <label className="label">Category *</label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  className="input py-2 text-xs"
                  required
                >
                  <option value="">Select a category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {formErrors.categoryId && <p className="error-text">{formErrors.categoryId}</p>}
              </div>
            </div>
            <div>
              <label className="label">Product Description</label>
              <textarea
                rows={2}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Fabric details, GSM, comfort, fit..."
                className="input py-2 text-xs resize-none"
              />
            </div>
          </div>

          {/* 2. Product Images (Direct Upload + Preview Gallery) */}
          <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
                  2. Product Images
                </h4>
                <p className="text-[11px] text-gray-500">
                  Upload JPG, JPEG, PNG, or WebP images (max 5 MB each). Click the star to set primary.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer shadow-sm transition">
                <Upload size={14} />
                <span>{uploadingImages ? `Uploading (${uploadProgress}%)` : 'Upload Image(s)'}</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleImageFilesSelected}
                  disabled={uploadingImages}
                  className="hidden"
                />
              </label>
            </div>

            {uploadingImages && (
              <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-purple-600 h-1.5 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            {uploadError && (
              <Alert type="error" message={uploadError} onClose={() => setUploadError('')} />
            )}

            {formData.images.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {formData.images.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className={`relative group rounded-xl overflow-hidden border-2 bg-white aspect-square ${
                      img.isPrimary ? 'border-purple-600' : 'border-gray-200'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={`Product ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-1 left-1 flex gap-1">
                      <button
                        type="button"
                        onClick={() => handleSetPrimaryImage(idx)}
                        title={img.isPrimary ? 'Primary Image' : 'Set as Primary'}
                        className={`p-1 rounded-md shadow text-[10px] font-bold ${
                          img.isPrimary
                            ? 'bg-purple-600 text-white'
                            : 'bg-white/90 text-gray-700 hover:bg-purple-50'
                        }`}
                      >
                        <Star size={11} className={img.isPrimary ? 'fill-white' : ''} />
                      </button>
                      <label
                        title="Replace image"
                        className="p-1 rounded-md shadow bg-white/90 text-gray-700 hover:bg-purple-50 cursor-pointer"
                      >
                        <RefreshCw size={11} />
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          onChange={(e) => handleReplaceSingleImage(idx, e)}
                          disabled={uploadingImages}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      title="Remove image"
                      className="absolute top-1 right-1 p-1 rounded-md bg-red-600 text-white opacity-90 hover:opacity-100 shadow"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-5 text-center border border-dashed border-gray-300 rounded-xl bg-white text-gray-400 text-xs">
                <ImageIcon size={20} className="mx-auto mb-1 text-gray-300" />
                No images uploaded yet. Click &quot;Upload Image(s)&quot; to add product photos.
              </div>
            )}
          </div>

          {/* 3. Base Price & Independent Retail / Wholesale Discounts */}
          <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-3">
            <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
              3. Pricing, Retail Discount &amp; Wholesale Discount
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <Input
                label="Base Price (৳) *"
                type="number"
                min="1"
                step="0.01"
                value={formData.basePrice}
                onChange={(e) => setFormData({ ...formData, basePrice: e.target.value })}
                placeholder="1000"
                error={formErrors.basePrice}
                required
              />
              <Input
                label="Retail Discount (%)"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={formData.retailDiscountPct}
                onChange={(e) => setFormData({ ...formData, retailDiscountPct: e.target.value })}
                placeholder="10"
                error={formErrors.retailDiscountPct}
              />
              <Input
                label="Wholesale Discount (%)"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={formData.wholesaleDiscountPct}
                onChange={(e) => setFormData({ ...formData, wholesaleDiscountPct: e.target.value })}
                placeholder="25"
                error={formErrors.wholesaleDiscountPct}
              />
              <Input
                label="Wholesale MOQ (Units)"
                type="number"
                min="1"
                value={formData.moq}
                onChange={(e) => setFormData({ ...formData, moq: e.target.value })}
                placeholder="20"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-white p-3 rounded-xl border border-gray-200 text-xs">
              <div>
                <span className="text-gray-400 block text-[10px] uppercase font-bold">Base Price</span>
                <span className="font-bold text-gray-900 text-sm">{formatPrice(computedBase)}</span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase font-bold">
                  Final Retail Price ({computedRetailDisc}% off)
                </span>
                <span className="font-black text-primary-700 text-sm">{formatPrice(computedRetailPrice)}</span>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px] uppercase font-bold">
                  Final Wholesale Price ({computedWholesaleDisc}% off)
                </span>
                <span className="font-black text-purple-700 text-sm">{formatPrice(computedWholesalePrice)}</span>
              </div>
            </div>
          </div>

          {/* 4. Sizes & Colors Multi-Select + Variant Generator */}
          <div className="p-4 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
                4. Sizes, Colors &amp; Variant Inventory
              </h4>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  value={defaultVariantStock}
                  onChange={(e) => setDefaultVariantStock(e.target.value)}
                  className="input py-1 text-xs w-20"
                  title="Default stock for new variants"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleGenerateVariantMatrix}
                  className="text-xs gap-1 font-bold text-purple-700 border-purple-200"
                >
                  <Sparkles size={12} /> Generate Variants ({selectedSizes.length * selectedColors.length})
                </Button>
              </div>
            </div>

            {/* Sizes Multi-Select */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-gray-700 block">Sizes</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[...new Set([...STANDARD_SIZES, ...selectedSizes])].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => toggleSizeOption(sz)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                      selectedSizes.includes(sz)
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    value={customSizeInput}
                    onChange={(e) => setCustomSizeInput(e.target.value)}
                    placeholder="Custom size"
                    className="input py-1 text-xs w-24"
                  />
                  <Button type="button" variant="secondary" size="sm" onClick={handleAddCustomSize} className="text-xs py-1">
                    +
                  </Button>
                </div>
              </div>
            </div>

            {/* Colors Multi-Select */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-gray-700 block">Colors</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  ...STANDARD_COLORS,
                  ...selectedColors
                    .filter((c) => !STANDARD_COLORS.some((sc) => sc.name.toLowerCase() === c.toLowerCase()))
                    .map((c) => ({ name: c, hex: '#9CA3AF' })),
                ].map((clr) => {
                  const active = selectedColors.some((c) => c.toLowerCase() === clr.name.toLowerCase());
                  return (
                    <button
                      key={clr.name}
                      type="button"
                      onClick={() => toggleColorOption(clr.name)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                        active
                          ? 'bg-gray-900 text-white border-gray-900'
                          : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-gray-300 shrink-0"
                        style={{ backgroundColor: clr.hex }}
                      />
                      {clr.name}
                    </button>
                  );
                })}
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    value={customColorInput}
                    onChange={(e) => setCustomColorInput(e.target.value)}
                    placeholder="Custom color"
                    className="input py-1 text-xs w-28"
                  />
                  <Button type="button" variant="secondary" size="sm" onClick={handleAddCustomColor} className="text-xs py-1">
                    +
                  </Button>
                </div>
              </div>
            </div>

            {/* Variant Rows */}
            <div className="border-t border-gray-200 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-gray-800 text-xs">
                  Variant Inventory Rows ({formData.variants.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="text-xs text-purple-700 hover:underline font-bold flex items-center gap-1"
                >
                  <Plus size={12} /> Add Manual Row
                </button>
              </div>
              {formErrors.variants && <p className="error-text mb-2">{formErrors.variants}</p>}

              <div className="space-y-2 max-h-44 overflow-y-auto">
                {formData.variants.map((v, i) => (
                  <div key={`${v.id || 'new'}-${i}`} className="flex items-center gap-2 bg-white p-2 rounded-xl border border-gray-200">
                    <input
                      type="text"
                      placeholder="Size"
                      value={v.size}
                      onChange={(e) => handleVariantChange(i, 'size', e.target.value)}
                      className="input py-1 text-xs w-20"
                    />
                    <input
                      type="text"
                      placeholder="Color"
                      value={v.color}
                      onChange={(e) => handleVariantChange(i, 'color', e.target.value)}
                      className="input py-1 text-xs w-28"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Stock"
                      value={v.stock}
                      onChange={(e) => handleVariantChange(i, 'stock', e.target.value)}
                      className="input py-1 text-xs w-20"
                    />
                    <input
                      type="text"
                      placeholder="SKU (Optional)"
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
          </div>

          {/* 5. Storefront Visibility (Independent Retail & Wholesale Checkboxes) */}
          <div className="p-4 rounded-2xl bg-pink-50/40 border border-pink-200/80 space-y-3">
            <div>
              <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">
                5. Storefront Visibility *
              </h4>
              <p className="text-[11px] text-gray-600 mt-0.5">
                Choose where this product should appear. You can select Retail, Wholesale, or both.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 cursor-pointer transition ${
                  formData.showOnRetail
                    ? 'bg-white border-pink-400 ring-2 ring-pink-200/70 text-gray-900'
                    : 'bg-white/70 border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(formData.showOnRetail)}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, showOnRetail: e.target.checked }));
                    if (formErrors.visibility) {
                      setFormErrors((prev) => ({ ...prev, visibility: undefined }));
                    }
                  }}
                  className="rounded text-pink-600 focus:ring-pink-500 h-4 w-4"
                />
                <div>
                  <span className="text-xs font-bold block">Retail</span>
                  <span className="text-[10px] text-gray-500">Visible on Retail storefront</span>
                </div>
              </label>

              <label
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 cursor-pointer transition ${
                  formData.showOnWholesale
                    ? 'bg-white border-amber-400 ring-2 ring-amber-200/70 text-gray-900'
                    : 'bg-white/70 border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(formData.showOnWholesale)}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, showOnWholesale: e.target.checked }));
                    if (formErrors.visibility) {
                      setFormErrors((prev) => ({ ...prev, visibility: undefined }));
                    }
                  }}
                  className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                />
                <div>
                  <span className="text-xs font-bold block">Wholesale</span>
                  <span className="text-[10px] text-gray-500">Visible on Wholesale storefront</span>
                </div>
              </label>
            </div>
            {formErrors.visibility && (
              <p className="text-xs font-semibold text-red-600">{formErrors.visibility}</p>
            )}
          </div>

          {/* 5b. Product Availability (Regular vs Pre-Order) */}
          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <div>
              <label className="block text-xs font-bold text-gray-800">
                Product Availability
              </label>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Choose Regular Product for standard stock or Pre-Order Product for advance customer orders.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                  !formData.isPreOrder
                    ? 'border-purple-400 bg-white text-purple-900 shadow-sm'
                    : 'border-gray-200 bg-white/70 text-gray-600'
                }`}
              >
                <input
                  type="radio"
                  name="productAvailability"
                  checked={!formData.isPreOrder}
                  onChange={() => setFormData((prev) => ({ ...prev, isPreOrder: false }))}
                  className="text-purple-600 focus:ring-purple-500"
                />
                <div>
                  <span className="text-xs font-bold block">Regular Product</span>
                  <span className="text-[10px] text-gray-500">Uses physical variant stock</span>
                </div>
              </label>
              <label
                className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                  formData.isPreOrder
                    ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-sm'
                    : 'border-gray-200 bg-white/70 text-gray-600'
                }`}
              >
                <input
                  type="radio"
                  name="productAvailability"
                  checked={Boolean(formData.isPreOrder)}
                  onChange={() => setFormData((prev) => ({ ...prev, isPreOrder: true, preOrderEnabled: true }))}
                  className="text-amber-600 focus:ring-amber-500"
                />
                <div>
                  <span className="text-xs font-bold block">Pre-Order Product</span>
                  <span className="text-[10px] text-gray-500">Accept advance orders before stock arrives</span>
                </div>
              </label>
            </div>

            {formData.isPreOrder && (
              <div className="pt-2 border-t border-amber-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.preOrderEnabled)}
                    onChange={(e) => setFormData((prev) => ({ ...prev, preOrderEnabled: e.target.checked }))}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  Pre-Order Enabled (Accepting advance orders)
                </label>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Expected Arrival Date <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="date"
                    value={formData.preOrderExpectedArrival}
                    onChange={(e) => setFormData((prev) => ({ ...prev, preOrderExpectedArrival: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Estimated Delivery Text <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 7–10 days after arrival"
                    value={formData.preOrderEstimatedDelivery}
                    onChange={(e) => setFormData((prev) => ({ ...prev, preOrderEstimatedDelivery: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Pre-Order Quantity Limit <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Leave blank for unlimited"
                    value={formData.preOrderQuantityLimit}
                    onChange={(e) => setFormData((prev) => ({ ...prev, preOrderQuantityLimit: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={formData.preOrderStartDate}
                      onChange={(e) => setFormData((prev) => ({ ...prev, preOrderStartDate: e.target.value }))}
                      className="w-full px-2.5 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={formData.preOrderEndDate}
                      onChange={(e) => setFormData((prev) => ({ ...prev, preOrderEndDate: e.target.value }))}
                      className="w-full px-2.5 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    Pre-Order Description <span className="text-gray-400 font-normal">(optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Explain expected shipment schedule or advance-order notes for customers..."
                    value={formData.preOrderDescription}
                    onChange={(e) => setFormData((prev) => ({ ...prev, preOrderDescription: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 6. Product Status & Homepage Placement Badges */}
          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                id="isActiveCheck"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="rounded text-purple-600 focus:ring-purple-500"
              />
              Publish immediately (Active)
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isFeatured}
                onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                className="rounded text-purple-600 focus:ring-purple-500"
              />
              Featured
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isNewArrival}
                onChange={(e) => setFormData({ ...formData, isNewArrival: e.target.checked })}
                className="rounded text-purple-600 focus:ring-purple-500"
              />
              New Arrival
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isBestSeller}
                onChange={(e) => setFormData({ ...formData, isBestSeller: e.target.checked })}
                className="rounded text-purple-600 focus:ring-purple-500"
              />
              Best Seller
            </label>
          </div>

          {/* 6. Structured Specifications, Care, Measurements & Owner Review Only Notes */}
          <details className="border border-gray-200 rounded-xl p-4 bg-gray-50">
            <summary className="text-xs font-bold text-gray-800 cursor-pointer">
              Structured Product Details, Measurements, Size Guide &amp; Private Notes (Optional)
            </summary>
            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Input label="Product Type" value={formData.productType} onChange={(e) => setFormData({ ...formData, productType: e.target.value })} placeholder="e.g. Newborn Gift Set" />
                <Input label="Total Pieces" value={formData.totalPieces} onChange={(e) => setFormData({ ...formData, totalPieces: e.target.value })} placeholder="e.g. 20 Pieces" />
                <Input label="Material" value={formData.material} onChange={(e) => setFormData({ ...formData, material: e.target.value })} placeholder="e.g. Quilted Cotton" />
                <Input label="Gender" value={formData.gender} onChange={(e) => setFormData({ ...formData, gender: e.target.value })} placeholder="Unisex / Girls / Boys" />
                <Input label="Season" value={formData.season} onChange={(e) => setFormData({ ...formData, season: e.target.value })} placeholder="Winter / All Season" />
                <Input label="Suitable For" value={formData.suitableFor} onChange={(e) => setFormData({ ...formData, suitableFor: e.target.value })} placeholder="0–6 Months" />
                <Input label="Size Label" value={formData.sizeLabel} onChange={(e) => setFormData({ ...formData, sizeLabel: e.target.value })} placeholder="e.g. 59" />
                <Input label="Approx Baby Weight" value={formData.approxBabyWeight} onChange={(e) => setFormData({ ...formData, approxBabyWeight: e.target.value })} placeholder="e.g. 3.5–7 kg" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Why Choose This Product (1 per line)</label>
                  <textarea rows={3} className="input text-xs" value={formData.featuresText} onChange={(e) => setFormData({ ...formData, featuresText: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Care Instructions (1 per line)</label>
                  <textarea rows={3} className="input text-xs" value={formData.careText} onChange={(e) => setFormData({ ...formData, careText: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input label="Important Notes" value={formData.importantNotes} onChange={(e) => setFormData({ ...formData, importantNotes: e.target.value })} />
                <Input label="FBT Product IDs (comma-sep)" value={formData.fbtProductIdsText} onChange={(e) => setFormData({ ...formData, fbtProductIdsText: e.target.value })} placeholder="e.g. 45, 46" />
                <Input label="Related Product IDs (comma-sep)" value={formData.relatedProductIdsText} onChange={(e) => setFormData({ ...formData, relatedProductIdsText: e.target.value })} placeholder="e.g. 42, 43" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Measurement Table JSON</label>
                  <textarea rows={3} className="input font-mono text-[11px]" value={formData.measurementsJson} onChange={(e) => setFormData({ ...formData, measurementsJson: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Size Guide JSON</label>
                  <textarea rows={3} className="input font-mono text-[11px]" value={formData.sizeGuideJson} onChange={(e) => setFormData({ ...formData, sizeGuideJson: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-amber-800 mb-1">
                  Owner Review Only (Private Admin Note — Never shown to customers)
                </label>
                <textarea rows={2} className="input text-xs border-amber-300 bg-amber-50" value={formData.internalNotes} onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })} />
              </div>
            </div>
          </details>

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
              disabled={actionLoading || uploadingImages}
              className="bg-purple-600 hover:bg-purple-700 font-bold"
            >
              {actionLoading ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create Product'}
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
            <div className="text-center space-y-2">
              <h3 className="font-bold text-gray-900 text-base">
                Delete "{selectedProduct.name}"?
              </h3>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-pink-50 text-pink-800 border border-pink-200">
                Visibility: {getVisibilityLabel(selectedProduct)}
              </div>
              <p className="text-xs text-gray-500">
                This will permanently remove the product, its images, and variants from the database and storefronts. Past order history and financial records will be safely preserved.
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

      {/* Universal Image Editor for Product Gallery & Replacement Uploads */}
      <UniversalImageEditor
        isOpen={editorQueue.files.length > 0}
        file={editorQueue.files[editorQueue.index] || null}
        initialAspectRatio={1}
        allowAspectSwitch
        title={editorQueue.replaceIndex !== null ? 'Edit Replacement Product Image' : 'Edit Product Image'}
        queueIndex={editorQueue.index}
        queueTotal={editorQueue.files.length}
        onCancel={handleEditorCancel}
        onApply={handleEditorApply}
      />
    </div>
  );
}
