import React, { useRef, useState } from 'react';
import { Crop, RotateCcw } from 'lucide-react';
import type { CropAspectPreset, MediaCropConfig } from '../types';
import {
  computeSourceCropRect,
  CROP_ASPECT_OPTIONS,
  DEFAULT_MEDIA_CROP,
  isCustomCropActive,
} from '../types';
import { clamp } from '../utils/format';

interface MediaCropEditorProps {
  idPrefix?: string;
  crop?: MediaCropConfig;
  fitMode?: 'cover' | 'blur' | 'frame' | 'contain';
  thumbUrl?: string;
  thumbAlt?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  onChange: (nextCrop: MediaCropConfig) => void;
}

export const MediaCropEditor: React.FC<MediaCropEditorProps> = ({
  idPrefix = 'crop',
  crop,
  fitMode = 'cover',
  thumbUrl,
  thumbAlt = '取景預覽',
  naturalWidth,
  naturalHeight,
  onChange,
}) => {
  const cfg: MediaCropConfig = crop ?? DEFAULT_MEDIA_CROP;
  const padRef = useRef<HTMLDivElement | null>(null);
  const [measured, setMeasured] = useState<{ w: number; h: number }>({
    w: naturalWidth || 1600,
    h: naturalHeight || 900,
  });

  const mediaW = naturalWidth && naturalWidth > 0 ? naturalWidth : measured.w;
  const mediaH = naturalHeight && naturalHeight > 0 ? naturalHeight : measured.h;

  const active = isCustomCropActive(cfg);
  const rect = computeSourceCropRect(mediaW, mediaH, cfg);

  const leftPct = (rect.sx / mediaW) * 100;
  const topPct = (rect.sy / mediaH) * 100;
  const widthPct = (rect.sw / mediaW) * 100;
  const heightPct = (rect.sh / mediaH) * 100;

  const canShiftX = rect.sw < mediaW - 0.5 || fitMode === 'cover';
  const canShiftY = rect.sh < mediaH - 0.5 || fitMode === 'cover';

  const patchCrop = (patch: Partial<MediaCropConfig>) => {
    onChange({ ...cfg, ...patch });
  };

  const handleSelectAspect = (aspect: CropAspectPreset) => {
    onChange({
      ...cfg,
      aspect,
    });
  };

  const startDragRegion = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const el = padRef.current;
    if (!el) return;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const initX = cfg.x;
    const initY = cfg.y;
    const padRect = el.getBoundingClientRect();

    const applyMove = (clientX: number, clientY: number) => {
      const dx = clientX - startClientX;
      const dy = clientY - startClientY;

      // Convert drag delta into -100..+100 crop region coordinates
      const availPxX = Math.max(24, ((mediaW - rect.sw) / mediaW) * padRect.width);
      const availPxY = Math.max(24, ((mediaH - rect.sh) / mediaH) * padRect.height);

      const nextX = canShiftX
        ? Math.round(clamp(initX + (dx / availPxX) * 200, -100, 100))
        : initX;
      const nextY = canShiftY
        ? Math.round(clamp(initY + (dy / availPxY) * 200, -100, 100))
        : initY;

      onChange({ ...cfg, x: nextX, y: nextY });
    };

    const onMove = (ev: PointerEvent) => applyMove(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="crop-editor-box" id={`panel-${idPrefix}`}>
      <div className="field-label" style={{ marginBottom: 4 }}>
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Crop size={12} style={{ color: 'var(--accent)' }} />
          採用比例
        </span>
        {active && (
          <button
            id={`btn-${idPrefix}-reset`}
            type="button"
            className="chip-btn"
            style={{ padding: '2px 7px', fontSize: 10.5 }}
            onClick={() => onChange({ ...DEFAULT_MEDIA_CROP })}
          >
            <RotateCcw size={10} />
            重設全張
          </button>
        )}
      </div>

      <div className="option-grid-3" style={{ marginBottom: 8 }}>
        {CROP_ASPECT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            id={`btn-${idPrefix}-aspect-${opt.value.replace(':', '-')}`}
            type="button"
            className={`option-pill ${cfg.aspect === opt.value ? 'active' : ''}`}
            style={{ fontSize: 11, padding: '5px 4px' }}
            onClick={() => handleSelectAspect(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Interactive Visual Crop / Region Pad */}
      <div className="crop-stage-wrap">
        <div
          ref={padRef}
          className="crop-pad"
          style={{ aspectRatio: `${mediaW} / ${mediaH}` }}
          onPointerDown={startDragRegion}
          title="按住拖曳以揀選相片／影片顯示的部份"
        >
          {thumbUrl ? (
            <img
              className="crop-pad-img"
              src={thumbUrl}
              alt={thumbAlt}
              draggable={false}
              onLoad={(e) => {
                const nw = e.currentTarget.naturalWidth;
                const nh = e.currentTarget.naturalHeight;
                if (nw > 0 && nh > 0) {
                  setMeasured({ w: nw, h: nh });
                }
              }}
            />
          ) : (
            <div className="crop-pad-placeholder">拖曳揀選取景區域</div>
          )}

          {/* Shaded outside mask & highlighted draggable crop window */}
          <div
            className="crop-window"
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
            }}
          >
            <div className="crop-thirds-v" />
            <div className="crop-thirds-h" />
            <span
              className="crop-center-dot"
              style={{
                left: widthPct >= 99.5 ? `${(cfg.x + 100) / 2}%` : '50%',
                top: heightPct >= 99.5 ? `${(cfg.y + 100) / 2}%` : '50%',
              }}
            />
          </div>
        </div>
        <div style={{ fontSize: 10.5, color: 'var(--text-muted)', textAlign: 'center', marginTop: 4 }}>
          {cfg.aspect === 'original' && cfg.zoom <= 1.01
            ? fitMode === 'cover'
              ? '按住畫面或拖拉下方 X／Y，選擇填滿時顯示哪個部份'
              : '揀選上方比例或放大縮放，即可裁切並拖曳取景部份'
            : '按住白框拖曳，自由揀選保留相片／影片的哪一個部份'}
        </div>
      </div>

      {/* Region Zoom Slider */}
      <div style={{ marginTop: 8 }}>
        <div className="field-label" style={{ marginBottom: 2 }}>
          <span style={{ fontSize: 11, fontWeight: 500 }}>取景範圍縮放（局部放大）</span>
          <span className="field-value tabular">{cfg.zoom.toFixed(2)}x</span>
        </div>
        <input
          id={`slider-${idPrefix}-zoom`}
          type="range"
          className="range-slider"
          min={1}
          max={2.5}
          step={0.05}
          value={cfg.zoom}
          onChange={(e) => patchCrop({ zoom: Number(e.target.value) })}
        />
      </div>

      {/* Fine-tune X / Y Position Sliders */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          marginTop: 6,
          fontSize: 11,
          color: 'var(--text-muted)',
        }}
        className="tabular"
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span>水平位置 X: {cfg.x > 0 ? `+${cfg.x}%` : `${cfg.x}%`}</span>
          <input
            id={`slider-${idPrefix}-x`}
            type="range"
            className="range-slider"
            min={-100}
            max={100}
            step={2}
            disabled={!canShiftX}
            value={cfg.x}
            onChange={(e) => patchCrop({ x: Number(e.target.value) })}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span>垂直位置 Y: {cfg.y > 0 ? `+${cfg.y}%` : `${cfg.y}%`}</span>
          <input
            id={`slider-${idPrefix}-y`}
            type="range"
            className="range-slider"
            min={-100}
            max={100}
            step={2}
            disabled={!canShiftY}
            value={cfg.y}
            onChange={(e) => patchCrop({ y: Number(e.target.value) })}
          />
        </label>
      </div>

      {cfg.aspect !== 'original' && fitMode === 'cover' && (
        <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.4 }}>
          提示：目前為「填滿」模式；如需完整顯示裁切後的比例外框，可切換為「模糊背景」或「預設背景」。
        </div>
      )}
    </div>
  );
};
