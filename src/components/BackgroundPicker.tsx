import React, { useState } from 'react';
import { Palette } from 'lucide-react';
import type { BackgroundPreset } from '../types';
import { BACKGROUND_PRESETS } from '../types';

interface BackgroundPickerProps {
  idPrefix?: string;
  value: BackgroundPreset;
  title?: string;
  applyAllLabel?: string;
  onChange: (preset: BackgroundPreset) => void;
  onApplyAll?: (preset: BackgroundPreset) => void;
}

export const BackgroundPicker: React.FC<BackgroundPickerProps> = ({
  idPrefix = 'bg',
  value,
  title = '背景圖案與質感',
  applyAllLabel,
  onChange,
  onApplyAll,
}) => {
  const [category, setCategory] = useState<'all' | 'scene' | 'minimal'>('all');

  const sceneCount = BACKGROUND_PRESETS.filter((b) => b.category === 'scene').length;
  const minimalCount = BACKGROUND_PRESETS.filter((b) => b.category === 'minimal').length;

  const filtered = BACKGROUND_PRESETS.filter(
    (bg) => category === 'all' || bg.category === category
  );

  return (
    <div id={`panel-${idPrefix}-presets`}>
      <div className="field-label">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Palette size={13} />
          {title}
        </span>
        {onApplyAll && applyAllLabel && (
          <button
            id={`btn-${idPrefix}-apply-all`}
            type="button"
            className="chip-btn"
            style={{ padding: '2px 7px', fontSize: 11 }}
            onClick={() => onApplyAll(value)}
          >
            {applyAllLabel}
          </button>
        )}
      </div>

      <div className="batch-bar" style={{ marginBottom: 8 }}>
        <button
          id={`btn-${idPrefix}-cat-all`}
          type="button"
          className={`chip-btn ${category === 'all' ? 'active' : ''}`}
          onClick={() => setCategory('all')}
        >
          全部 ({BACKGROUND_PRESETS.length})
        </button>
        <button
          id={`btn-${idPrefix}-cat-scene`}
          type="button"
          className={`chip-btn ${category === 'scene' ? 'active' : ''}`}
          onClick={() => setCategory('scene')}
        >
          場景圖案 ({sceneCount})
        </button>
        <button
          id={`btn-${idPrefix}-cat-minimal`}
          type="button"
          className={`chip-btn ${category === 'minimal' ? 'active' : ''}`}
          onClick={() => setCategory('minimal')}
        >
          簡約質感 ({minimalCount})
        </button>
      </div>

      <div className="bg-preset-grid">
        {filtered.map((bg) => (
          <button
            key={bg.id}
            id={`btn-${idPrefix}-${bg.id}`}
            type="button"
            className={`bg-preset-item ${value === bg.id ? 'active' : ''}`}
            onClick={() => onChange(bg.id)}
          >
            <span className="bg-preset-swatch" style={{ background: bg.swatchCss }}>
              {bg.icon && <span className="bg-swatch-icon">{bg.icon}</span>}
            </span>
            <span className="bg-preset-label">{bg.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
