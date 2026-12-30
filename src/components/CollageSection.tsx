import React, { useEffect, useRef, useState } from 'react';
import {
  Columns2,
  Columns3,
  Grid2x2,
  Grid3x3,
  ImagePlus,
  LayoutGrid,
  LayoutPanelLeft,
  Plus,
  Rows2,
  Rows3,
  Square,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { ClipItem, CollageCell, CollageLayout } from '../types';
import { DEFAULT_KEN_BURNS_CUSTOM, getCollageCellCount } from '../types';
import { KenBurnsEditor, KEN_BURNS_OPTIONS } from './KenBurnsEditor';

interface CollageSectionProps {
  clip: ClipItem;
  allClips: ClipItem[];
  thumbUrls: Record<string, string>;
  onUpdateClip: (updater: (clip: ClipItem) => ClipItem) => void;
  onUploadCollageImages: (
    files: FileList | File[]
  ) => Promise<Array<{ assetId: string; name: string }>>;
  onPreviewProgress: (progress: number) => void;
}

const LAYOUT_OPTIONS: Array<{
  value: CollageLayout;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  { value: 'single', label: '單張', desc: '1 張', icon: <Square size={14} /> },
  { value: 'split-v', label: '左右雙格', desc: '2 直欄', icon: <Columns2 size={14} /> },
  { value: 'split-h', label: '上下雙格', desc: '2 橫列', icon: <Rows2 size={14} /> },
  { value: 'split-3v', label: '左右三格', desc: '3 直欄', icon: <Columns3 size={14} /> },
  { value: 'split-3h', label: '上下三格', desc: '3 橫列', icon: <Rows3 size={14} /> },
  { value: 'grid-1-2', label: '三格拼貼', desc: '1大2小', icon: <LayoutPanelLeft size={14} /> },
  { value: 'grid-2x2', label: '四宮格', desc: '2×2', icon: <Grid2x2 size={14} /> },
  { value: 'grid-3x3', label: '九宮格', desc: '3×3', icon: <Grid3x3 size={14} /> },
];

function getKbShortLabel(kb: CollageCell['kenBurns']): string {
  return KEN_BURNS_OPTIONS.find((o) => o.value === kb)?.label ?? '自動';
}

export const CollageSection: React.FC<CollageSectionProps> = ({
  clip,
  allClips,
  thumbUrls,
  onUpdateClip,
  onUploadCollageImages,
  onPreviewProgress,
}) => {
  const layout: CollageLayout = clip.collageLayout ?? 'single';
  const cellCount = getCollageCellCount(layout);
  const [activeCellIdx, setActiveCellIdx] = useState(0);
  const [showPicker, setShowPicker] = useState(false);
  const singleCellFileRef = useRef<HTMLInputElement>(null);
  const batchFilesRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeCellIdx >= cellCount) setActiveCellIdx(0);
  }, [cellCount, activeCellIdx]);

  // Unique image assets available in this project for 1-click reuse in collage slots
  const projectImageAssets = React.useMemo(() => {
    const map = new Map<string, { assetId: string; name: string }>();
    for (const c of allClips) {
      if (c.type === 'image' && c.assetId && !map.has(c.assetId)) {
        map.set(c.assetId, { assetId: c.assetId, name: c.name });
      }
      if (c.collageCells) {
        for (const cell of c.collageCells) {
          if (cell?.assetId && !map.has(cell.assetId)) {
            map.set(cell.assetId, { assetId: cell.assetId, name: cell.name ?? '拼貼相片' });
          }
        }
      }
    }
    return Array.from(map.values());
  }, [allClips]);

  const ensureCellsArray = (c: ClipItem, targetCount: number): Array<CollageCell | null> => {
    const existing = c.collageCells ? [...c.collageCells] : [];
    const next: Array<CollageCell | null> = Array.from({ length: targetCount }, (_, i) => {
      if (existing[i]) return existing[i];
      if (i === 0) {
        return {
          assetId: c.assetId,
          name: c.name,
          kenBurns: c.kenBurns,
          kenBurnsCustom: c.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
          fitMode: 'cover',
        };
      }
      return null;
    });
    return next;
  };

  const handleSelectLayout = (nextLayout: CollageLayout) => {
    const nextCount = getCollageCellCount(nextLayout);
    onUpdateClip((c) => {
      if (nextLayout === 'single') {
        return { ...c, collageLayout: 'single' };
      }
      const nextCells = ensureCellsArray(c, nextCount);
      return {
        ...c,
        collageLayout: nextLayout,
        collageCells: nextCells,
        collageGap: c.collageGap ?? 14,
        collageRadius: c.collageRadius ?? 14,
        backgroundPreset: c.backgroundPreset ?? 'warm-paper',
      };
    });
    setActiveCellIdx(0);
  };

  const updateCell = (idx: number, updater: (cell: CollageCell | null) => CollageCell | null) => {
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      cells[idx] = updater(cells[idx]);
      return { ...c, collageCells: cells };
    });
  };

  const handleAutoFillFromProject = () => {
    if (projectImageAssets.length === 0) return;
    const kbCycle: CollageCell['kenBurns'][] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      let cursor = 0;
      for (let i = 0; i < cellCount; i++) {
        if (!cells[i]) {
          // Prefer a different photo from cell 0 first
          const candidate =
            projectImageAssets[(i + cursor) % projectImageAssets.length];
          cursor++;
          cells[i] = {
            assetId: candidate.assetId,
            name: candidate.name,
            kenBurns: kbCycle[i % kbCycle.length],
            kenBurnsCustom: { ...DEFAULT_KEN_BURNS_CUSTOM },
            fitMode: 'cover',
          };
        }
      }
      return { ...c, collageCells: cells };
    });
  };

  const handleUploadIntoCell = async (files: FileList | File[]) => {
    const uploaded = await onUploadCollageImages(files);
    if (uploaded.length === 0) return;
    const kbCycle: CollageCell['kenBurns'][] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      let slot = activeCellIdx;
      for (const item of uploaded) {
        if (slot >= cellCount) break;
        cells[slot] = {
          assetId: item.assetId,
          name: item.name,
          kenBurns: cells[slot]?.kenBurns ?? kbCycle[slot % kbCycle.length],
          kenBurnsCustom: cells[slot]?.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
          fitMode: cells[slot]?.fitMode ?? 'cover',
        };
        slot++;
      }
      return { ...c, collageCells: cells };
    });
  };

  const cells = layout !== 'single' ? ensureCellsArray(clip, cellCount) : [];
  const activeCell = cells[activeCellIdx] ?? null;
  const gridColsClass =
    layout === 'split-h' || layout === 'split-3h'
      ? 'collage-slots-1col'
      : layout === 'grid-3x3' || layout === 'split-3v'
        ? 'collage-slots-3col'
        : layout === 'grid-1-2'
          ? 'collage-slots-1-2'
          : 'collage-slots-2col';

  return (
    <div className="inspector-section">
      <div className="field-label">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <LayoutGrid size={13} />
          畫面拼貼切割（多圖同格）
        </span>
        <span className="field-value">
          {LAYOUT_OPTIONS.find((o) => o.value === layout)?.label}
        </span>
      </div>

      <div className="collage-layout-grid">
        {LAYOUT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            id={`btn-collage-${opt.value}`}
            type="button"
            className={`collage-layout-btn ${layout === opt.value ? 'active' : ''}`}
            onClick={() => handleSelectLayout(opt.value)}
          >
            {opt.icon}
            <span className="collage-layout-name">{opt.label}</span>
            <span className="collage-layout-desc">{opt.desc}</span>
          </button>
        ))}
      </div>

      {layout !== 'single' && (
        <div className="collage-editor-box" id="panel-collage-editor">
          <input
            ref={singleCellFileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) void handleUploadIntoCell(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={batchFilesRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) void handleUploadIntoCell(e.target.files);
              e.target.value = '';
            }}
          />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              id="btn-collage-autofill"
              type="button"
              className="chip-btn"
              onClick={handleAutoFillFromProject}
              disabled={projectImageAssets.length === 0}
              title="自動用本專案其他相片填滿空白格"
            >
              <Wand2 size={11} />
              一鍵填入專案相片
            </button>
            <button
              id="btn-collage-batch-upload"
              type="button"
              className="chip-btn"
              onClick={() => batchFilesRef.current?.click()}
            >
              <ImagePlus size={11} />
              批次上傳多張相
            </button>
          </div>

          {/* Interactive visual cell selector */}
          <div className={`collage-slots-grid ${gridColsClass}`}>
            {cells.map((cell, idx) => {
              const thumb = cell?.assetId ? thumbUrls[cell.assetId] : undefined;
              return (
                <button
                  key={idx}
                  id={`btn-collage-cell-${idx}`}
                  type="button"
                  className={`collage-slot-tile ${activeCellIdx === idx ? 'active' : ''}`}
                  onClick={() => {
                    setActiveCellIdx(idx);
                    setShowPicker(false);
                  }}
                >
                  {thumb ? (
                    <img src={thumb} alt={`格 ${idx + 1}`} />
                  ) : (
                    <span className="collage-slot-empty">
                      <Plus size={14} />
                      格 {idx + 1}
                    </span>
                  )}
                  <span className="collage-slot-badge">{idx + 1}</span>
                  {cell && (
                    <span className="collage-slot-kb">{getKbShortLabel(cell.kenBurns)}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Cell Controls */}
          <div className="kb-subcard" id="panel-collage-active-cell">
            <div className="kb-subhead">
              <span>第 {activeCellIdx + 1} 格設定</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  id="btn-cell-upload"
                  type="button"
                  className="chip-btn"
                  style={{ padding: '2px 7px', fontSize: 11 }}
                  onClick={() => singleCellFileRef.current?.click()}
                >
                  <ImagePlus size={10} />
                  {activeCell ? '換相' : '上傳相'}
                </button>
                <button
                  id="btn-cell-pick-existing"
                  type="button"
                  className={`chip-btn ${showPicker ? 'active' : ''}`}
                  style={{ padding: '2px 7px', fontSize: 11 }}
                  onClick={() => setShowPicker((v) => !v)}
                >
                  從專案揀
                </button>
                {activeCell && (
                  <button
                    type="button"
                    className="chip-btn"
                    style={{ padding: '2px 6px', fontSize: 11, color: 'var(--danger)' }}
                    title="清空此格"
                    onClick={() => updateCell(activeCellIdx, () => null)}
                  >
                    <Trash2 size={10} />
                  </button>
                )}
              </div>
            </div>

            {showPicker && (
              <div className="collage-asset-picker">
                {projectImageAssets.map((a) => (
                  <button
                    key={a.assetId}
                    type="button"
                    className={`collage-asset-pick-item ${
                      activeCell?.assetId === a.assetId ? 'active' : ''
                    }`}
                    title={a.name}
                    onClick={() => {
                      updateCell(activeCellIdx, (prev) => ({
                        assetId: a.assetId,
                        name: a.name,
                        kenBurns: prev?.kenBurns ?? 'auto',
                        kenBurnsCustom: prev?.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
                        fitMode: prev?.fitMode ?? 'cover',
                      }));
                      setShowPicker(false);
                    }}
                  >
                    {thumbUrls[a.assetId] ? (
                      <img src={thumbUrls[a.assetId]} alt={a.name} />
                    ) : (
                      <span>{a.name.slice(0, 4)}</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {activeCell ? (
              <>
                <div className="field-label" style={{ marginTop: 4, marginBottom: 4 }}>
                  <span style={{ fontWeight: 500, fontSize: 11.5 }}>此格相片裁切</span>
                </div>
                <div className="option-grid-2" style={{ marginBottom: 6 }}>
                  <button
                    type="button"
                    className={`option-pill ${(activeCell.fitMode ?? 'cover') === 'cover' ? 'active' : ''}`}
                    onClick={() =>
                      updateCell(activeCellIdx, (prev) =>
                        prev ? { ...prev, fitMode: 'cover' } : prev
                      )
                    }
                  >
                    填滿格子
                  </button>
                  <button
                    type="button"
                    className={`option-pill ${activeCell.fitMode === 'contain' ? 'active' : ''}`}
                    onClick={() =>
                      updateCell(activeCellIdx, (prev) =>
                        prev ? { ...prev, fitMode: 'contain' } : prev
                      )
                    }
                  >
                    完整顯示
                  </button>
                </div>

                <div className="field-label" style={{ marginTop: 6, marginBottom: 5 }}>
                  <span style={{ fontWeight: 600, fontSize: 12 }}>
                    第 {activeCellIdx + 1} 格獨立運鏡（Ken Burns）
                  </span>
                </div>
                <KenBurnsEditor
                  idPrefix={`cell-${activeCellIdx}-kb`}
                  kenBurns={activeCell.kenBurns}
                  kenBurnsCustom={activeCell.kenBurnsCustom}
                  thumbUrl={thumbUrls[activeCell.assetId]}
                  thumbAlt={activeCell.name}
                  onChangeType={(nextType) =>
                    updateCell(activeCellIdx, (prev) =>
                      prev
                        ? {
                            ...prev,
                            kenBurns: nextType,
                            kenBurnsCustom: prev.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
                          }
                        : prev
                    )
                  }
                  onChangeCustom={(nextCustom) =>
                    updateCell(activeCellIdx, (prev) =>
                      prev ? { ...prev, kenBurns: 'custom', kenBurnsCustom: nextCustom } : prev
                    )
                  }
                  onPreviewProgress={onPreviewProgress}
                />
              </>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '6px 0' }}>
                此格尚未放入相片，請按上方「上傳相」或「從專案揀」加入。
              </div>
            )}
          </div>

          {/* Gap & Corner Radius */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div className="field-label" style={{ marginBottom: 3 }}>
                <span style={{ fontWeight: 500, fontSize: 11.5 }}>格距間隙</span>
                <span className="field-value tabular">{clip.collageGap ?? 14}px</span>
              </div>
              <input
                id="slider-collage-gap"
                type="range"
                className="range-slider"
                min={0}
                max={32}
                step={2}
                value={clip.collageGap ?? 14}
                onChange={(e) =>
                  onUpdateClip((c) => ({ ...c, collageGap: Number(e.target.value) }))
                }
              />
            </div>
            <div>
              <div className="field-label" style={{ marginBottom: 3 }}>
                <span style={{ fontWeight: 500, fontSize: 11.5 }}>相片圓角</span>
                <span className="field-value tabular">{clip.collageRadius ?? 14}px</span>
              </div>
              <input
                id="slider-collage-radius"
                type="range"
                className="range-slider"
                min={0}
                max={32}
                step={2}
                value={clip.collageRadius ?? 14}
                onChange={(e) =>
                  onUpdateClip((c) => ({ ...c, collageRadius: Number(e.target.value) }))
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
