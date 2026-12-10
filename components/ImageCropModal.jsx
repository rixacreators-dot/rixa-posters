'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crop, X } from 'lucide-react';

export default function ImageCropModal({ file, onCancel, onConfirm }) {
  const [aspect, setAspect] = useState('free'); // free | 1 | 4/5 | 16/9
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const imgRef = useRef(null);

  const imageUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  async function handleCropConfirm() {
    if (!imgRef.current) {
      onConfirm(file);
      return;
    }

    const img = imgRef.current;
    const naturalW = img.naturalWidth || 800;
    const naturalH = img.naturalHeight || 800;

    // If unmodified and free aspect, pass original file directly
    if (aspect === 'free' && zoom === 1 && offsetX === 0 && offsetY === 0) {
      onConfirm(file);
      return;
    }

    let targetRatio = naturalW / naturalH;
    if (aspect === '1') targetRatio = 1;
    else if (aspect === '4/5') targetRatio = 0.8;
    else if (aspect === '16/9') targetRatio = 16 / 9;

    const outW = 1000;
    const outH = Math.round(outW / targetRatio);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');

    const baseScale = Math.max(outW / naturalW, outH / naturalH) * zoom;
    const drawW = naturalW * baseScale;
    const drawH = naturalH * baseScale;
    const dx = (outW - drawW) / 2 + (offsetX / 100) * outW;
    const dy = (outH - drawH) / 2 + (offsetY / 100) * outH;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          onConfirm(file);
          return;
        }
        const croppedFile = new File([blob], file.name, { type: outMime });
        onConfirm(croppedFile);
      },
      outMime,
      0.92
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="rixa-card"
        style={{ width: '100%', maxWidth: 540, padding: 24, display: 'grid', gap: 16 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16 }}>
            <Crop size={18} color="#159BD0" /> Crop &amp; Frame Image
          </strong>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={onCancel}
          >
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            height: 280,
            background: '#0F172A',
            borderRadius: 12,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          {imageUrl && (
            <img
              ref={imgRef}
              src={imageUrl}
              alt="Crop preview"
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                transform: `scale(${zoom}) translate(${offsetX}%, ${offsetY}%)`,
                transition: 'transform 100ms ease',
              }}
            />
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { id: 'free', label: 'Original' },
            { id: '1', label: '1:1 Square' },
            { id: '4/5', label: '4:5 Portrait' },
            { id: '16/9', label: '16:9 Wide' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`rixa-btn rixa-btn-sm ${
                aspect === opt.id ? 'rixa-btn-primary' : 'rixa-btn-secondary'
              }`}
              onClick={() => setAspect(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <div>
            <label className="rixa-label">Zoom ({zoom.toFixed(1)}×)</label>
            <input
              type="range"
              min="1"
              max="2.5"
              step="0.1"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="rixa-label">Pan X</label>
            <input
              type="range"
              min="-35"
              max="35"
              value={offsetX}
              onChange={(e) => setOffsetX(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label className="rixa-label">Pan Y</label>
            <input
              type="range"
              min="-35"
              max="35"
              value={offsetY}
              onChange={(e) => setOffsetY(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="rixa-btn rixa-btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="rixa-btn rixa-btn-primary" onClick={handleCropConfirm}>
            <Check size={16} />
            Use Image &amp; Upload
          </button>
        </div>
      </div>
    </div>
  );
}
