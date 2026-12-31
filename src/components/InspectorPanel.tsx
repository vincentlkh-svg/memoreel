import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Copy,
  Crop,
  Film,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  LayoutGrid,
  MapPin,
  Music,
  Palette,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AudioTrackConfig,
  BackgroundPreset,
  ClipItem,
  ColorFilter,
  FitMode,
  SelectionTarget,
  TransitionType,
} from '../types';
import {
  BACKGROUND_PRESETS,
  computeLongestCollageVideoDuration,
  DEFAULT_KEN_BURNS_CUSTOM,
  getActiveCaptionCount,
  getClipDisplayLabel,
  isCustomCropActive,
} from '../types';
import { getAsset } from '../db/storage';
import { formatDateShort } from '../utils/format';
import { reverseGeocodeOnline } from '../utils/location';
import { AccordionSection } from './AccordionSection';
import { BackgroundPicker } from './BackgroundPicker';
import { CaptionEditorSection } from './CaptionEditorSection';
import {
  COLLAGE_LAYOUT_OPTIONS,
  CollageSection,
  type UploadedCollageMedia,
} from './CollageSection';
import { KenBurnsEditor } from './KenBurnsEditor';
import { MediaCropEditor } from './MediaCropEditor';
import { NumericInput } from './NumericInput';

interface InspectorPanelProps {
  selection: SelectionTarget;
  clips: ClipItem[];
  thumbUrls: Record<string, string>;
  audioTrack: AudioTrackConfig | null;
  globalFilter: ColorFilter;
  onUpdateClip: (clipId: string, updater: (clip: ClipItem) => ClipItem) => void;
  onDuplicateClip: (clipId: string) => void;
  onMoveClip: (clipId: string, delta: -1 | 1) => void;
  onDeleteClip: (clipId: string) => void;
  onReplaceClipMediaFromFile: (clipId: string, file: File) => void;
  onReplaceClipMediaFromExisting: (clipId: string, assetId: string) => void;
  onInsertMediaAt: (index: number) => void;
  onPreviewClipProgress: (clipId: string, progress: number) => void;
  onUploadCollageMedia: (files: FileList | File[]) => Promise<UploadedCollageMedia[]>;
  onApplyBackgroundToAll: (preset: BackgroundPreset) => void;
  onApplyCollagePaddingToAll: (padding: number) => void;
  onApplyTransitionToAll: (type: TransitionType, duration: number) => void;
  onUpdateAudio: (updater: (audio: AudioTrackConfig) => AudioTrackConfig) => void;
  onRemoveAudio: () => void;
  onChangeGlobalFilter: (filter: ColorFilter) => void;
  onNotify: (msg: string) => void;
}

const TRANSITION_OPTIONS: Array<{ value: TransitionType; label: string }> = [
  { value: 'none', label: '無轉場' },
  { value: 'fade', label: '交叉淡入淡出' },
  { value: 'black', label: '黑場過渡' },
  { value: 'slide-left', label: '平滑左滑' },
  { value: 'zoom', label: '電影縮放' },
  { value: 'blur', label: '柔和模糊' },
];

const FILTER_OPTIONS: Array<{ value: ColorFilter; label: string }> = [
  { value: 'none', label: '原色' },
  { value: 'warm', label: '暖陽' },
  { value: 'fresh', label: '清新' },
  { value: 'vintage', label: '懷舊膠片' },
  { value: 'bw', label: '黑白' },
];

