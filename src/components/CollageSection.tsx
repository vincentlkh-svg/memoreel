import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Columns2,
  Columns3,
  Crop,
  Film,
  Grid2x2,
  Grid3x3,
  Image as ImageIcon,
  ImagePlus,
  LayoutPanelLeft,
  Move,
  Plus,
  RotateCcw,
  Rows2,
  Rows3,
  Scissors,
  SlidersHorizontal,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { BackgroundPreset, ClipItem, CollageCell, CollageLayout } from '../types';
import {
  BACKGROUND_PRESETS,
  DEFAULT_COLLAGE_PADDING,
  DEFAULT_KEN_BURNS_CUSTOM,
  getCollageCellCount,
  isCustomCropActive,
} from '../types';
import { getAsset } from '../db/storage';
import { AccordionSection } from './AccordionSection';
import { BackgroundPicker } from './BackgroundPicker';
import { KenBurnsEditor, KEN_BURNS_OPTIONS } from './KenBurnsEditor';
import { MediaCropEditor } from './MediaCropEditor';
import { NumericInput } from './NumericInput';

export interface UploadedCollageMedia {
  assetId: string;
  name: string;
  mediaType: 'image' | 'video';
  duration?: number;
}

interface CollageSectionProps {
  clip: ClipItem;
  allClips: ClipItem[];
  thumbUrls: Record<string, string>;
  onUpdateClip: (updater: (clip: ClipItem) => ClipItem) => void;
  onUploadCollageMedia: (files: FileList | File[]) => Promise<UploadedCollageMedia[]>;
  onPreviewProgress: (progress: number) => void;
  onApplyCollagePaddingToAll: (padding: number) => void;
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

const KB_CYCLE: CollageCell['kenBurns'][] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];

function pickDefaultCellKenBurns(
  prev: CollageCell | null | undefined,
  nextMediaType: 'image' | 'video',
  slotIndex: number
): CollageCell['kenBurns'] {
  if (nextMediaType === 'video') {
    return prev?.mediaType === 'video' ? prev.kenBurns : 'none';
  }
  // Photo cell: if replacing an empty cell or a video cell (whose kenBurns defaulted to 'none'),
  // always assign an active Ken Burns motion so the photo never stays frozen.
  if (!prev || prev.mediaType === 'video' || prev.kenBurns === 'none') {
    return KB_CYCLE[slotIndex % KB_CYCLE.length];
  }
  return prev.kenBurns;
}

