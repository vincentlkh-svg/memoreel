import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  Copy,
  Globe,
  LayoutGrid,
  MapPin,
  Music,
  Palette,
  RotateCcw,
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
  CaptionAnimation,
  CaptionBgStyle,
  CaptionFont,
  CaptionGridPosition,
  ClipItem,
  ColorFilter,
  FitMode,
  SelectionTarget,
  TransitionType,
} from '../types';
import {
  BACKGROUND_PRESETS,
  DEFAULT_KEN_BURNS_CUSTOM,
  normalizeCaptionPosition,
} from '../types';
import { formatDateShort } from '../utils/format';
import { reverseGeocodeOnline } from '../utils/location';
import { AccordionSection } from './AccordionSection';
import { BackgroundPicker } from './BackgroundPicker';
import { COLLAGE_LAYOUT_OPTIONS, CollageSection } from './CollageSection';
import { KenBurnsEditor } from './KenBurnsEditor';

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
  onPreviewClipProgress: (clipId: string, progress: number) => void;
  onUploadCollageImages: (
    files: FileList | File[]
  ) => Promise<Array<{ assetId: string; name: string }>>;
  onApplyBackgroundToAll: (preset: BackgroundPreset) => void;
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

const NINE_GRID_OPTIONS: Array<{ value: CaptionGridPosition; label: string }> = [
  { value: 'top-left', label: '左上' },
  { value: 'top-center', label: '正上' },
  { value: 'top-right', label: '右上' },
  { value: 'middle-left', label: '左中' },
  { value: 'middle-center', label: '正中' },
  { value: 'middle-right', label: '右中' },
  { value: 'bottom-left', label: '左下' },
  { value: 'bottom-center', label: '正下' },
  { value: 'bottom-right', label: '右下' },
];

const FILTER_OPTIONS: Array<{ value: ColorFilter; label: string }> = [
  { value: 'none', label: '原色' },
  { value: 'warm', label: '暖陽' },
  { value: 'fresh', label: '清新' },
  { value: 'vintage', label: '懷舊膠片' },
  { value: 'bw', label: '黑白' },
];

const FONT_OPTIONS: Array<{ value: CaptionFont; label: string }> = [
  { value: 'sans', label: '思源黑體' },
  { value: 'serif', label: '優雅宋體' },
  { value: 'rounded', label: '溫潤圓體' },
  { value: 'handwriting', label: '文青手寫' },
];

