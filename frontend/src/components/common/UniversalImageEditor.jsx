// frontend/src/components/common/UniversalImageEditor.jsx
// Centralized, reusable image crop, zoom, pan, rotate & preview modal (zero extra dependencies).
// Preserves original transparency for PNG/WebP, outputs high-quality File ready for Cloudinary.

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  RefreshCw,
  Eye,
  X,
  Check,
  Move,
  Crop,
} from 'lucide-react';
import Modal from './Modal.jsx';
import Button from './Button.jsx';

export const ASPECT_PRESETS = [
  { id: '16:5', label: '16:5 Banner', value: 16 / 5 },
  { id: '16:6', label: '16:6 Taller Banner', value: 16 / 6 },
  { id: '16:7', label: '16:7 Taller Banner', value: 16 / 7 },
  { id: '16:9', label: '16:9 Wide', value: 16 / 9 },
  { id: '3:2', label: '3:2 Photo', value: 3 / 2 },
  { id: '1:1', label: '1:1 Square', value: 1 },
  { id: '4:5', label: '4:5 Portrait', value: 4 / 5 },
];

const getOutputMime = (fileType = '') => {
  const lower = String(fileType).toLowerCase();
  if (lower === 'image/png') return 'image/png';
  if (lower === 'image/webp') return 'image/webp';
  return 'image/jpeg';
};

const getOutputExt = (mime) => {
  if (mime === 'image/png') return '.png';
  if (mime === 'image/webp') return '.webp';
  return '.jpg';
};

const clampOffset = (offset, scaledSize, frameSize) => {
  const maxShift = Math.max(0, (scaledSize - frameSize) / 2);
  return Math.max(-maxShift, Math.min(maxShift, offset));
};