type SectionKey = 'collage' | 'framing' | 'caption' | 'timing' | 'exif';

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selection,
  clips,
  thumbUrls,
  audioTrack,
  globalFilter,
  onUpdateClip,
  onDuplicateClip,
  onMoveClip,
  onDeleteClip,
  onReplaceClipMediaFromFile,
  onReplaceClipMediaFromExisting,
  onInsertMediaAt,
  onPreviewClipProgress,
  onUploadCollageMedia,
  onApplyBackgroundToAll,
  onApplyCollagePaddingToAll,
  onApplyTransitionToAll,
  onUpdateAudio,
  onRemoveAudio,
  onChangeGlobalFilter,
  onNotify,
}) => {
  const [resolvingLocId, setResolvingLocId] = useState<string | null>(null);
  const [showSingleMediaPicker, setShowSingleMediaPicker] = useState(false);
  const [openSingleCrop, setOpenSingleCrop] = useState(false);
  const singleReplaceFileRef = useRef<HTMLInputElement>(null);
  const [activeCategory, setActiveCategory] = useState<SectionKey>('collage');

  const projectMediaAssets = useMemo(() => {
    const map = new Map<string, { assetId: string; name: string; mediaType: 'image' | 'video' }>();
    for (const c of clips) {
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
  }, [clips]);

  const [resolvedCellDurs, setResolvedCellDurs] = useState<Record<string, number>>({});

  const selectedClip = useMemo(
    () => (selection?.kind === 'clip' ? clips.find((c) => c.id === selection.clipId) ?? null : null),
    [selection, clips]
  );

  useEffect(() => {
    if (!selectedClip || !selectedClip.collageLayout || selectedClip.collageLayout === 'single') {
      return;
    }
    const missingIds: string[] = [];
    for (const cell of selectedClip.collageCells ?? []) {
      if (
        cell?.assetId &&
        cell.mediaType === 'video' &&
        !cell.sourceDuration &&
        resolvedCellDurs[cell.assetId] === undefined
      ) {
        missingIds.push(cell.assetId);
      }
    }
    if (missingIds.length === 0) return;
    let cancelled = false;
    Promise.all(missingIds.map((id) => getAsset(id))).then((assets) => {
      if (cancelled) return;
      const nextEntries: Record<string, number> = {};
      for (const a of assets) {
        if (a?.id && a.duration && a.duration > 0) {
          nextEntries[a.id] = a.duration;
        }
      }
      if (Object.keys(nextEntries).length > 0) {
        setResolvedCellDurs((prev) => ({ ...prev, ...nextEntries }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedClip, resolvedCellDurs]);

  const fallbackVideoDurs = useMemo(() => {
    const map: Record<string, number> = { ...resolvedCellDurs };
    for (const item of clips) {
      if (item.type === 'video' && item.sourceDuration && item.sourceDuration > 0) {
        map[item.assetId] = item.sourceDuration;
      }
      if (item.collageCells) {
        for (const cell of item.collageCells) {
          if (cell?.assetId && cell.sourceDuration && cell.sourceDuration > 0) {
            map[cell.assetId] = cell.sourceDuration;
          }
        }
      }
    }
    return map;
  }, [clips, resolvedCellDurs]);

  // 1. Audio Inspector
  if (selection?.kind === 'audio' && audioTrack) {
    const maxAudioDur = Math.max(1, audioTrack.duration);
    return (
      <aside className="panel panel-right">
        <div className="inspector-header">
          <h3>
            <Music size={15} style={{ color: 'var(--accent)' }} />
            背景音樂設定
          </h3>
          <button
            className="btn btn-danger-ghost btn-sm"
            onClick={onRemoveAudio}
            title="移除音樂"
          >
            <Trash2 size={14} />
            移除
          </button>
        </div>

        <div className="panel-scroll">
          <div className="inspector-section">
            <div className="field-label">
              <span>目前配樂</span>
            </div>
            <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>
              {audioTrack.name}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {audioTrack.sourceType === 'builtin' ? '內置無版權音樂' : '本機上傳音檔'} · 全長{' '}
              {audioTrack.duration.toFixed(1)} 秒
            </div>
          </div>

          <div className="inspector-section">
            <div className="field-label">
              <span>背景音樂音量</span>
              <span className="field-value tabular">{Math.round(audioTrack.volume * 100)}%</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={1}
              step={0.01}
              value={audioTrack.volume}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, volume: Number(e.target.value) }))
              }
            />

            <div className="toggle-row" style={{ marginTop: 12 }}>
              <span>影片有原聲時自動壓低音樂</span>
              <button
                type="button"
                className={`switch ${audioTrack.duckOnVideoAudio ? 'on' : ''}`}
                onClick={() =>
                  onUpdateAudio((a) => ({ ...a, duckOnVideoAudio: !a.duckOnVideoAudio }))
                }
              />
            </div>

            <div className="toggle-row" style={{ marginTop: 6 }}>
              <span>自動循環至影片結尾</span>
              <button
                type="button"
                className={`switch ${audioTrack.loop ? 'on' : ''}`}
                onClick={() => onUpdateAudio((a) => ({ ...a, loop: !a.loop }))}
              />
            </div>
          </div>

          <div className="inspector-section">
            <div className="field-label">
              <span>開頭淡入（Fade In）</span>
              <span className="field-value tabular">{audioTrack.fadeIn.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={5}
              step={0.1}
              value={audioTrack.fadeIn}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, fadeIn: Number(e.target.value) }))
              }
            />

            <div className="field-label" style={{ marginTop: 12 }}>
              <span>結尾淡出（Fade Out）</span>
              <span className="field-value tabular">{audioTrack.fadeOut.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={5}
              step={0.1}
              value={audioTrack.fadeOut}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, fadeOut: Number(e.target.value) }))
              }
            />
          </div>

          <div className="inspector-section">
            <div className="field-label">
              <span>音樂進場時間（時間軸位置）</span>
              <span className="field-value tabular">{audioTrack.startOffset.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={60}
              step={0.5}
              value={audioTrack.startOffset}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, startOffset: Number(e.target.value) }))
              }
            />

            <div className="field-label" style={{ marginTop: 12 }}>
              <span>音樂裁剪起點</span>
              <span className="field-value tabular">{audioTrack.trimStart.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={0}
              max={Math.max(0, audioTrack.trimEnd - 1)}
              step={0.2}
              value={audioTrack.trimStart}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, trimStart: Number(e.target.value) }))
              }
            />

            <div className="field-label" style={{ marginTop: 12 }}>
              <span>音樂裁剪終點</span>
              <span className="field-value tabular">{audioTrack.trimEnd.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              className="range-slider"
              min={Math.min(maxAudioDur, audioTrack.trimStart + 1)}
              max={maxAudioDur}
              step={0.2}
              value={audioTrack.trimEnd}
              onChange={(e) =>
                onUpdateAudio((a) => ({ ...a, trimEnd: Number(e.target.value) }))
              }
            />
          </div>
        </div>
      </aside>
    );
  }

  // 2. Transition Inspector
  if (selection?.kind === 'transition') {
    const clip = clips.find((c) => c.id === selection.clipId);
    if (clip) {
      return (
        <aside className="panel panel-right">
          <div className="inspector-header">
            <h3>
              <Sparkles size={15} style={{ color: 'var(--accent)' }} />
              轉場動畫設定
            </h3>
          </div>
          <div className="panel-scroll">
            <div className="inspector-section">
              <div className="field-label">
                <span>選擇轉場效果</span>
              </div>
              <div className="option-grid-2">
                {TRANSITION_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    className={`option-pill ${clip.transitionOut === opt.value ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({ ...c, transitionOut: opt.value }))
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {clip.transitionOut !== 'none' && (
              <div className="inspector-section">
                <div className="field-label">
                  <span>轉場時長</span>
                  <span className="field-value tabular">{clip.transitionDuration.toFixed(1)} 秒</span>
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min={0.3}
                  max={1.5}
                  step={0.1}
                  value={clip.transitionDuration}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      transitionDuration: Number(e.target.value),
                    }))
                  }
                />
              </div>
            )}

            <button
              className="btn btn-secondary"
              style={{ width: '100%' }}
              onClick={() =>
                onApplyTransitionToAll(clip.transitionOut, clip.transitionDuration)
              }
            >
              套用此轉場到所有片段之間
            </button>
          </div>
        </aside>
      );
    }
  }

  // 3. Clip Inspector (Organized Collapsible Categories)
  if (selection?.kind === 'clip') {
    const clipIdx = clips.findIndex((c) => c.id === selection.clipId);
    const clip = clipIdx >= 0 ? clips[clipIdx] : null;
    if (clip) {
      const srcDur = clip.sourceDuration ?? clip.duration;
      const isCollage = Boolean(clip.collageLayout && clip.collageLayout !== 'single');
      const activeBg: BackgroundPreset = clip.backgroundPreset ?? 'warm-paper';
      const activeBgLabel =
        BACKGROUND_PRESETS.find((b) => b.id === activeBg)?.label ?? '米白相紙';
      const collageLabel =
        COLLAGE_LAYOUT_OPTIONS.find((o) => o.value === (clip.collageLayout ?? 'single'))?.label ??
        '單張';

      const framingSummary = isCollage
        ? clip.collageBgMode === 'blur'
          ? '原圖模糊'
          : activeBgLabel
        : clip.fitMode === 'cover'
          ? '填滿裁切'
          : clip.fitMode === 'blur'
            ? '模糊背景'
            : activeBgLabel;

      const activeCapCount = getActiveCaptionCount(clip);
      const captionSummary = activeCapCount > 0 ? `${activeCapCount} 組字幕` : '未設定';

      const longestCollageVideoDur = isCollage
        ? computeLongestCollageVideoDuration(clip, fallbackVideoDurs)
        : null;

      const timingSummary = isCollage
        ? clip.collageAutoDuration && longestCollageVideoDur !== null
          ? `${clip.duration.toFixed(1)} 秒 · 自動最長`
          : `${clip.duration.toFixed(1)} 秒`
        : clip.type === 'video'
          ? `${clip.duration.toFixed(1)}s · ${clip.muted ? '靜音' : '有聲'}`
          : `${clip.duration.toFixed(1)} 秒`;

      const applyVideoTrimStart = (rawStart: number) => {
        onUpdateClip(clip.id, (c) => {
          const maxStart = Math.max(0, Number((c.trimEnd - 0.5).toFixed(2)));
          const start = Number(Math.max(0, Math.min(rawStart, maxStart)).toFixed(2));
          const nextCells = c.collageCells?.map((cell, i) =>
            i === 0 && cell && cell.assetId === c.assetId
              ? { ...cell, trimStart: start }
              : cell
          );
          return {
            ...c,
            trimStart: start,
            duration: Math.max(0.5, Number((c.trimEnd - start).toFixed(2))),
            collageCells: nextCells,
          };
        });
      };

      const applyVideoTrimEnd = (rawEnd: number) => {
        onUpdateClip(clip.id, (c) => {
          const clipSrcDur = c.sourceDuration ?? c.duration;
          const minEnd = Math.min(clipSrcDur, Number((c.trimStart + 0.5).toFixed(2)));
          const end = Number(Math.max(minEnd, Math.min(rawEnd, clipSrcDur)).toFixed(2));
          const nextCells = c.collageCells?.map((cell, i) =>
            i === 0 && cell && cell.assetId === c.assetId
              ? { ...cell, trimEnd: end }
              : cell
          );
          return {
            ...c,
            trimEnd: end,
            duration: Math.max(0.5, Number((end - c.trimStart).toFixed(2))),
            collageCells: nextCells,
          };
        });
      };

      const exifParts: string[] = [];
      if (clip.caption.showDateBadge && clip.takenAt) exifParts.push(formatDateShort(clip.takenAt));
      if (clip.caption.showLocationBadge && clip.locationName?.trim())
        exifParts.push(clip.locationName.trim());
      const exifSummary = exifParts.length > 0 ? exifParts.join(' · ') : '未顯示';

      const handleOnlineGeocode = async () => {
        if (!clip.gps) return;
        setResolvingLocId(clip.id);
        try {
          const resolved = await reverseGeocodeOnline(clip.gps);
          if (resolved) {
            onUpdateClip(clip.id, (c) => ({
              ...c,
              locationName: resolved,
              caption: { ...c.caption, showLocationBadge: true },
            }));
            onNotify(`已解析拍攝地點：${resolved}`);
          } else {
            onNotify('未能解析詳細街道名稱，可自行輸入地點');
          }
        } finally {
          setResolvingLocId(null);
        }
      };

      return (
        <aside className="panel panel-right">
          <div className="inspector-header">
            <h3>
              <Sliders size={15} style={{ color: 'var(--accent)' }} />
              {getClipDisplayLabel(clip)}
            </h3>
            <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <button
                className="btn btn-ghost btn-icon"
                title="往前移"
                disabled={clipIdx === 0}
                onClick={() => onMoveClip(clip.id, -1)}
              >
                <ArrowLeft size={14} />
              </button>
              <button
                className="btn btn-ghost btn-icon"
                title="往後移"
                disabled={clipIdx === clips.length - 1}
                onClick={() => onMoveClip(clip.id, 1)}
              >
                <ArrowRight size={14} />
              </button>
              <button
                className="btn btn-ghost btn-icon"
                title="複製此片段"
                onClick={() => onDuplicateClip(clip.id)}
              >
                <Copy size={14} />
              </button>
              <button
                className="btn btn-danger-ghost btn-icon"
                title="刪除此片段"
                onClick={() => onDeleteClip(clip.id)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {/* Quick Insert Before / After Selected Clip */}
          <div className="inspector-insert-bar">
            <button
              id="btn-inspector-insert-before"
              type="button"
              className="chip-btn"
              title={`於第 ${clipIdx + 1} 個畫面之前插入新相片或影片`}
              onClick={() => onInsertMediaAt(clipIdx)}
            >
              <Plus size={12} />
              在此前插入
            </button>
            <button
              id="btn-inspector-insert-after"
              type="button"
              className="chip-btn"
              title={`於第 ${clipIdx + 1} 個畫面之後插入新相片或影片`}
              onClick={() => onInsertMediaAt(clipIdx + 1)}
            >
              <Plus size={12} />
              在此後插入
            </button>
          </div>

          {/* Horizontal 5-Category Navigation Tabs */}
          <div className="inspector-cat-tabs" role="tablist" aria-label="片段設定五大分類">
            {(
              [
                {
                  key: 'collage' as SectionKey,
                  label: '拼貼',
                  title: '拼貼切割與子格',
                  icon: <LayoutGrid size={14} />,
                  hasIndicator: isCollage,
                },
                {
                  key: 'framing' as SectionKey,
                  label: '畫面',
                  title: '畫面與背景風格',
                  icon: <Palette size={14} />,
                  hasIndicator: false,
                },
                {
                  key: 'caption' as SectionKey,
                  label: '字幕',
                  title: '回憶字幕 Caption',
                  icon: <Type size={14} />,
                  badge: activeCapCount > 0 ? String(activeCapCount) : undefined,
                  hasIndicator: false,
                },
                {
                  key: 'timing' as SectionKey,
                  label: !isCollage && clip.type === 'video' ? '裁剪' : '秒數',
                  title: isCollage
                    ? '拼貼停留秒數'
                    : clip.type === 'video'
                      ? '影片裁剪與原聲'
                      : '片段停留秒數',
                  icon: <Clock size={14} />,
                  hasIndicator: Boolean(isCollage && clip.collageAutoDuration),
                },
                {
                  key: 'exif' as SectionKey,
                  label: '資訊',
                  title: '拍攝日期與地點',
                  icon: <MapPin size={14} />,
                  hasIndicator: exifParts.length > 0,
                },
              ]
            ).map((tab) => (
              <button
                key={tab.key}
                id={`tab-inspector-${tab.key}`}
                type="button"
                role="tab"
                aria-selected={activeCategory === tab.key}
                title={tab.title}
                className={`inspector-cat-tab ${activeCategory === tab.key ? 'active' : ''}`}
                onClick={() => setActiveCategory(tab.key)}
              >
                <span className="inspector-cat-tab-icon">
                  {tab.icon}
                  {'badge' in tab && tab.badge ? (
                    <span className="inspector-cat-badge">{tab.badge}</span>
                  ) : tab.hasIndicator ? (
                    <span className="inspector-cat-dot" />
                  ) : null}
                </span>
                <span className="inspector-cat-tab-label">{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="panel-scroll inspector-tab-body" role="tabpanel">
            {/* Category 1: Multi-Photo/Video Collage & Sub-Cells (enabled for BOTH images and videos!) */}
            {activeCategory === 'collage' && (
              <div id="panel-section-collage">
                <div className="inspector-tab-heading">
                  <span className="inspector-tab-heading-title">
                    <LayoutGrid size={14} style={{ color: 'var(--accent)' }} />
                    拼貼切割與子格
                  </span>
                  <span className="inspector-tab-heading-summary">{collageLabel}</span>
                </div>
                <CollageSection
                  clip={clip}
                  allClips={clips}
                  thumbUrls={thumbUrls}
                  onUpdateClip={(updater) => onUpdateClip(clip.id, updater)}
                  onUploadCollageMedia={onUploadCollageMedia}
                  onPreviewProgress={(p) => onPreviewClipProgress(clip.id, p)}
                  onApplyCollagePaddingToAll={onApplyCollagePaddingToAll}
                />
              </div>
            )}

            {/* Category 2: Framing, Background, Ken Burns & Filter */}
            {activeCategory === 'framing' && (
              <div id="panel-section-framing">
                <div className="inspector-tab-heading">
                  <span className="inspector-tab-heading-title">
                    <Palette size={14} style={{ color: 'var(--accent)' }} />
                    畫面與背景風格
                  </span>
                  <span className="inspector-tab-heading-summary">{framingSummary}</span>
                </div>
              {isCollage ? (
                <div style={{ marginBottom: 12 }}>
                  <div className="field-label">
                    <span>分割畫面外框背景模式</span>
                  </div>
                  <div className="option-grid-2">
                    <button
                      id="btn-collage-bg-preset"
                      type="button"
                      className={`option-pill ${(clip.collageBgMode ?? 'preset') === 'preset' ? 'active' : ''}`}
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          collageBgMode: 'preset',
                          backgroundPreset: c.backgroundPreset ?? 'warm-paper',
                        }))
                      }
                    >
                      預設圖案背景
                    </button>
                    <button
                      id="btn-collage-bg-blur"
                      type="button"
                      className={`option-pill ${clip.collageBgMode === 'blur' ? 'active' : ''}`}
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({ ...c, collageBgMode: 'blur' }))
                      }
                    >
                      原圖模糊背景
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Replace Photo / Video for Unsplit Single Clip */}
                  <input
                    ref={singleReplaceFileRef}
                    type="file"
                    accept="image/*,video/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onReplaceClipMediaFromFile(clip.id, f);
                      e.target.value = '';
                    }}
                  />
                  <div className="single-media-card" id="panel-single-media-replace">
                    {thumbUrls[clip.assetId] ? (
                      <img
                        className="single-media-thumb"
                        src={thumbUrls[clip.assetId]}
                        alt={clip.name}
                      />
                    ) : (
                      <div className="single-media-thumb">
                        {clip.type === 'video' ? <Film size={15} /> : <ImageIcon size={15} />}
                      </div>
                    )}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={clip.name}
                      >
                        {clip.name}
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
                        <button
                          id="btn-single-replace-upload"
                          type="button"
                          className="chip-btn"
                          style={{ padding: '2px 7px', fontSize: 11 }}
                          onClick={() => singleReplaceFileRef.current?.click()}
                        >
                          <ImagePlus size={11} />
                          換相／片
                        </button>
                        {projectMediaAssets.length > 1 && (
                          <button
                            id="btn-single-replace-pick"
                            type="button"
                            className={`chip-btn ${showSingleMediaPicker ? 'active' : ''}`}
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={() => setShowSingleMediaPicker((v) => !v)}
                          >
                            從專案揀選
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {showSingleMediaPicker && (
                    <div className="collage-asset-picker" style={{ marginBottom: 10 }}>
                      {projectMediaAssets.map((a) => (
                        <button
                          key={a.assetId}
                          type="button"
                          className={`collage-asset-pick-item ${
                            clip.assetId === a.assetId ? 'active' : ''
                          }`}
                          title={`${a.name}${a.mediaType === 'video' ? ' (影片)' : ''}`}
                          style={{ position: 'relative' }}
                          onClick={() => {
                            onReplaceClipMediaFromExisting(clip.id, a.assetId);
                            setShowSingleMediaPicker(false);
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

                  <div className="field-label">
                    <span>畫面適配模式</span>
                  </div>
                  <div className="option-grid-3">
                    {(
                      [
                        ['cover', '填滿裁切'],
                        ['blur', '模糊背景'],
                        ['frame', '背景相框'],
                      ] as Array<[FitMode, string]>
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        id={`btn-fit-${mode}`}
                        className={`option-pill ${clip.fitMode === mode ? 'active' : ''}`}
                        onClick={() =>
                          onUpdateClip(clip.id, (c) => ({
                            ...c,
                            fitMode: mode,
                            backgroundPreset: c.backgroundPreset ?? 'warm-paper',
                          }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {((isCollage && (clip.collageBgMode ?? 'preset') === 'preset') ||
                (!isCollage && clip.fitMode === 'frame')) && (
                <div style={{ marginTop: isCollage ? 4 : 14 }}>
                  <BackgroundPicker
                    idPrefix="bg"
                    value={activeBg}
                    title={isCollage ? '外框背景圖案與質感' : '背景圖案與質感'}
                    applyAllLabel="套用到全部"
                    onChange={(preset) =>
                      onUpdateClip(clip.id, (c) => ({ ...c, backgroundPreset: preset }))
                    }
                    onApplyAll={onApplyBackgroundToAll}
                  />
                </div>
              )}

              {!isCollage && (
                <>
                  <div style={{ marginTop: 12 }}>
                    <AccordionSection
                      id="acc-single-crop"
                      variant="sub"
                      title="比例裁切與取景部份"
                      icon={<Crop size={13} />}
                      summary={
                        !clip.crop || !isCustomCropActive(clip.crop)
                          ? '全張'
                          : `${clip.crop.aspect === 'original' ? '原比例' : clip.crop.aspect}${
                              clip.crop.zoom > 1.02 ? ` · ${clip.crop.zoom.toFixed(1)}x` : ''
                            }`
                      }
                      isOpen={openSingleCrop}
                      onToggle={() => setOpenSingleCrop((v) => !v)}
                    >
                      <MediaCropEditor
                        idPrefix="single-crop"
                        crop={clip.crop}
                        fitMode={clip.fitMode}
                        thumbUrl={thumbUrls[clip.assetId]}
                        thumbAlt={clip.name}
                        naturalWidth={clip.width}
                        naturalHeight={clip.height}
                        onChange={(nextCrop) =>
                          onUpdateClip(clip.id, (c) => ({ ...c, crop: nextCrop }))
                        }
                      />
                    </AccordionSection>
                  </div>

                  <div className="field-label" style={{ marginTop: 14 }}>
                    <span>Ken Burns 動態運鏡</span>
                  </div>
                  <KenBurnsEditor
                    idPrefix="kb"
                    kenBurns={clip.kenBurns}
                    kenBurnsCustom={clip.kenBurnsCustom}
                    thumbUrl={thumbUrls[clip.assetId]}
                    thumbAlt={clip.name}
                    onChangeType={(nextType) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        kenBurns: nextType,
                        kenBurnsCustom: c.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
                      }))
                    }
                    onChangeCustom={(nextCustom) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        kenBurns: 'custom',
                        kenBurnsCustom: nextCustom,
                      }))
                    }
                    onPreviewProgress={(p) => onPreviewClipProgress(clip.id, p)}
                  />
                </>
              )}

              <div className="field-label" style={{ marginTop: 14 }}>
                <span>單段氛圍濾鏡</span>
              </div>
              <div className="option-grid-3">
                {FILTER_OPTIONS.map((fl) => (
                  <button
                    key={fl.value}
                    className={`option-pill ${clip.filter === fl.value ? 'active' : ''}`}
                    onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, filter: fl.value }))}
                  >
                    {fl.value === 'none' ? '跟隨全域' : fl.label}
                  </button>
                ))}
              </div>
              </div>
            )}

            {/* Category 3: Multi-Caption & Artistic Styles */}
            {activeCategory === 'caption' && (
              <div id="panel-section-caption">
                <div className="inspector-tab-heading">
                  <span className="inspector-tab-heading-title">
                    <Type size={14} style={{ color: 'var(--accent)' }} />
                    回憶字幕 Caption
                  </span>
                  <span className="inspector-tab-heading-summary">{captionSummary}</span>
                </div>
                <CaptionEditorSection
                  clip={clip}
                  onUpdateClip={(updater) => onUpdateClip(clip.id, updater)}
                />
              </div>
            )}

            {/* Category 4: Timing & Video Audio */}
            {activeCategory === 'timing' && (
              <div id="panel-section-timing">
                <div className="inspector-tab-heading">
                  <span className="inspector-tab-heading-title">
                    <Clock size={14} style={{ color: 'var(--accent)' }} />
                    {isCollage
                      ? '拼貼停留秒數'
                      : clip.type === 'video'
                        ? '影片裁剪與原聲'
                        : '片段停留秒數'}
                  </span>
                  <span className="inspector-tab-heading-summary">{timingSummary}</span>
                </div>
              {isCollage || clip.type === 'image' ? (
                <>
                  <div className="field-label">
                    <span>{isCollage ? '拼貼總停留秒數' : '片段停留秒數'}</span>
                    <NumericInput
                      id="input-clip-duration"
                      value={clip.duration}
                      min={0.5}
                      max={600}
                      step={0.1}
                      decimals={1}
                      unit="秒"
                      width={54}
                      ariaLabel={isCollage ? '拼貼總停留秒數' : '片段停留秒數'}
                      onCommit={(d) =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          duration: d,
                          trimEnd: c.type === 'image' ? d : c.trimEnd,
                          collageAutoDuration: false,
                        }))
                      }
                    />
                  </div>
                  <input
                    id="slider-clip-duration"
                    type="range"
                    className="range-slider"
                    min={0.5}
                    max={Math.max(30, Math.ceil(clip.duration))}
                    step={0.1}
                    value={clip.duration}
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        duration: d,
                        trimEnd: c.type === 'image' ? d : c.trimEnd,
                        collageAutoDuration: false,
                      }));
                    }}
                  />
                  {isCollage && longestCollageVideoDur !== null && (
                    <div
                      id="panel-collage-auto-duration"
                      style={{
                        marginTop: 10,
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: 'var(--bg-app)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div className="toggle-row" style={{ marginBottom: 0 }}>
                        <span style={{ fontSize: 12, fontWeight: 500 }}>
                          自動採用最長影片秒數
                        </span>
                        <button
                          id="toggle-collage-auto-duration"
                          type="button"
                          className={`switch ${clip.collageAutoDuration ? 'on' : ''}`}
                          onClick={() => {
                            const nextAuto = !clip.collageAutoDuration;
                            onUpdateClip(clip.id, (c) => {
                              if (!nextAuto) {
                                return { ...c, collageAutoDuration: false };
                              }
                              const hydratedCells = c.collageCells?.map((cell) =>
                                cell && !cell.sourceDuration && fallbackVideoDurs[cell.assetId]
                                  ? { ...cell, sourceDuration: fallbackVideoDurs[cell.assetId] }
                                  : cell
                              );
                              return {
                                ...c,
                                collageCells: hydratedCells ?? c.collageCells,
                                collageAutoDuration: true,
                                duration: longestCollageVideoDur,
                                trimEnd: c.type === 'image' ? longestCollageVideoDur : c.trimEnd,
                              };
                            });
                          }}
                          aria-label="自動採用最長影片秒數"
                        />
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          目前最長影片格：{longestCollageVideoDur.toFixed(1)} 秒
                        </span>
                        <button
                          id="btn-collage-apply-longest"
                          type="button"
                          className="chip-btn"
                          onClick={() =>
                            onUpdateClip(clip.id, (c) => ({
                              ...c,
                              duration: longestCollageVideoDur,
                              trimEnd: c.type === 'image' ? longestCollageVideoDur : c.trimEnd,
                            }))
                          }
                          title="立即將拼貼總停留秒數設為所有分割格中最長影片的秒數"
                        >
                          套用最長秒數（{longestCollageVideoDur.toFixed(1)}s）
                        </button>
                      </div>
                    </div>
                  )}
                  {isCollage && (
                    <div
                      style={{
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                        marginTop: 7,
                        lineHeight: 1.5,
                      }}
                    >
                      各分割格內的影片裁剪與原聲，請切換至上方{' '}
                      <button
                        type="button"
                        onClick={() => setActiveCategory('collage')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: 'var(--accent)',
                          fontWeight: 600,
                          cursor: 'pointer',
                          fontSize: 'inherit',
                          textDecoration: 'underline',
                        }}
                      >
                        「拼貼」
                      </button>{' '}
                      分頁逐格設定。
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="field-label">
                    <span>影片裁剪起點（Trim In）</span>
                    <NumericInput
                      id="input-video-trim-start"
                      value={clip.trimStart}
                      min={0}
                      max={Math.max(0, Number((clip.trimEnd - 0.5).toFixed(2)))}
                      step={0.1}
                      decimals={1}
                      unit="s"
                      width={52}
                      ariaLabel="影片裁剪起點秒數"
                      onCommit={applyVideoTrimStart}
                    />
                  </div>
                  <input
                    id="slider-video-trim-start"
                    type="range"
                    className="range-slider"
                    min={0}
                    max={Math.max(0, clip.trimEnd - 0.5)}
                    step={0.1}
                    value={clip.trimStart}
                    onChange={(e) => applyVideoTrimStart(Number(e.target.value))}
                  />

                  <div className="field-label" style={{ marginTop: 10 }}>
                    <span>影片裁剪終點（Trim Out）</span>
                    <NumericInput
                      id="input-video-trim-end"
                      value={clip.trimEnd}
                      min={Math.min(srcDur, Number((clip.trimStart + 0.5).toFixed(2)))}
                      max={srcDur}
                      step={0.1}
                      decimals={1}
                      unit="s"
                      width={52}
                      ariaLabel="影片裁剪終點秒數"
                      onCommit={applyVideoTrimEnd}
                    />
                  </div>
                  <input
                    id="slider-video-trim-end"
                    type="range"
                    className="range-slider"
                    min={Math.min(srcDur, clip.trimStart + 0.5)}
                    max={srcDur}
                    step={0.1}
                    value={clip.trimEnd}
                    onChange={(e) => applyVideoTrimEnd(Number(e.target.value))}
                  />
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6, marginBottom: 12 }}>
                    已選片段長度：{clip.duration.toFixed(1)} 秒（原片 {srcDur.toFixed(1)} 秒）
                  </div>

                  <div className="toggle-row" style={{ marginBottom: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {clip.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                      保留影片原聲
                    </span>
                    <button
                      type="button"
                      className={`switch ${!clip.muted ? 'on' : ''}`}
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => {
                          const nextMuted = !c.muted;
                          const nextCells = c.collageCells?.map((cell, i) =>
                            i === 0 && cell && cell.assetId === c.assetId
                              ? { ...cell, muted: nextMuted }
                              : cell
                          );
                          return { ...c, muted: nextMuted, collageCells: nextCells };
                        })
                      }
                    />
                  </div>
                  {!clip.muted && (
                    <>
                      <div className="field-label">
                        <span>原聲音量</span>
                        <span className="field-value tabular">
                          {Math.round(clip.volume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        className="range-slider"
                        min={0}
                        max={1}
                        step={0.02}
                        value={clip.volume}
                        onChange={(e) => {
                          const vol = Number(e.target.value);
                          onUpdateClip(clip.id, (c) => {
                            const nextCells = c.collageCells?.map((cell, i) =>
                              i === 0 && cell && cell.assetId === c.assetId
                                ? { ...cell, volume: vol }
                                : cell
                            );
                            return { ...c, volume: vol, collageCells: nextCells };
                          });
                        }}
                      />
                    </>
                  )}
                </>
              )}
              </div>
            )}

            {/* Category 5: EXIF Date & Location */}
            {activeCategory === 'exif' && (
              <div id="panel-section-exif">
                <div className="inspector-tab-heading">
                  <span className="inspector-tab-heading-title">
                    <MapPin size={14} style={{ color: 'var(--accent)' }} />
                    拍攝日期與地點
                  </span>
                  <span className="inspector-tab-heading-summary">{exifSummary}</span>
                </div>
              <div className="toggle-row">
                <span style={{ fontSize: 12.5 }}>
                  左上角顯示拍攝日期
                  {clip.takenAt ? `（${formatDateShort(clip.takenAt)}）` : ''}
                </span>
                <button
                  type="button"
                  className={`switch ${clip.caption.showDateBadge ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      caption: { ...c.caption, showDateBadge: !c.caption.showDateBadge },
                    }))
                  }
                />
              </div>

              <div className="toggle-row" style={{ marginTop: 4 }}>
                <span style={{ fontSize: 12.5 }}>左上角顯示拍攝地點</span>
                <button
                  id="toggle-location-badge"
                  type="button"
                  className={`switch ${clip.caption.showLocationBadge ? 'on' : ''}`}
                  onClick={() =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      caption: {
                        ...c.caption,
                        showLocationBadge: !c.caption.showLocationBadge,
                      },
                    }))
                  }
                />
              </div>

              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <input
                  id="input-location-name"
                  className="input-control"
                  placeholder="自動讀取或手動輸入地點（如 香港・中環）"
                  value={clip.locationName ?? ''}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      locationName: e.target.value,
                    }))
                  }
                />
                {clip.gps && (
                  <button
                    className="btn btn-secondary btn-sm"
                    style={{ height: 34, flexShrink: 0 }}
                    title="根據 EXIF GPS 線上解析更精細的景點／街道名稱"
                    disabled={resolvingLocId === clip.id}
                    onClick={() => void handleOnlineGeocode()}
                  >
                    <Globe size={13} />
                    {resolvingLocId === clip.id ? '解析中' : '精準定位'}
                  </button>
                )}
              </div>
              </div>
            )}
          </div>
        </aside>
      );
    }
  }

  // 4. Default Global Inspector
  return (
    <aside className="panel panel-right">
      <div className="inspector-header">
        <h3>
          <Sparkles size={15} style={{ color: 'var(--accent)' }} />
          整體風格設定
        </h3>
      </div>
      <div className="panel-scroll">
        <div className="inspector-section">
          <div className="field-label">
            <span>全片調色濾鏡</span>
          </div>
          <div className="option-grid-2">
            {FILTER_OPTIONS.map((fl) => (
              <button
                key={fl.value}
                className={`option-pill ${globalFilter === fl.value ? 'active' : ''}`}
                onClick={() => onChangeGlobalFilter(fl.value)}
              >
                {fl.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.7 }}>
          <strong style={{ color: 'var(--text-secondary)' }}>快速小貼士：</strong>
          <br />• 點擊時間軸任意片段，可於右側上方五個分類分頁切換拼貼、畫面、字幕、秒數或資訊設定。
          <br />• 拼貼內每一個子格子都可獨立設定運鏡與背景（填滿／模糊／18 款圖案背景）。
          <br />• 按鍵盤 <strong>Space</strong> 可快速播放／暫停預覽。
        </div>
      </div>
    </aside>
  );
};