export const CollageSection: React.FC<CollageSectionProps> = ({
  clip,
  allClips,
  thumbUrls,
  onUpdateClip,
  onUploadCollageMedia,
  onPreviewProgress,
  onApplyCollagePaddingToAll,
}) => {
  const layout: CollageLayout = clip.collageLayout ?? 'single';
  const cellCount = getCollageCellCount(layout);
  const [activeCellIdx, setActiveCellIdx] = useState(0);
  const [showPicker, setShowPicker] = useState(false);
  const [swapSourceIdx, setSwapSourceIdx] = useState<number | null>(null);
  const [dragCellIdx, setDragCellIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [resolvedDurations, setResolvedDurations] = useState<Record<string, number>>({});

  const [openCellPhotoBg, setOpenCellPhotoBg] = useState(true);
  const [openCellCrop, setOpenCellCrop] = useState(false);
  const [openCellKb, setOpenCellKb] = useState(false);
  const [openGapRadius, setOpenGapRadius] = useState(false);

  const singleCellFileRef = useRef<HTMLInputElement>(null);
  const batchFilesRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeCellIdx >= cellCount) setActiveCellIdx(0);
    setSwapSourceIdx(null);
  }, [cellCount, activeCellIdx, clip.id]);

  // All photos AND videos in this project available for 1-click collage placement
  const projectMediaAssets = React.useMemo(() => {
    const map = new Map<string, UploadedCollageMedia>();
    for (const c of allClips) {
      if (c.assetId && !map.has(c.assetId)) {
        map.set(c.assetId, {
          assetId: c.assetId,
          name: c.name,
          mediaType: c.type,
          duration: c.type === 'video' ? (c.sourceDuration ?? c.duration) : undefined,
        });
      }
      if (c.collageCells) {
        for (const cell of c.collageCells) {
          if (cell?.assetId && !map.has(cell.assetId)) {
            map.set(cell.assetId, {
              assetId: cell.assetId,
              name: cell.name ?? '拼貼素材',
              mediaType: cell.mediaType ?? 'image',
              duration: cell.mediaType === 'video' ? cell.sourceDuration : undefined,
            });
          } else if (cell?.assetId && cell.sourceDuration) {
            const existing = map.get(cell.assetId);
            if (existing && !existing.duration) {
              existing.duration = cell.sourceDuration;
            }
          }
        }
      }
    }
    return Array.from(map.values());
  }, [allClips]);

  const ensureCellsArray = (c: ClipItem, targetCount: number): Array<CollageCell | null> => {
    const hasExplicitCells = Array.isArray(c.collageCells);
    const existing = c.collageCells ? [...c.collageCells] : [];
    return Array.from({ length: targetCount }, (_, i) => {
      if (hasExplicitCells) {
        return existing[i] ?? null;
      }
      if (i === 0) {
        const vidDur = c.type === 'video' ? (c.sourceDuration ?? c.duration) : undefined;
        return {
          assetId: c.assetId,
          mediaType: c.type,
          name: c.name,
          kenBurns: c.kenBurns,
          kenBurnsCustom: c.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
          fitMode: 'cover',
          backgroundPreset: c.backgroundPreset ?? 'warm-paper',
          crop: c.crop,
          sourceDuration: vidDur,
          trimStart: c.trimStart,
          trimEnd: c.type === 'video' ? c.trimEnd : undefined,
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
        if (c.type === 'video') {
          const srcDur = c.sourceDuration ?? c.duration;
          const safeStart = Math.max(0, Math.min(c.trimStart, Math.max(0, srcDur - 0.5)));
          const safeEnd = Math.min(srcDur, Math.max(safeStart + 0.5, c.trimEnd));
          return {
            ...c,
            collageLayout: 'single',
            trimStart: Number(safeStart.toFixed(2)),
            trimEnd: Number(safeEnd.toFixed(2)),
            duration: Number(Math.max(0.5, safeEnd - safeStart).toFixed(2)),
          };
        }
        return { ...c, collageLayout: 'single' };
      }
      const nextCells = ensureCellsArray(c, nextCount);
      return {
        ...c,
        collageLayout: nextLayout,
        collageCells: nextCells,
        collagePadding: c.collagePadding ?? DEFAULT_COLLAGE_PADDING,
        collageGap: c.collageGap ?? 14,
        collageRadius: c.collageRadius ?? 14,
        backgroundPreset: c.backgroundPreset ?? 'warm-paper',
      };
    });
    setActiveCellIdx(0);
    setSwapSourceIdx(null);
  };

  const updateCell = (idx: number, updater: (cell: CollageCell | null) => CollageCell | null) => {
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      cells[idx] = updater(cells[idx]);
      return { ...c, collageCells: cells };
    });
  };

  const handleSwapCells = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= cellCount || toIdx >= cellCount) {
      return;
    }
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount).map((cell, i) => {
        if (!cell) return null;
        const isPrimaryVid = i === 0 && cell.assetId === c.assetId && c.type === 'video';
        if (isPrimaryVid) {
          return {
            ...cell,
            mediaType: 'video' as const,
            sourceDuration: cell.sourceDuration ?? c.sourceDuration ?? c.duration,
            trimStart: cell.trimStart ?? c.trimStart,
            trimEnd: cell.trimEnd ?? c.trimEnd,
            muted: c.muted,
            volume: c.volume,
          };
        }
        return {
          ...cell,
          mediaType: cell.mediaType ?? (i === 0 && cell.assetId === c.assetId ? c.type : 'image'),
        };
      });

      const tmp = cells[fromIdx];
      cells[fromIdx] = cells[toIdx];
      cells[toIdx] = tmp;

      // If the primary video landed back in cell 0, keep clip-level mute/trim synced
      const newCell0 = cells[0];
      if (newCell0 && newCell0.assetId === c.assetId && c.type === 'video') {
        return {
          ...c,
          muted: newCell0.muted ?? c.muted,
          volume: newCell0.volume ?? c.volume,
          trimStart: newCell0.trimStart ?? c.trimStart,
          trimEnd: newCell0.trimEnd ?? c.trimEnd,
          collageCells: cells,
        };
      }
      return { ...c, collageCells: cells };
    });
    setActiveCellIdx(toIdx);
    setSwapSourceIdx(null);
    setShowPicker(false);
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
            kenBurns: pickDefaultCellKenBurns(null, candidate.mediaType, i),
            kenBurnsCustom: { ...DEFAULT_KEN_BURNS_CUSTOM },
            fitMode: 'cover',
            backgroundPreset: c.backgroundPreset ?? 'warm-paper',
            sourceDuration: candidate.mediaType === 'video' ? candidate.duration : undefined,
            trimStart: 0,
            trimEnd: candidate.mediaType === 'video' ? candidate.duration : undefined,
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
    onUpdateClip((c) => {
      const cells = ensureCellsArray(c, cellCount);
      let slot = activeCellIdx;
      for (const item of uploaded) {
        if (slot >= cellCount) break;
        const prev = cells[slot];
        cells[slot] = {
          assetId: item.assetId,
          mediaType: item.mediaType,
          name: item.name,
          kenBurns: pickDefaultCellKenBurns(prev, item.mediaType, slot),
          kenBurnsCustom: prev?.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
          fitMode: prev?.fitMode ?? 'cover',
          backgroundPreset: prev?.backgroundPreset ?? c.backgroundPreset ?? 'warm-paper',
          sourceDuration: item.mediaType === 'video' ? item.duration : undefined,
          trimStart: 0,
          trimEnd: item.mediaType === 'video' ? item.duration : undefined,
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
  const isPrimaryVideoCell =
    Boolean(activeCell) &&
    activeCellIdx === 0 &&
    activeCell?.assetId === clip.assetId &&
    clip.type === 'video';

  // Lazily resolve missing original video duration from IndexedDB for legacy saved cells
  useEffect(() => {
    if (!activeCell || !activeCellIsVideo) return;
    const aid = activeCell.assetId;
    if (activeCell.sourceDuration && activeCell.sourceDuration > 0) return;
    if (isPrimaryVideoCell && (clip.sourceDuration ?? 0) > 0) return;
    if (resolvedDurations[aid]) return;

    let cancelled = false;
    void getAsset(aid).then((rec) => {
      if (cancelled || !rec?.duration || rec.duration <= 0) return;
      setResolvedDurations((prev) => ({ ...prev, [aid]: rec.duration! }));
    });
    return () => {
      cancelled = true;
    };
  }, [activeCell, activeCellIsVideo, isPrimaryVideoCell, clip.sourceDuration, resolvedDurations]);

  const activeCellSrcDur =
    activeCell && activeCellIsVideo
      ? Math.max(
          0.5,
          activeCell.sourceDuration ??
            (isPrimaryVideoCell ? clip.sourceDuration ?? clip.duration : undefined) ??
            resolvedDurations[activeCell.assetId] ??
            projectMediaAssets.find((a) => a.assetId === activeCell.assetId)?.duration ??
            Math.max(clip.duration, 5)
        )
      : 0;

  const activeCellTrimStart =
    activeCell && activeCellIsVideo
      ? Math.min(
          Math.max(0, activeCell.trimStart ?? (isPrimaryVideoCell ? clip.trimStart : 0)),
          Math.max(0, activeCellSrcDur - 0.5)
        )
      : 0;

  const activeCellTrimEnd =
    activeCell && activeCellIsVideo
      ? Math.min(
          activeCellSrcDur,
          Math.max(
            activeCellTrimStart + 0.5,
            activeCell.trimEnd ?? (isPrimaryVideoCell ? clip.trimEnd : activeCellSrcDur)
          )
        )
      : 0;

  const activeCellTrimmedDur =
    activeCell && activeCellIsVideo
      ? Math.max(0.5, Number((activeCellTrimEnd - activeCellTrimStart).toFixed(2)))
      : 0;

  const isCellTrimmed =
    activeCellIsVideo &&
    (activeCellTrimStart > 0.05 || activeCellTrimEnd < activeCellSrcDur - 0.05);

  const updateActiveCellTrim = (nextStart: number, nextEnd: number) => {
    const cleanStart = Number(Math.max(0, Math.min(nextStart, activeCellSrcDur - 0.5)).toFixed(2));
    const cleanEnd = Number(
      Math.min(activeCellSrcDur, Math.max(cleanStart + 0.5, nextEnd)).toFixed(2)
    );
    onUpdateClip((c) => {
      const nextCells = ensureCellsArray(c, cellCount);
      const cur = nextCells[activeCellIdx];
      if (!cur) return c;
      nextCells[activeCellIdx] = {
        ...cur,
        sourceDuration: activeCellSrcDur,
        trimStart: cleanStart,
        trimEnd: cleanEnd,
      };
      if (isPrimaryVideoCell) {
        return {
          ...c,
          trimStart: cleanStart,
          trimEnd: cleanEnd,
          collageCells: nextCells,
        };
      }
      return { ...c, collageCells: nextCells };
    });
  };

  const handleMatchClipDurationToCell = () => {
    if (!activeCellIsVideo) return;
    const targetDur = Math.max(0.5, Math.min(600, Number(activeCellTrimmedDur.toFixed(1))));
    onUpdateClip((c) => ({
      ...c,
      duration: targetDur,
      trimEnd: c.type === 'image' ? targetDur : c.trimEnd,
      collageAutoDuration: false,
    }));
  };

  const activeCellMuted = isPrimaryVideoCell ? clip.muted : activeCell?.muted !== false;
  const activeCellVolume = isPrimaryVideoCell ? clip.volume : activeCell?.volume ?? 0.8;

  const handleToggleCellMute = () => {
    onUpdateClip((c) => {
      const nextMuted = !activeCellMuted;
      const nextCells = ensureCellsArray(c, cellCount);
      if (nextCells[activeCellIdx]) {
        nextCells[activeCellIdx] = { ...nextCells[activeCellIdx]!, muted: nextMuted };
      }
      return isPrimaryVideoCell
        ? { ...c, muted: nextMuted, collageCells: nextCells }
        : { ...c, collageCells: nextCells };
    });
  };

  const handleChangeCellVolume = (nextVol: number) => {
    onUpdateClip((c) => {
      const nextCells = ensureCellsArray(c, cellCount);
      if (nextCells[activeCellIdx]) {
        nextCells[activeCellIdx] = { ...nextCells[activeCellIdx]!, volume: nextVol };
      }
      return isPrimaryVideoCell
        ? { ...c, volume: nextVol, collageCells: nextCells }
        : { ...c, collageCells: nextCells };
    });
  };

  const activeCellFit =
    activeCell?.fitMode === 'contain' ? 'frame' : activeCell?.fitMode ?? 'cover';
  const activeCellBg: BackgroundPreset =
    activeCell?.backgroundPreset ?? clip.backgroundPreset ?? 'warm-paper';

  const cellFitSummary = !activeCell
    ? '未放素材'
    : activeCellIsVideo
      ? `${isCellTrimmed ? `${activeCellTrimStart.toFixed(1)}–${activeCellTrimEnd.toFixed(1)}s` : `${activeCellTrimmedDur.toFixed(1)}s`} · ${
          activeCellFit === 'cover' ? '填滿' : activeCellFit === 'blur' ? '模糊' : getBgLabel(activeCellBg)
        }`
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
            <button
              id="btn-collage-swap-mode"
              type="button"
              className={`chip-btn ${swapSourceIdx !== null ? 'active' : ''}`}
              title="點擊兩格即可互換照片／影片位置（亦可直接拖曳格子互換）"
              onClick={() =>
                setSwapSourceIdx((prev) => (prev === null ? activeCellIdx : null))
              }
            >
              <ArrowLeftRight size={11} />
              {swapSourceIdx !== null ? '取消互換' : '互換格子位置'}
            </button>
          </div>

          {swapSourceIdx !== null ? (
            <div className="collage-swap-banner" id="panel-collage-swap-banner">
              <span>請點選另一格，與「第 {swapSourceIdx + 1} 格」互換位置</span>
              <button
                type="button"
                className="chip-btn"
                style={{ padding: '2px 7px', fontSize: 10.5 }}
                onClick={() => setSwapSourceIdx(null)}
              >
                取消
              </button>
            </div>
          ) : (
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              提示：可直接拖曳下方格子，或按「互換格子位置」對調擺位
            </div>
          )}

          <div className={`collage-slots-grid ${gridColsClass}`}>
            {cells.map((cell, idx) => {
              const thumb = cell?.assetId ? thumbUrls[cell.assetId] : undefined;
              const isVid =
                cell?.mediaType === 'video' ||
                (idx === 0 && cell?.assetId === clip.assetId && clip.type === 'video');
              const isSwapSource = swapSourceIdx === idx;
              const isSwapTarget = swapSourceIdx !== null && swapSourceIdx !== idx;
              const isDropTarget = dragCellIdx !== null && dragOverIdx === idx && dragCellIdx !== idx;
              return (
                <button
                  key={idx}
                  id={`btn-collage-cell-${idx}`}
                  type="button"
                  draggable
                  className={`collage-slot-tile ${
                    activeCellIdx === idx && swapSourceIdx === null ? 'active' : ''
                  } ${isSwapSource ? 'swap-source' : ''} ${
                    isSwapTarget ? 'swap-target' : ''
                  } ${isDropTarget ? 'drop-target' : ''}`}
                  title={
                    isSwapTarget
                      ? `點選與第 ${swapSourceIdx! + 1} 格互換位置`
                      : `格 ${idx + 1}（可拖曳至其他格互換擺位）`
                  }
                  onDragStart={(e) => {
                    setDragCellIdx(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const fromIdx =
                      dragCellIdx !== null ? dragCellIdx : Number(e.dataTransfer.getData('text/plain'));
                    if (Number.isInteger(fromIdx) && fromIdx !== idx) {
                      handleSwapCells(fromIdx, idx);
                    }
                    setDragCellIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragCellIdx(null);
                    setDragOverIdx(null);
                  }}
                  onClick={() => {
                    if (swapSourceIdx !== null) {
                      if (swapSourceIdx === idx) {
                        setSwapSourceIdx(null);
                      } else {
                        handleSwapCells(swapSourceIdx, idx);
                      }
                      return;
                    }
                    setActiveCellIdx(idx);
                    setShowPicker(false);
                  }}
                >
                  {thumb ? (
                    <img src={thumb} alt={`格 ${idx + 1}`} draggable={false} />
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

          {/* Sub-Accordion 1: Active Cell Media, Video Trim & Audio, & Background */}
          <AccordionSection
            id="acc-collage-cell-bg"
            variant="sub"
            title={`第 ${activeCellIdx + 1} 格・素材${activeCellIsVideo ? '、裁剪' : ''}與背景`}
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
              <button
                id="btn-cell-swap"
                type="button"
                className={`chip-btn ${swapSourceIdx === activeCellIdx ? 'active' : ''}`}
                title="與其他分割格互換位置"
                onClick={() =>
                  setSwapSourceIdx((prev) => (prev === activeCellIdx ? null : activeCellIdx))
                }
              >
                <ArrowLeftRight size={11} />
                互換位置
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
                      updateCell(activeCellIdx, (prev) => {
                        const sameAsset = prev?.assetId === a.assetId;
                        return {
                          assetId: a.assetId,
                          mediaType: a.mediaType,
                          name: a.name,
                          kenBurns: pickDefaultCellKenBurns(prev, a.mediaType, activeCellIdx),
                          kenBurnsCustom: prev?.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
                          fitMode: prev?.fitMode ?? 'cover',
                          backgroundPreset:
                            prev?.backgroundPreset ?? clip.backgroundPreset ?? 'warm-paper',
                          sourceDuration:
                            a.mediaType === 'video'
                              ? (a.duration ?? (sameAsset ? prev?.sourceDuration : undefined))
                              : undefined,
                          trimStart: sameAsset ? (prev?.trimStart ?? 0) : 0,
                          trimEnd:
                            a.mediaType === 'video'
                              ? sameAsset
                                ? (prev?.trimEnd ?? a.duration)
                                : a.duration
                              : undefined,
                          muted: prev?.muted ?? true,
                          volume: prev?.volume ?? 0.8,
                        };
                      });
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
                {activeCellIsVideo && (
                  <div
                    id="panel-cell-video-controls"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--bg-app)',
                      border: '1px solid var(--border-subtle)',
                      marginBottom: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {/* Video Trim In / Out */}
                    <div>
                      <div className="field-label" style={{ marginBottom: 4 }}>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <Scissors size={12} style={{ color: 'var(--accent)' }} />
                          此格影片裁剪
                        </span>
                        <span className="field-value tabular" style={{ fontSize: 11 }}>
                          已選 {activeCellTrimmedDur.toFixed(1)}s / 原片 {activeCellSrcDur.toFixed(1)}s
                        </span>
                      </div>

                      <div className="field-label" style={{ marginBottom: 2 }}>
                        <span style={{ fontSize: 11, fontWeight: 500 }}>裁剪起點（Trim In）</span>
                        <NumericInput
                          id="input-cell-trim-start"
                          value={activeCellTrimStart}
                          min={0}
                          max={Math.max(0, Number((activeCellTrimEnd - 0.5).toFixed(2)))}
                          step={0.1}
                          decimals={1}
                          unit="s"
                          width={50}
                          ariaLabel="此格影片裁剪起點秒數"
                          onCommit={(nextStart) => {
                            updateActiveCellTrim(nextStart, activeCellTrimEnd);
                            onPreviewProgress(0.005);
                          }}
                        />
                      </div>
                      <input
                        id="slider-cell-trim-start"
                        type="range"
                        className="range-slider"
                        min={0}
                        max={Math.max(0, Number((activeCellTrimEnd - 0.5).toFixed(2)))}
                        step={0.1}
                        value={activeCellTrimStart}
                        onChange={(e) => {
                          const nextStart = Number(e.target.value);
                          updateActiveCellTrim(nextStart, activeCellTrimEnd);
                          onPreviewProgress(0.005);
                        }}
                      />

                      <div className="field-label" style={{ marginTop: 6, marginBottom: 2 }}>
                        <span style={{ fontSize: 11, fontWeight: 500 }}>裁剪終點（Trim Out）</span>
                        <NumericInput
                          id="input-cell-trim-end"
                          value={activeCellTrimEnd}
                          min={Math.min(
                            activeCellSrcDur,
                            Number((activeCellTrimStart + 0.5).toFixed(2))
                          )}
                          max={activeCellSrcDur}
                          step={0.1}
                          decimals={1}
                          unit="s"
                          width={50}
                          ariaLabel="此格影片裁剪終點秒數"
                          onCommit={(nextEnd) => {
                            updateActiveCellTrim(activeCellTrimStart, nextEnd);
                            const span = Math.max(0.1, nextEnd - activeCellTrimStart - 0.06);
                            const prog = Math.min(0.89, Math.max(0.01, span / Math.max(0.5, clip.duration)));
                            onPreviewProgress(prog);
                          }}
                        />
                      </div>
                      <input
                        id="slider-cell-trim-end"
                        type="range"
                        className="range-slider"
                        min={Math.min(
                          activeCellSrcDur,
                          Number((activeCellTrimStart + 0.5).toFixed(2))
                        )}
                        max={activeCellSrcDur}
                        step={0.1}
                        value={activeCellTrimEnd}
                        onChange={(e) => {
                          const nextEnd = Number(e.target.value);
                          updateActiveCellTrim(activeCellTrimStart, nextEnd);
                          const span = Math.max(0.1, nextEnd - activeCellTrimStart - 0.06);
                          const prog = Math.min(0.89, Math.max(0.01, span / Math.max(0.5, clip.duration)));
                          onPreviewProgress(prog);
                        }}
                      />

                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 7 }}>
                        <button
                          id="btn-cell-match-duration"
                          type="button"
                          className="chip-btn"
                          onClick={handleMatchClipDurationToCell}
                          title="將整個拼貼片段的播放總長度設為此格裁剪後的長度"
                        >
                          <Clock size={11} />
                          套用為本片段總長（{activeCellTrimmedDur.toFixed(1)}s）
                        </button>
                        {isCellTrimmed && (
                          <button
                            id="btn-cell-reset-trim"
                            type="button"
                            className="chip-btn"
                            onClick={() => updateActiveCellTrim(0, activeCellSrcDur)}
                            title="恢復原片完整長度"
                          >
                            <RotateCcw size={11} />
                            重設裁剪
                          </button>
                        )}
                      </div>

                      {clip.duration > activeCellTrimmedDur + 0.15 && (
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 5, lineHeight: 1.4 }}>
                          裁剪長度短於本片段總長（{clip.duration.toFixed(1)}s），播放與匯出時會於所選區間內無縫循環。
                        </div>
                      )}
                    </div>

                    {/* Video Audio Controls */}
                    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 7 }}>
                      <div className="toggle-row" style={{ padding: 0 }}>
                        <span
                          style={{
                            fontSize: 12,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          {activeCellMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                          此格影片原聲
                        </span>
                        <button
                          id="toggle-cell-video-audio"
                          type="button"
                          className={`switch ${!activeCellMuted ? 'on' : ''}`}
                          onClick={handleToggleCellMute}
                        />
                      </div>
                      {!activeCellMuted && (
                        <div style={{ marginTop: 6 }}>
                          <div className="field-label" style={{ marginBottom: 2 }}>
                            <span style={{ fontSize: 11, fontWeight: 500 }}>原聲音量</span>
                            <span className="field-value tabular">
                              {Math.round(activeCellVolume * 100)}%
                            </span>
                          </div>
                          <input
                            id="slider-cell-video-volume"
                            type="range"
                            className="range-slider"
                            min={0}
                            max={1}
                            step={0.05}
                            value={activeCellVolume}
                            onChange={(e) => handleChangeCellVolume(Number(e.target.value))}
                          />
                        </div>
                      )}
                    </div>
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

          {/* Sub-Accordion 2: Active Cell Crop Aspect & Region */}
          {activeCell && (
            <AccordionSection
              id="acc-collage-cell-crop"
              variant="sub"
              title={`第 ${activeCellIdx + 1} 格・比例裁切與取景`}
              icon={<Crop size={13} />}
              summary={
                !activeCell.crop || !isCustomCropActive(activeCell.crop)
                  ? '全張'
                  : `${activeCell.crop.aspect === 'original' ? '原比例' : activeCell.crop.aspect}${
                      activeCell.crop.zoom > 1.02 ? ` · ${activeCell.crop.zoom.toFixed(1)}x` : ''
                    }`
              }
              isOpen={openCellCrop}
              onToggle={() => setOpenCellCrop((v) => !v)}
            >
              <MediaCropEditor
                idPrefix={`cell-${activeCellIdx}-crop`}
                crop={activeCell.crop}
                fitMode={activeCellFit}
                thumbUrl={thumbUrls[activeCell.assetId]}
                thumbAlt={activeCell.name}
                onChange={(nextCrop) =>
                  updateCell(activeCellIdx, (prev) =>
                    prev ? { ...prev, crop: nextCrop } : prev
                  )
                }
              />
            </AccordionSection>
          )}

          {/* Sub-Accordion 3: Active Cell Independent Ken Burns */}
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

          {/* Sub-Accordion 3: Outer Margin, Gap & Corner Radius */}
          <AccordionSection
            id="acc-collage-gap-radius"
            variant="sub"
            title="邊界與間距"
            icon={<SlidersHorizontal size={13} />}
            summary={`留白 ${clip.collagePadding ?? DEFAULT_COLLAGE_PADDING} · 間隙 ${clip.collageGap ?? 14} · 圓角 ${clip.collageRadius ?? 14}`}
            isOpen={openGapRadius}
            onToggle={() => setOpenGapRadius((v) => !v)}
          >
            <div style={{ marginBottom: 12 }}>
              <div className="field-label" style={{ marginBottom: 4 }}>
                <span style={{ fontWeight: 500, fontSize: 11.5 }}>外框留白（上下左右邊界）</span>
                <NumericInput
                  id="input-collage-padding"
                  value={clip.collagePadding ?? DEFAULT_COLLAGE_PADDING}
                  min={0}
                  max={140}
                  step={2}
                  decimals={0}
                  unit="px"
                  width={44}
                  ariaLabel="拼貼外框留白邊界"
                  onCommit={(val) => onUpdateClip((c) => ({ ...c, collagePadding: val }))}
                />
              </div>
              <input
                id="slider-collage-padding"
                type="range"
                className="range-slider"
                min={0}
                max={140}
                step={2}
                value={clip.collagePadding ?? DEFAULT_COLLAGE_PADDING}
                onChange={(e) =>
                  onUpdateClip((c) => ({ ...c, collagePadding: Number(e.target.value) }))
                }
              />
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
                {[
                  { label: '無留白 0', value: 0 },
                  { label: `預設 ${DEFAULT_COLLAGE_PADDING}`, value: DEFAULT_COLLAGE_PADDING },
                  { label: '寬邊 88', value: 88 },
                ].map((preset) => {
                  const curPad = clip.collagePadding ?? DEFAULT_COLLAGE_PADDING;
                  const active = curPad === preset.value;
                  return (
                    <button
                      key={preset.value}
                      id={`btn-collage-pad-${preset.value}`}
                      type="button"
                      className={`chip-btn ${active ? 'active' : ''}`}
                      onClick={() =>
                        onUpdateClip((c) => ({ ...c, collagePadding: preset.value }))
                      }
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              {allClips.length > 1 && (
                <button
                  id="btn-collage-pad-apply-all"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%', marginTop: 7, fontSize: 11.5, height: 30 }}
                  onClick={() =>
                    onApplyCollagePaddingToAll(clip.collagePadding ?? DEFAULT_COLLAGE_PADDING)
                  }
                  title="將目前四邊留白數值一併套用到本專案所有頁面"
                >
                  一併套用到所有頁面（{clip.collagePadding ?? DEFAULT_COLLAGE_PADDING}px）
                </button>
              )}
            </div>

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