const COLOR_SWATCHES = ['#FFFFFF', '#FEF3C7', '#FDE68A', '#111827', '#1E3A8A', '#F43F5E'];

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
  onPreviewClipProgress,
  onUploadCollageImages,
  onApplyBackgroundToAll,
  onApplyTransitionToAll,
  onUpdateAudio,
  onRemoveAudio,
  onChangeGlobalFilter,
  onNotify,
}) => {
  const [resolvingLocId, setResolvingLocId] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    collage: true,
    framing: true,
    caption: false,
    timing: false,
    exif: false,
  });

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allExpanded = Object.values(openSections).every(Boolean);
  const toggleAllSections = () => {
    const next = !allExpanded;
    setOpenSections({
      collage: next,
      framing: next,
      caption: next,
      timing: next,
      exif: next,
    });
  };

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
      const gridPos = normalizeCaptionPosition(clip.caption.position);
      const offsetX = clip.caption.offsetX ?? 0;
      const offsetY = clip.caption.offsetY ?? 0;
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

      const captionSummary = clip.caption.text.trim()
        ? `${NINE_GRID_OPTIONS.find((o) => o.value === gridPos)?.label ?? '正下'}`
        : '未設定';

      const timingSummary =
        clip.type === 'video'
          ? `${clip.duration.toFixed(1)}s · ${clip.muted ? '靜音' : '有聲'}`
          : `${clip.duration.toFixed(1)} 秒`;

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
              {clip.type === 'video' ? '影片片段' : isCollage ? '拼貼片段' : '相片片段'}
            </h3>
            <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <button
                id="btn-inspector-toggle-all"
                className="btn btn-ghost btn-icon"
                title={allExpanded ? '全部收起' : '全部展開'}
                onClick={toggleAllSections}
              >
                {allExpanded ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}
              </button>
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

          <div className="panel-scroll acc-container">
            {/* Category 1: Multi-Photo Collage & Sub-Cells */}
            {clip.type === 'image' && (
              <AccordionSection
                id="acc-section-collage"
                title="拼貼切割與子格"
                icon={<LayoutGrid size={14} />}
                summary={collageLabel}
                isOpen={openSections.collage}
                onToggle={() => toggleSection('collage')}
              >
                <CollageSection
                  clip={clip}
                  allClips={clips}
                  thumbUrls={thumbUrls}
                  onUpdateClip={(updater) => onUpdateClip(clip.id, updater)}
                  onUploadCollageImages={onUploadCollageImages}
                  onPreviewProgress={(p) => onPreviewClipProgress(clip.id, p)}
                />
              </AccordionSection>
            )}

            {/* Category 2: Framing, Background, Ken Burns & Filter */}
            <AccordionSection
              id="acc-section-framing"
              title="畫面與背景風格"
              icon={<Palette size={14} />}
              summary={framingSummary}
              isOpen={openSections.framing}
              onToggle={() => toggleSection('framing')}
            >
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

              {clip.type === 'image' && !isCollage && (
                <>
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
            </AccordionSection>

            {/* Category 3: Caption & 9-Grid Position */}
            <AccordionSection
              id="acc-section-caption"
              title="回憶字幕 Caption"
              icon={<Type size={14} />}
              summary={captionSummary}
              isOpen={openSections.caption}
              onToggle={() => toggleSection('caption')}
            >
              <div className="field-label">
                <span>字幕文字</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {clip.takenAt && (
                    <button
                      className="chip-btn"
                      style={{ padding: '2px 7px', fontSize: 11 }}
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          caption: {
                            ...c.caption,
                            text: c.caption.text
                              ? `${c.caption.text} ${formatDateShort(c.takenAt)}`
                              : formatDateShort(c.takenAt),
                          },
                        }))
                      }
                    >
                      <Calendar size={10} />
                      日期
                    </button>
                  )}
                  {clip.locationName?.trim() && (
                    <button
                      id="btn-insert-location"
                      className="chip-btn"
                      style={{ padding: '2px 7px', fontSize: 11 }}
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          caption: {
                            ...c.caption,
                            text: c.caption.text
                              ? `${c.caption.text} · ${c.locationName}`
                              : c.locationName ?? '',
                          },
                        }))
                      }
                    >
                      <MapPin size={10} />
                      地點
                    </button>
                  )}
                </div>
              </div>

              <textarea
                id="input-caption-text"
                className="textarea-control"
                placeholder="輸入想留下的回憶文字（支援換行）..."
                value={clip.caption.text}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    caption: { ...c.caption, text: e.target.value },
                  }))
                }
              />

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>九宮格位置</span>
                <span className="field-value">
                  {NINE_GRID_OPTIONS.find((o) => o.value === gridPos)?.label}
                </span>
              </div>
              <div className="nine-grid-picker" role="group" aria-label="字幕九宮格位置">
                {NINE_GRID_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    id={`btn-pos-${opt.value}`}
                    type="button"
                    className={`nine-grid-cell ${gridPos === opt.value ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, position: opt.value },
                      }))
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="finetune-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    位置微調
                  </span>
                  {(offsetX !== 0 || offsetY !== 0) && (
                    <button
                      id="btn-reset-caption-offset"
                      type="button"
                      className="chip-btn"
                      style={{ padding: '2px 7px', fontSize: 11 }}
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          caption: { ...c.caption, offsetX: 0, offsetY: 0 },
                        }))
                      }
                    >
                      <RotateCcw size={10} />
                      重設
                    </button>
                  )}
                </div>

                <div>
                  <div className="field-label" style={{ marginBottom: 4 }}>
                    <span style={{ fontWeight: 500, fontSize: 11.5 }}>水平微調 X</span>
                    <span className="field-value tabular">
                      {offsetX > 0 ? `+${offsetX}%` : `${offsetX}%`}
                    </span>
                  </div>
                  <input
                    id="slider-caption-offset-x"
                    type="range"
                    className="range-slider"
                    min={-35}
                    max={35}
                    step={1}
                    value={offsetX}
                    onChange={(e) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, offsetX: Number(e.target.value) },
                      }))
                    }
                  />
                </div>

                <div>
                  <div className="field-label" style={{ marginBottom: 4 }}>
                    <span style={{ fontWeight: 500, fontSize: 11.5 }}>垂直微調 Y</span>
                    <span className="field-value tabular">
                      {offsetY > 0 ? `+${offsetY}%` : `${offsetY}%`}
                    </span>
                  </div>
                  <input
                    id="slider-caption-offset-y"
                    type="range"
                    className="range-slider"
                    min={-35}
                    max={35}
                    step={1}
                    value={offsetY}
                    onChange={(e) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, offsetY: Number(e.target.value) },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>字體風格</span>
              </div>
              <div className="option-grid-2">
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.value}
                    className={`option-pill ${clip.caption.font === f.value ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, font: f.value },
                      }))
                    }
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>字幕動畫</span>
              </div>
              <div className="option-grid-2">
                {(
                  [
                    ['fade', '柔和淡入'],
                    ['slide-up', '上滑浮現'],
                    ['typewriter', '打字機'],
                    ['none', '無動畫'],
                  ] as Array<[CaptionAnimation, string]>
                ).map(([anim, label]) => (
                  <button
                    key={anim}
                    className={`option-pill ${clip.caption.animation === anim ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, animation: anim },
                      }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>文字底樣式</span>
              </div>
              <div className="option-grid-2">
                {(
                  [
                    ['pill', '半透黑膠囊'],
                    ['box', '清爽白底條'],
                    ['shadow', '電影陰影'],
                    ['none', '純淨無底'],
                  ] as Array<[CaptionBgStyle, string]>
                ).map(([bg, label]) => (
                  <button
                    key={bg}
                    className={`option-pill ${clip.caption.bgStyle === bg ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, bgStyle: bg },
                      }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>字體大小</span>
                <span className="field-value tabular">{clip.caption.fontSize}px</span>
              </div>
              <input
                type="range"
                className="range-slider"
                min={24}
                max={68}
                step={2}
                value={clip.caption.fontSize}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({
                    ...c,
                    caption: { ...c.caption, fontSize: Number(e.target.value) },
                  }))
                }
              />

              <div className="field-label" style={{ marginTop: 12 }}>
                <span>文字顏色</span>
              </div>
              <div className="color-swatches">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={`color-swatch ${clip.caption.color === hex ? 'active' : ''}`}
                    style={{ background: hex }}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        caption: { ...c.caption, color: hex },
                      }))
                    }
                  />
                ))}
              </div>
            </AccordionSection>

            {/* Category 4: Timing & Video Audio */}
            <AccordionSection
              id="acc-section-timing"
              title={clip.type === 'video' ? '影片裁剪與原聲' : '片段停留秒數'}
              icon={<Clock size={14} />}
              summary={timingSummary}
              isOpen={openSections.timing}
              onToggle={() => toggleSection('timing')}
            >
              {clip.type === 'image' ? (
                <>
                  <div className="field-label">
                    <span>片段停留秒數</span>
                    <span className="field-value tabular">{clip.duration.toFixed(1)} 秒</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.5}
                    max={15}
                    step={0.1}
                    value={clip.duration}
                    onChange={(e) => {
                      const d = Number(e.target.value);
                      onUpdateClip(clip.id, (c) => ({ ...c, duration: d, trimEnd: d }));
                    }}
                  />
                </>
              ) : (
                <>
                  <div className="field-label">
                    <span>影片裁剪起點（Trim In）</span>
                    <span className="field-value tabular">{clip.trimStart.toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={Math.max(0, clip.trimEnd - 0.5)}
                    step={0.1}
                    value={clip.trimStart}
                    onChange={(e) => {
                      const start = Number(e.target.value);
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        trimStart: start,
                        duration: Math.max(0.5, Number((c.trimEnd - start).toFixed(2))),
                      }));
                    }}
                  />

                  <div className="field-label" style={{ marginTop: 10 }}>
                    <span>影片裁剪終點（Trim Out）</span>
                    <span className="field-value tabular">{clip.trimEnd.toFixed(1)}s</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={Math.min(srcDur, clip.trimStart + 0.5)}
                    max={srcDur}
                    step={0.1}
                    value={clip.trimEnd}
                    onChange={(e) => {
                      const end = Number(e.target.value);
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        trimEnd: end,
                        duration: Math.max(0.5, Number((end - c.trimStart).toFixed(2))),
                      }));
                    }}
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
                      onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, muted: !c.muted }))}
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
                        onChange={(e) =>
                          onUpdateClip(clip.id, (c) => ({ ...c, volume: Number(e.target.value) }))
                        }
                      />
                    </>
                  )}
                </>
              )}
            </AccordionSection>

            {/* Category 5: EXIF Date & Location */}
            <AccordionSection
              id="acc-section-exif"
              title="日期與地點"
              icon={<MapPin size={14} />}
              summary={exifSummary}
              isOpen={openSections.exif}
              onToggle={() => toggleSection('exif')}
            >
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
            </AccordionSection>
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
          <br />• 點擊時間軸任意相片，可按分類展開拼貼、背景、字幕或運鏡設定。
          <br />• 拼貼內每一個子格子都可獨立設定運鏡與背景（填滿／模糊／18 款圖案背景）。
          <br />• 按鍵盤 <strong>Space</strong> 可快速播放／暫停預覽。
        </div>
      </div>
    </aside>
  );
};
