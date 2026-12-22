// frontend/src/components/common/ImageUploadField.jsx
// Reusable single-image upload component with preview, replace, remove, progress, and validation.

import { useState, useRef, useEffect } from 'react';
import { Upload, RefreshCw, X, Image as ImageIcon, CheckCircle2 } from 'lucide-react';
import Alert from './Alert.jsx';
import UniversalImageEditor from './UniversalImageEditor.jsx';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export default function ImageUploadField({
  label = 'Image',
  value = '',
  onChange,
  onUploadFile,
  helperText = 'JPG, JPEG, PNG, or WebP (max 5 MB)',
  aspectRatio = 1,
  allowAspectSwitch = true,
  enableEditor = true,
}) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [localPreview, setLocalPreview] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const previewRef = useRef('');

  const clearLocalPreview = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = '';
    setLocalPreview('');
  };

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  const uploadProcessedFile = async (file) => {
    setPendingFile(null);
    clearLocalPreview();
    const previewUrl = URL.createObjectURL(file);
    previewRef.current = previewUrl;
    setLocalPreview(previewUrl);

    setUploading(true);
    setProgress(15);
    try {
      if (import.meta.env.DEV) console.debug('[image-upload] Upload started', { label });
      const url = await onUploadFile(file, (evt) => {
        if (evt.total) {
          setProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
        }
      });
      setProgress(100);
      onChange(url);
      clearLocalPreview();
      setSuccessMsg('Image uploaded successfully.');
      if (import.meta.env.DEV) console.debug('[image-upload] Upload completed', { label, secureUrlReceived: Boolean(url) });
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Image upload failed.';
      setError(message);
      if (import.meta.env.DEV) {
        console.error('[image-upload] Upload failed', { label, status: err.response?.status || null, message, stack: err.stack });
      }
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setSuccessMsg('');

    if (!ALLOWED_TYPES.has((file.type || '').toLowerCase())) {
      setError('Unsupported format. Allowed: JPG, JPEG, PNG, WebP.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('Image exceeds the 5 MB file size limit.');
      return;
    }

    if (enableEditor) {
      setPendingFile(file);
      return;
    }

    await uploadProcessedFile(file);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <label className="label mb-0">{label}</label>
          <p className="text-[11px] text-gray-500">{helperText}</p>
        </div>

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
        >
          {(value || localPreview) ? <RefreshCw size={13} /> : <Upload size={13} />}
          <span>
            {uploading ? `Uploading (${progress}%)` : (value || localPreview) ? 'Replace Image' : 'Upload Image'}
          </span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          disabled={uploading}
          className="hidden"
        />
      </div>

      {uploading && (
        <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
          <div
            className="bg-purple-600 h-1.5 transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && <Alert type="error" message={error} onClose={() => setError('')} />}
      {successMsg && (
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
          <CheckCircle2 size={13} /> {successMsg}
        </div>
      )}

      {(localPreview || value) ? (
        <div className="relative w-full h-36 rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
          <img src={localPreview || value} alt={label} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => {
              if (localPreview) clearLocalPreview();
              else onChange('');
              setSuccessMsg('');
            }}
            title="Remove image"
            className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600 text-white shadow hover:bg-red-700 transition"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <div className="py-5 text-center border border-dashed border-gray-300 rounded-xl bg-gray-50 text-gray-400 text-xs">
          <ImageIcon size={20} className="mx-auto mb-1 text-gray-300" />
          No image uploaded
        </div>
      )}

      <UniversalImageEditor
        isOpen={Boolean(pendingFile)}
        file={pendingFile}
        initialAspectRatio={aspectRatio}
        allowAspectSwitch={allowAspectSwitch}
        title={`Edit ${label}`}
        onCancel={() => setPendingFile(null)}
        onApply={uploadProcessedFile}
      />
    </div>
  );
}
