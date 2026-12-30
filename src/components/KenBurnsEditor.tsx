import React, { useRef } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { KenBurnsCustomConfig, KenBurnsType } from '../types';
import { DEFAULT_KEN_BURNS_CUSTOM } from '../types';
import { clamp } from '../utils/format';

export const KEN_BURNS_OPTIONS: Array<{ value: KenBurnsType; label: string }> = [
  { value: 'auto', label: '自動交替' },
  { value: 'zoom-in', label: '緩慢推近' },
  { value: 'zoom-out', label: '緩慢拉遠' },
  { value: 'pan-left', label: '向左平移' },
  { value: 'pan-right', label: '向右平移' },
  { value: 'custom', label: '自訂運鏡' },
  { value: 'none', label: '靜止' },
];

interface KenBurnsEditorProps {
  idPrefix?: string;
  kenBurns: KenBurnsType;
  kenBurnsCustom?: KenBurnsCustomConfig;
  thumbUrl?: string;
  thumbAlt?: string;
  onChangeType: (nextType: KenBurnsType) => void;
  onChangeCustom: (nextCustom: KenBurnsCustomConfig) => void;
  onPreviewProgress: (progress: number) => void;
}

export const KenBurnsEditor: React.FC<KenBurnsEditorProps> = ({
  idPrefix = 'kb',
  kenBurns,
  kenBurnsCustom,
  thumbUrl,
  thumbAlt = '預覽',
  onChangeType,
  onChangeCustom,
  onPreviewProgress,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const cfg = kenBurnsCustom ?? DEFAULT_KEN_BURNS_CUSTOM;

  const patchCustom = (patch: Partial<KenBurnsCustomConfig>) => {
    onChangeCustom({ ...cfg, ...patch });
  };

  const startDragPoint = (e: React.PointerEvent, point: 'start' | 'end') => {
    e.stopPropagation();
    e.preventDefault();
    const pad = padRef.current;
    if (!pad) return;

    const applyFromEvent = (clientX: number, clientY: number) => {
      const rect = pad.getBoundingClientRect();
      const nx = clamp(((clientX - rect.left) / rect.width) * 200 - 100, -100, 100);
      const ny = clamp(((clientY - rect.top) / rect.height) * 200 - 100, -100, 100);
      if (point === 'start') {
        patchCustom({ startX: Math.round(nx), startY: Math.round(ny) });
        onPreviewProgress(0.02);
      } else {
        patchCustom({ endX: Math.round(nx), endY: Math.round(ny) });
        onPreviewProgress(0.98);
      }
    };

    applyFromEvent(e.clientX, e.clientY);
    const onMove = (ev: PointerEvent) => applyFromEvent(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startPctX = (cfg.startX + 100) / 2;
  const startPctY = (cfg.startY + 100) / 2;
  const endPctX = (cfg.endX + 100) / 2;
  const endPctY = (cfg.endY + 100) / 2;

  return (
    <>
      <div className="option-grid-2">
        {KEN_BURNS_OPTIONS.map((kb) => (
          <button
            key={kb.value}
            id={`btn-${idPrefix}-${kb.value}`}
            type="button"
            className={`option-pill ${kenBurns === kb.value ? 'active' : ''}`}
            onClick={() => onChangeType(kb.value)}
          >
            {kb.label}
          </button>
        ))}
      </div>

      {kenBurns === 'custom' && (
        <div className="kb-custom-box" id={`panel-${idPrefix}-custom`}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            <span>拖拉「起」與「終」設定運鏡路徑</span>
            <button
              id={`btn-${idPrefix}-swap`}
              type="button"
              className="chip-btn"
              style={{ padding: '2px 7px', fontSize: 11, whiteSpace: 'nowrap', flexShrink: 0 }}
              title="對調起點與終點"
              onClick={() =>
                onChangeCustom({
                  startScale: cfg.endScale,
                  startX: cfg.endX,
                  startY: cfg.endY,
                  endScale: cfg.startScale,
                  endX: cfg.startX,
                  endY: cfg.startY,
                })
              }
            >
              <ArrowLeftRight size={10} />
              對調
            </button>
          </div>

          <div className="kb-pad" ref={padRef}>
            {thumbUrl && (
              <img className="kb-pad-bg" src={thumbUrl} alt={thumbAlt} draggable={false} />
            )}
            <div className="kb-pad-grid" />
            <svg className="kb-pad-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <marker
                  id={`kb-arrow-${idPrefix}`}
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <path d="M0,0 L6,3 L0,6 Z" fill="#FFFFFF" />
                </marker>
              </defs>
              <line
                x1={startPctX}
                y1={startPctY}
                x2={endPctX}
                y2={endPctY}
                stroke="#FFFFFF"
                strokeWidth="1.4"
                strokeDasharray="3 2"
                markerEnd={`url(#kb-arrow-${idPrefix})`}
              />
            </svg>

            <div
              className="kb-handle start"
              style={{ left: `${startPctX}%`, top: `${startPctY}%` }}
              title="拖動設定起始焦點"
              onPointerDown={(e) => startDragPoint(e, 'start')}
            >
              起
            </div>
            <div
              className="kb-handle end"
              style={{ left: `${endPctX}%`, top: `${endPctY}%` }}
              title="拖動設定完結焦點"
              onPointerDown={(e) => startDragPoint(e, 'end')}
            >
              終
            </div>
          </div>

          <div className="kb-subcard">
            <div className="kb-subhead">
              <span>
                <span className="dot-badge" style={{ background: 'var(--accent)' }} />
                起始畫面
              </span>
              <button
                id={`btn-${idPrefix}-preview-start`}
                type="button"
                className="chip-btn"
                style={{ padding: '2px 7px', fontSize: 11 }}
                onClick={() => onPreviewProgress(0.02)}
              >
                預覽起點
              </button>
            </div>
            <div className="field-label" style={{ marginBottom: 2 }}>
              <span style={{ fontWeight: 500, fontSize: 11.5 }}>起始縮放</span>
              <span className="field-value tabular">{cfg.startScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={1}
              max={1.8}
              step={0.02}
              value={cfg.startScale}
              onChange={(e) => {
                patchCustom({ startScale: Number(e.target.value) });
                onPreviewProgress(0.02);
              }}
            />
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                fontSize: 11,
                color: 'var(--text-muted)',
              }}
              className="tabular"
            >
              <label>
                X: {cfg.startX}%
                <input
                  type="range"
                  className="range-slider"
                  min={-100}
                  max={100}
                  step={5}
                  value={cfg.startX}
                  onChange={(e) => {
                    patchCustom({ startX: Number(e.target.value) });
                    onPreviewProgress(0.02);
                  }}
                />
              </label>
              <label>
                Y: {cfg.startY}%
                <input
                  type="range"
                  className="range-slider"
                  min={-100}
                  max={100}
                  step={5}
                  value={cfg.startY}
                  onChange={(e) => {
                    patchCustom({ startY: Number(e.target.value) });
                    onPreviewProgress(0.02);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="kb-subcard">
            <div className="kb-subhead">
              <span>
                <span className="dot-badge" style={{ background: 'var(--warm)' }} />
                完結畫面
              </span>
              <button
                id={`btn-${idPrefix}-preview-end`}
                type="button"
                className="chip-btn"
                style={{ padding: '2px 7px', fontSize: 11 }}
                onClick={() => onPreviewProgress(0.98)}
              >
                預覽終點
              </button>
            </div>
            <div className="field-label" style={{ marginBottom: 2 }}>
              <span style={{ fontWeight: 500, fontSize: 11.5 }}>完結縮放</span>
              <span className="field-value tabular">{cfg.endScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={1}
              max={1.8}
              step={0.02}
              value={cfg.endScale}
              onChange={(e) => {
                patchCustom({ endScale: Number(e.target.value) });
                onPreviewProgress(0.98);
              }}
            />
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                fontSize: 11,
                color: 'var(--text-muted)',
              }}
              className="tabular"
            >
              <label>
                X: {cfg.endX}%
                <input
                  type="range"
                  className="range-slider"
                  min={-100}
                  max={100}
                  step={5}
                  value={cfg.endX}
                  onChange={(e) => {
                    patchCustom({ endX: Number(e.target.value) });
                    onPreviewProgress(0.98);
                  }}
                />
              </label>
              <label>
                Y: {cfg.endY}%
                <input
                  type="range"
                  className="range-slider"
                  min={-100}
                  max={100}
                  step={5}
                  value={cfg.endY}
                  onChange={(e) => {
                    patchCustom({ endY: Number(e.target.value) });
                    onPreviewProgress(0.98);
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