export default function UniversalImageEditor({
  isOpen,
  file,
  initialAspectRatio = 1,
  allowAspectSwitch = false,
  title = 'Edit Image Before Upload',
  queueIndex = 0,
  queueTotal = 0,
  onCancel,
  onApply,
}) {
  const [imageUrl, setImageUrl] = useState('');
  const [imageObj, setImageObj] = useState(null);
  const [loadError, setLoadError] = useState('');

  const [aspectRatio, setAspectRatio] = useState(initialAspectRatio || 1);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  const [showPreview, setShowPreview] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [processing, setProcessing] = useState(false);

  const stageRef = useRef(null);
  const [frameSize, setFrameSize] = useState({ width: 520, height: 300 });

  // Reset state whenever a new file is opened
  useEffect(() => {
    if (!isOpen || !file) return undefined;
    setAspectRatio(initialAspectRatio || 1);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setShowPreview(false);
    setPreviewDataUrl('');
    setLoadError('');

    const url = URL.createObjectURL(file);
    setImageUrl(url);
    const img = new Image();
    img.onload = () => setImageObj(img);
    img.onerror = () => setLoadError('Could not load the selected image.');
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
      setImageUrl('');
      setImageObj(null);
    };
  }, [isOpen, file, initialAspectRatio]);

  // Compute responsive crop frame size inside modal stage
  useEffect(() => {
    if (!isOpen) return undefined;
    const updateFrame = () => {
      const maxW = Math.min(580, Math.max(260, (stageRef.current?.clientWidth || 560) - 24));
      const maxH = 340;
      let w = maxW;
      let h = w / aspectRatio;
      if (h > maxH) {
        h = maxH;
        w = h * aspectRatio;
      }
      setFrameSize({ width: Math.round(w), height: Math.round(h) });
    };
    updateFrame();
    window.addEventListener('resize', updateFrame);
    return () => window.removeEventListener('resize', updateFrame);
  }, [isOpen, aspectRatio]);

  const getGeometry = useCallback(() => {
    if (!imageObj) return null;
    const rotated = rotation % 180 !== 0;
    const effW = rotated ? imageObj.naturalHeight : imageObj.naturalWidth;
    const effH = rotated ? imageObj.naturalWidth : imageObj.naturalHeight;
    // Scale so image always covers 100% of crop frame at zoom === 1
    const baseScale = Math.max(frameSize.width / effW, frameSize.height / effH);
    const totalScale = baseScale * zoom;
    const drawW = effW * totalScale;
    const drawH = effH * totalScale;
    const clampedX = clampOffset(offset.x, drawW, frameSize.width);
    const clampedY = clampOffset(offset.y, drawH, frameSize.height);
    return {
      effW,
      effH,
      totalScale,
      drawW,
      drawH,
      clampedX,
      clampedY,
      rawDrawW: imageObj.naturalWidth * totalScale,
      rawDrawH: imageObj.naturalHeight * totalScale,
    };
  }, [imageObj, rotation, frameSize, zoom, offset]);

  // Keep offset clamped whenever zoom / rotation / aspect ratio changes
  useEffect(() => {
    const geom = getGeometry();
    if (!geom) return;
    if (geom.clampedX !== offset.x || geom.clampedY !== offset.y) {
      setOffset({ x: geom.clampedX, y: geom.clampedY });
    }
  }, [zoom, rotation, frameSize.width, frameSize.height, getGeometry, offset.x, offset.y]);

  const handlePointerDown = (e) => {
    if (!imageObj || showPreview) return;
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    setDragging(true);
    dragStartRef.current = { x: clientX, y: clientY, ox: offset.x, oy: offset.y };
  };

  useEffect(() => {
    if (!dragging) return undefined;
    const handleMove = (e) => {
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const geom = getGeometry();
      if (!geom) return;
      const nextX = dragStartRef.current.ox + (clientX - dragStartRef.current.x);
      const nextY = dragStartRef.current.oy + (clientY - dragStartRef.current.y);
      setOffset({
        x: clampOffset(nextX, geom.drawW, frameSize.width),
        y: clampOffset(nextY, geom.drawH, frameSize.height),
      });
    };
    const handleUp = () => setDragging(false);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [dragging, getGeometry, frameSize.width, frameSize.height]);

  const renderCroppedCanvas = () => {
    const geom = getGeometry();
    if (!geom || !imageObj) return null;

    // High-resolution output capped cleanly to avoid bloated uploads
    const maxLongSide = aspectRatio >= 2 ? 1920 : 1400;
    let outW = aspectRatio >= 1 ? maxLongSide : Math.round(maxLongSide * aspectRatio);
    let outH = aspectRatio >= 1 ? Math.round(maxLongSide / aspectRatio) : maxLongSide;
    outW = Math.max(100, outW);
    outH = Math.max(100, outH);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const mime = getOutputMime(file?.type);
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, outW, outH);
    }

    const ratio = outW / frameSize.width;
    ctx.save();
    ctx.translate(outW / 2 + geom.clampedX * ratio, outH / 2 + geom.clampedY * ratio);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      imageObj,
      (-geom.rawDrawW * ratio) / 2,
      (-geom.rawDrawH * ratio) / 2,
      geom.rawDrawW * ratio,
      geom.rawDrawH * ratio
    );
    ctx.restore();

    return { canvas, mime };
  };

  const handleTogglePreview = () => {
    if (showPreview) {
      setShowPreview(false);
      return;
    }
    const rendered = renderCroppedCanvas();
    if (!rendered) return;
    setPreviewDataUrl(rendered.canvas.toDataURL(rendered.mime, 0.92));
    setShowPreview(true);
  };

  const handleReset = () => {
    setAspectRatio(initialAspectRatio || 1);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setShowPreview(false);
  };

  const handleApply = async () => {
    if (processing || !file) return;
    setProcessing(true);
    try {
      const rendered = renderCroppedCanvas();
      if (!rendered) throw new Error('Unable to process image.');
      const { canvas, mime } = rendered;
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode edited image.'))),
          mime,
          mime === 'image/png' ? undefined : 0.92
        );
      });
      const baseName = String(file.name || 'image').replace(/\.[^.]+$/, '');
      const editedFile = new File([blob], `${baseName}-edited${getOutputExt(mime)}`, {
        type: mime,
        lastModified: Date.now(),
      });
      await onApply(editedFile);
    } catch (err) {
      setLoadError(err.message || 'Image processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  const geom = getGeometry();
  const queueLabel = queueTotal > 1 ? ` (${queueIndex + 1} of ${queueTotal})` : '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={processing ? () => {} : onCancel}
      title={`${title}${queueLabel}`}
      size="lg"
    >
      <div className="space-y-4">
        {loadError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
            {loadError}
          </div>
        )}

        {/* Aspect ratio selector (optional or preset) */}
        {allowAspectSwitch && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 text-gray-500 font-bold mr-1">
              <Crop size={13} /> Aspect:
            </span>
            {ASPECT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setAspectRatio(p.value);
                  setShowPreview(false);
                }}
                className={`px-2.5 py-1 rounded-lg font-semibold border transition ${
                  Math.abs(aspectRatio - p.value) < 0.02
                    ? 'bg-pink-600 text-white border-pink-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-pink-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {/* Interactive Crop Stage */}
        <div
          ref={stageRef}
          className="w-full min-h-[260px] bg-gray-900/95 rounded-2xl flex flex-col items-center justify-center p-3 select-none overflow-hidden"
        >
          {showPreview && previewDataUrl ? (
            <div className="space-y-2 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Final Output Preview
              </span>
              <div
                style={{ width: frameSize.width, height: frameSize.height }}
                className="rounded-lg overflow-hidden border-2 border-amber-400 shadow-lg bg-white mx-auto"
              >
                <img
                  src={previewDataUrl}
                  alt="Cropped preview"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          ) : (
            <>
              <div
                style={{ width: frameSize.width, height: frameSize.height }}
                onMouseDown={handlePointerDown}
                onTouchStart={handlePointerDown}
                className={`relative overflow-hidden rounded-lg border-2 border-pink-400 shadow-lg bg-white/10 ${
                  dragging ? 'cursor-grabbing' : 'cursor-grab'
                }`}
              >
                {imageUrl && geom && (
                  <img
                    src={imageUrl}
                    alt="Edit target"
                    draggable={false}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: geom.rawDrawW,
                      height: geom.rawDrawH,
                      maxWidth: 'none',
                      transform: `translate(-50%, -50%) translate(${geom.clampedX}px, ${geom.clampedY}px) rotate(${rotation}deg)`,
                      pointerEvents: 'none',
                    }}
                  />
                )}
                {/* Subtle rule-of-thirds crop guides */}
                <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 opacity-35">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-white/60" />
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-gray-300 mt-2 flex items-center gap-1.5">
                <Move size={12} /> Drag image to reposition inside the crop frame
              </p>
            </>
          )}
        </div>

        {/* Zoom, Rotate, Reset & Preview Controls */}
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.15) * 100) / 100))}
              className="p-1.5 rounded-lg bg-white border border-gray-200 hover:border-pink-300 text-gray-700"
              title="Zoom Out"
            >
              <ZoomOut size={15} />
            </button>
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => {
                setZoom(parseFloat(e.target.value));
                setShowPreview(false);
              }}
              aria-label="Zoom level"
              className="flex-1 accent-pink-600 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.15) * 100) / 100))}
              className="p-1.5 rounded-lg bg-white border border-gray-200 hover:border-pink-300 text-gray-700"
              title="Zoom In"
            >
              <ZoomIn size={15} />
            </button>
            <span className="text-xs font-bold text-gray-700 w-11 text-right">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRotation((r) => (r + 270) % 360);
                  setShowPreview(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:border-pink-300"
              >
                <RotateCcw size={13} /> Rotate Left
              </button>
              <button
                type="button"
                onClick={() => {
                  setRotation((r) => (r + 90) % 360);
                  setShowPreview(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:border-pink-300"
              >
                <RotateCw size={13} /> Rotate Right
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:border-pink-300"
              >
                <RefreshCw size={13} /> Reset
              </button>
            </div>

            <button
              type="button"
              onClick={handleTogglePreview}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                showPreview
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-amber-300'
              }`}
            >
              <Eye size={13} /> {showPreview ? 'Back to Edit' : 'Preview'}
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            disabled={processing}
            className="gap-1"
          >
            <X size={14} /> Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleApply}
            disabled={processing || !imageObj}
            className="bg-gradient-to-r from-pink-600 to-amber-500 hover:from-pink-500 hover:to-amber-400 text-white font-bold gap-1.5"
          >
            <Check size={14} /> {processing ? 'Processing...' : 'Apply & Upload'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
