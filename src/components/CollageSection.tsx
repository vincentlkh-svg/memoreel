import React, { useEffect, useRef, useState } from 'react';
import {
  Columns2,
  Columns3,
  Film,
  Grid2x2,
  Grid3x3,
  Image as ImageIcon,
  ImagePlus,
  LayoutPanelLeft,
  Move,
  Plus,
  Rows2,
  Rows3,
  SlidersHorizontal,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { BackgroundPreset, ClipItem, CollageCell, CollageLayout } from '../types';
import { BACKGROUND_PRESETS, DEFAULT_KEN_BURNS_CUSTOM, getCollageCellCount } from '../types';
import { AccordionSection } from './AccordionSection';
import { BackgroundPicker } from './BackgroundPicker';
import { KenBurnsEditor, KEN_BURNS_OPTIONS } from './KenBurnsEditor';

export interface UploadedCollageMedia {
  assetId: string;
  name: string;
  mediaType: 'image' | 'video';
}

interface CollageSectionProps {
  clip: ClipItem;
  allClips: ClipItem[];
  thumbUrls: Record<string, string>;
  onUpdateClip: (updater: (clip: ClipItem) => ClipItem) => void;
  onUploadCollageMedia: (files: FileList | File[]) => Promise<UploadedCollageMedia[]>;
  onPreviewProgress: (progress: number) => void;
}

export const COLLAGE_LAYOUT_OPTIONS: Array<{
  value: CollageLayout;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  { value: 'single', label: '單格', desc: '1 格', icon: <Square size={14} /> },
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

function getBgLabel(preset?: BackgroundPreset): string {
  return BACKGROUND_PRESETS.find((b) => b.id === (preset ?? 'warm-paper'))?.label ?? '米白相紙';
}

export const CollageSection: React.FC<CollageSectionProps> = ({
  clip,
  allClips,
  thumbUrls,
  onUpdateClip,
  onUploadCollageMedia,
  onPreviewProgress,
}) => {
  const layout: CollageLayout = clip.collageLayout ?? 'single';
  const cellCount = getCollageCellCount(layout);
  const [activeCellIdx, setActiveCellIdx] = useState(0);
  const [showPicker, setShowPicker] = useState(false);

  const [openCellPhotoBg, setOpenCellPhotoBg] = useState(true);
  const [openCellKb, setOpenCellKb] = useState(false);
  const [openGapRadius, setOpenGapRadius] = useState(false);

  const singleCellFileRef = useRef<HTMLInputElement>(null);
  const batchFilesRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeCellIdx >= cellCount) setActiveCellIdx(0);
  }, [cellCount, activeCellIdx]);

  // All photos AND videos in this project available for 1-click collage placement
  const projectMediaAssets = React.useMemo(() => {
    const map = new Map<string, UploadedCollageMedia>();
    for (const c of allClips) {
      if (c.assetId && !map.has(c.assetId)) {
        map.set(c.assetId, { assetId: c.assetId, name: c.name, mediaType: c.type });
      }
      if (c.collageCells) {
        for (const cell of c.collageCells) {
          if (cell?.assetId && !map.has(cell.assetId)) {
            map.set(cell.assetId, {
              assetId: cell.assetId,
              name: cell.name ?? '拼貼素材',
              mediaType: cell.mediaType ?? 'image',
            });
          }
        }
      }
    }
    return Array.from(map.values());
  }, [allClips]);

  const ensureCellsArray = (c: ClipItem, targetCount: number): Array<CollageCell | null> => {
    const existing = c.collageCells ? [...c.collageCells] : [];
    return Array.from({ length: targetCount }, (_, i) => {
      if (existing[i]) return existing[i];
      if (i === 0) {
        return {
          assetId: c.assetId,
          mediaType: c.type,
          name: c.name,
          kenBurns: c.kenBurns,
          kenBurnsCustom: c.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
          fitMode: 'cover',
          backgroundPreset: c.backgroundPreset ?? 'warm-paper',
          trimStart: c.trimStart,
          muted: c.muted,
          volume: c.volume,
        };
      }
      return null;
    });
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

  const applyBgToAllCells = (preset: BackgroundPreset) => {
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      const next = cells.map((cell) =>
        cell ? { ...cell, fitMode: 'frame' as const, backgroundPreset: preset } : null
      );
      return { ...c, collageCells: next };
    });
  };

  const handleAutoFillFromProject = () => {
    if (projectMediaAssets.length === 0) return;
    const kbCycle: CollageCell['kenBurns'][] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      let cursor = 0;
      for (let i = 0; i < cellCount; i++) {
        if (!cells[i]) {
          const candidate = projectMediaAssets[(i + cursor) % projectMediaAssets.length];
          cursor++;
          cells[i] = {
            assetId: candidate.assetId,
            mediaType: candidate.mediaType,
            name: candidate.name,
            kenBurns: candidate.mediaType === 'video' ? 'none' : kbCycle[i % kbCycle.length],
            kenBurnsCustom: { ...DEFAULT_KEN_BURNS_CUSTOM },
            fitMode: 'cover',
            backgroundPreset: c.backgroundPreset ?? 'warm-paper',
            trimStart: 0,
            muted: true,
            volume: 0.8,
          };
        }
      }
      return { ...c, collageCells: cells };
    });
  };

  const handleUploadIntoCell = async (files: FileList | File[]) => {
    const uploaded = await onUploadCollageMedia(files);
    if (uploaded.length === 0) return;
    const kbCycle: CollageCell['kenBurns'][] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      let slot = activeCellIdx;
      for (const item of uploaded) {
        if (slot >= cellCount) break;
        cells[slot] = {
          assetId: item.assetId,
          mediaType: item.mediaType,
          name: item.name,
          kenBurns:
            cells[slot]?.kenBurns ??
            (item.mediaType === 'video' ? 'none' : kbCycle[slot % kbCycle.length]),
          kenBurnsCustom: cells[slot]?.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
          fitMode: cells[slot]?.fitMode ?? 'cover',
          backgroundPreset: cells[slot]?.backgroundPreset ?? c.backgroundPreset ?? 'warm-paper',
          trimStart: 0,
          muted: slot === 0 && item.mediaType === 'video' ? false : true,
          volume: 0.8,
        };
        slot++;
      }
      return { ...c, collageCells: cells };
    });
  };

  const cells = layout !== 'single' ? ensureCellsArray(clip, cellCount) : [];
  const activeCell = cells[activeCellIdx] ?? null;
  const activeCellIsVideo =
    activeCell?.mediaType === 'video' ||
    (activeCellIdx === 0 && activeCell?.assetId === clip.assetId && clip.type === 'video');
  const activeCellFit =
    activeCell?.fitMode === 'contain' ? 'frame' : activeCell?.fitMode ?? 'cover';
  const activeCellBg: BackgroundPreset =
    activeCell?.backgroundPreset ?? clip.backgroundPreset ?? 'warm-paper';

  const cellFitSummary = !activeCell
    ? '未放素材'
    : activeCellFit === 'cover'
      ? '填滿格子'
      : activeCellFit === 'blur'
        ? '原圖模糊'
        : `預設背景 · ${getBgLabel(activeCellBg)}`;

  const gridColsClass =
    layout === 'split-h' || layout === 'split-3h'
      ? 'collage-slots-1col'
      : layout === 'grid-3x3' || layout === 'split-3v'
        ? 'collage-slots-3col'
        : layout === 'grid-1-2'
          ? 'collage-slots-1-2'
          : 'collage-slots-2col';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Layout Picker */}
      <div className="collage-layout-grid">
        {COLLAGE_LAYOUT_OPTIONS.map((opt) => (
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
            accept="image/*,video/*"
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
            accept="image/*,video/*"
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
              disabled={projectMediaAssets.length === 0}
              title="自動用本專案其他相片或影片填滿空白格"
            >
              <Wand2 size={11} />
              一鍵填入專案素材
            </button>
            <button
              id="btn-collage-batch-upload"
              type="button"
              className="chip-btn"
              onClick={() => batchFilesRef.current?.click()}
            >
              <ImagePlus size={11} />
              批次上傳相／片
            </button>
          </div>

          <div className={`collage-slots-grid ${gridColsClass}`}>
            {cells.map((cell, idx) => {
              const thumb = cell?.assetId ? thumbUrls[cell.assetId] : undefined;
              const isVid =
                cell?.mediaType === 'video' ||
                (idx === 0 && cell?.assetId === clip.assetId && clip.type === 'video');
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
                      {isVid ? <Film size={14} /> : <Plus size={14} />}
                      格 {idx + 1}
                    </span>
                  )}
                  <span className="collage-slot-badge">{idx + 1}</span>
                  {cell && (
                    <span className="collage-slot-kb">
                      {isVid ? '片·' : ''}
                      {getKbShortLabel(cell.kenBurns)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sub-Accordion 1: Active Cell Media, Audio (if video) & Background */}
          <AccordionSection
            id="acc-collage-cell-bg"
            variant="sub"
            title={`第 ${activeCellIdx + 1} 格・素材與背景`}
            icon={activeCellIsVideo ? <Film size={13} /> : <ImageIcon size={13} />}
            summary={cellFitSummary}
            isOpen={openCellPhotoBg}
            onToggle={() => setOpenCellPhotoBg((v) => !v)}
          >
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 8 }}>
              <button
                id="btn-cell-upload"
                type="button"
                className="chip-btn"
                onClick={() => singleCellFileRef.current?.click()}
              >
                <ImagePlus size={11} />
                {activeCell ? '換相／片' : '上傳相／片'}
              </button>
              <button
                id="btn-cell-pick-existing"
                type="button"
                className={`chip-btn ${showPicker ? 'active' : ''}`}
                onClick={() => setShowPicker((v) => !v)}
              >
                從專案揀選
              </button>
              {activeCell && (
                <button
                  type="button"
                  className="chip-btn"
                  style={{ color: 'var(--danger)' }}
                  title="清空此格"
                  onClick={() => updateCell(activeCellIdx, () => null)}
                >
                  <Trash2 size={11} />
                  清空
                </button>
              )}
            </div>

            {showPicker && (
              <div className="collage-asset-picker" style={{ marginBottom: 8 }}>
                {projectMediaAssets.map((a) => (
                  <button
                    key={a.assetId}
                    type="button"
                    className={`collage-asset-pick-item ${
                      activeCell?.assetId === a.assetId ? 'active' : ''
                    }`}
                    title={`${a.name}${a.mediaType === 'video' ? ' (影片)' : ''}`}
                    style={{ position: 'relative' }}
                    onClick={() => {
                      updateCell(activeCellIdx, (prev) => ({
                        assetId: a.assetId,
                        mediaType: a.mediaType,
                        name: a.name,
                        kenBurns:
                          prev?.kenBurns ?? (a.mediaType === 'video' ? 'none' : 'auto'),
                        kenBurnsCustom: prev?.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
                        fitMode: prev?.fitMode ?? 'cover',
                        backgroundPreset:
                          prev?.backgroundPreset ?? clip.backgroundPreset ?? 'warm-paper',
                        trimStart: prev?.trimStart ?? 0,
                        muted: prev?.muted ?? true,
                        volume: prev?.volume ?? 0.8,
                      }));
                      setShowPicker(false);
                    }}
                  >
                    {thumbUrls[a.assetId] ? (
                      <img src={thumbUrls[a.assetId]} alt={a.name} />
                    ) : (
                      <span>{a.name.slice(0, 4)}</span>
                    )}
                    {a.mediaType === 'video' && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 2,
                          right: 2,
                          background: 'rgba(15,23,42,0.75)',
                          color: '#fff',
                          fontSize: 9,
                          padding: '0 3px',
                          borderRadius: 3,
                        }}
                      >
                        片
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {activeCell ? (
              <>
                {activeCellIsVideo && !(activeCellIdx === 0 && activeCell.assetId === clip.assetId && clip.type === 'video') && (
                  <div
                    style={{
                      padding: '6px 8px',
                      borderRadius: 8,
                      background: 'var(--bg-app)',
                      marginBottom: 8,
                    }}
                  >
                    <div className="toggle-row" style={{ padding: 0 }}>
                      <span style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {activeCell.muted !== false ? <VolumeX size={13} /> : <Volume2 size={13} />}
                        此格影片原聲
                      </span>
                      <button
                        type="button"
                        className={`switch ${activeCell.muted === false ? 'on' : ''}`}
                        onClick={() =>
                          updateCell(activeCellIdx, (prev) =>
                            prev ? { ...prev, muted: prev.muted === false ? true : false } : prev
                          )
                        }
                      />
                    </div>
                    {activeCell.muted === false && (
                      <div style={{ marginTop: 6 }}>
                        <div className="field-label" style={{ marginBottom: 2 }}>
                          <span style={{ fontSize: 11, fontWeight: 500 }}>原聲音量</span>
                          <span className="field-value tabular">
                            {Math.round((activeCell.volume ?? 0.8) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          className="range-slider"
                          min={0}
                          max={1}
                          step={0.05}
                          value={activeCell.volume ?? 0.8}
                          onChange={(e) =>
                            updateCell(activeCellIdx, (prev) =>
                              prev ? { ...prev, volume: Number(e.target.value) } : prev
                            )
                          }
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="field-label" style={{ marginBottom: 5 }}>
                  <span style={{ fontWeight: 500, fontSize: 11.5 }}>此格適配與背景</span>
                </div>
                <div className="option-grid-3" style={{ marginBottom: 8 }}>
                  <button
                    id="btn-cell-fit-cover"
                    type="button"
                    className={`option-pill ${activeCellFit === 'cover' ? 'active' : ''}`}
                    onClick={() =>
                      updateCell(activeCellIdx, (prev) =>
                        prev ? { ...prev, fitMode: 'cover' } : prev
                      )
                    }
                  >
                    填滿格子
                  </button>
                  <button
                    id="btn-cell-fit-blur"
                    type="button"
                    className={`option-pill ${activeCellFit === 'blur' ? 'active' : ''}`}
                    onClick={() =>
                      updateCell(activeCellIdx, (prev) =>
                        prev ? { ...prev, fitMode: 'blur' } : prev
                      )
                    }
                  >
                    原圖模糊
                  </button>
                  <button
                    id="btn-cell-fit-frame"
                    type="button"
                    className={`option-pill ${activeCellFit === 'frame' ? 'active' : ''}`}
                    onClick={() =>
                      updateCell(activeCellIdx, (prev) =>
                        prev
                          ? {
                              ...prev,
                              fitMode: 'frame',
                              backgroundPreset:
                                prev.backgroundPreset ?? clip.backgroundPreset ?? 'warm-paper',
                            }
                          : prev
                      )
                    }
                  >
                    預設背景
                  </button>
                </div>

                {activeCellFit === 'frame' && (
                  <BackgroundPicker
                    idPrefix="cell-bg"
                    value={activeCellBg}
                    title={`第 ${activeCellIdx + 1} 格底圖樣式`}
                    applyAllLabel="套用到全部子格"
                    onChange={(preset) =>
                      updateCell(activeCellIdx, (prev) =>
                        prev ? { ...prev, fitMode: 'frame', backgroundPreset: preset } : prev
                      )
                    }
                    onApplyAll={applyBgToAllCells}
                  />
                )}
              </>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                此格尚未放入相片或影片，請按上方「上傳相／片」或「從專案揀選」。
              </div>
            )}
          </AccordionSection>

          {/* Sub-Accordion 2: Active Cell Independent Ken Burns */}
          {activeCell && (
            <AccordionSection
              id="acc-collage-cell-kb"
              variant="sub"
              title={`第 ${activeCellIdx + 1} 格・獨立運鏡`}
              icon={<Move size={13} />}
              summary={getKbShortLabel(activeCell.kenBurns)}
              isOpen={openCellKb}
              onToggle={() => setOpenCellKb((v) => !v)}
            >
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
            </AccordionSection>
          )}

          {/* Sub-Accordion 3: Gap & Corner Radius */}
          <AccordionSection
            id="acc-collage-gap-radius"
            variant="sub"
            title="格距間隙與圓角"
            icon={<SlidersHorizontal size={13} />}
            summary={`間隙 ${clip.collageGap ?? 14} · 圓角 ${clip.collageRadius ?? 14}`}
            isOpen={openGapRadius}
            onToggle={() => setOpenGapRadius((v) => !v)}
          >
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
                  <span style={{ fontWeight: 500, fontSize: 11.5 }}>格子圓角</span>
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
          </AccordionSection>
        </div>
      )}
    </div>
  );
};
