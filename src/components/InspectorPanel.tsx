import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Calendar,
  Copy,
  Globe,
  MapPin,
  Music,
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
  CaptionAnimation,
  CaptionBgStyle,
  CaptionFont,
  CaptionGridPosition,
  ClipItem,
  ColorFilter,
  FitMode,
  KenBurnsCustomConfig,
  KenBurnsType,
  SelectionTarget,
  TransitionType,
} from '../types';
import { DEFAULT_KEN_BURNS_CUSTOM, normalizeCaptionPosition } from '../types';
import { clamp, formatDateShort } from '../utils/format';
import { reverseGeocodeOnline } from '../utils/location';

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

const KEN_BURNS_OPTIONS: Array<{ value: KenBurnsType; label: string }> = [
  { value: 'auto', label: '自動交替' },
  { value: 'zoom-in', label: '緩慢推近' },
  { value: 'zoom-out', label: '緩慢拉遠' },
  { value: 'pan-left', label: '向左平移' },
  { value: 'pan-right', label: '向右平移' },
  { value: 'custom', label: '自訂運鏡' },
  { value: 'none', label: '靜止' },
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
  onApplyTransitionToAll,
  onUpdateAudio,
  onRemoveAudio,
  onChangeGlobalFilter,
  onNotify,
}) => {
  const [resolvingLocId, setResolvingLocId] = useState<string | null>(null);
  const kbPadRef = useRef<HTMLDivElement | null>(null);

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

  // 3. Clip Inspector
  if (selection?.kind === 'clip') {
    const clipIdx = clips.findIndex((c) => c.id === selection.clipId);
    const clip = clipIdx >= 0 ? clips[clipIdx] : null;
    if (clip) {
      const srcDur = clip.sourceDuration ?? clip.duration;
      const gridPos = normalizeCaptionPosition(clip.caption.position);
      const offsetX = clip.caption.offsetX ?? 0;
      const offsetY = clip.caption.offsetY ?? 0;
      const kbCustom: KenBurnsCustomConfig = clip.kenBurnsCustom ?? DEFAULT_KEN_BURNS_CUSTOM;

      const updateKbCustom = (patch: Partial<KenBurnsCustomConfig>) => {
        onUpdateClip(clip.id, (c) => ({
          ...c,
          kenBurns: 'custom',
          kenBurnsCustom: {
            ...(c.kenBurnsCustom ?? DEFAULT_KEN_BURNS_CUSTOM),
            ...patch,
          },
        }));
      };

      const startDragKbPoint = (e: React.PointerEvent, point: 'start' | 'end') => {
        e.stopPropagation();
        e.preventDefault();
        const pad = kbPadRef.current;
        if (!pad) return;

        const applyFromEvent = (clientX: number, clientY: number) => {
          const rect = pad.getBoundingClientRect();
          const nx = clamp(((clientX - rect.left) / rect.width) * 200 - 100, -100, 100);
          const ny = clamp(((clientY - rect.top) / rect.height) * 200 - 100, -100, 100);
          if (point === 'start') {
            updateKbCustom({ startX: Math.round(nx), startY: Math.round(ny) });
            onPreviewClipProgress(clip.id, 0.02);
          } else {
            updateKbCustom({ endX: Math.round(nx), endY: Math.round(ny) });
            onPreviewClipProgress(clip.id, 0.98);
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

      const startPctX = (kbCustom.startX + 100) / 2;
      const startPctY = (kbCustom.startY + 100) / 2;
      const endPctX = (kbCustom.endX + 100) / 2;
      const endPctY = (kbCustom.endY + 100) / 2;

      return (
        <aside className="panel panel-right">
          <div className="inspector-header">
            <h3>
              <Sliders size={15} style={{ color: 'var(--accent)' }} />
              {clip.type === 'video' ? '影片片段設定' : '相片片段設定'}
            </h3>
            <div style={{ display: 'flex', gap: 2 }}>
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

          <div className="panel-scroll">
            {/* Timing / Trim */}
            <div className="inspector-section">
              {clip.type === 'image' ? (
                <>
                  <div className="field-label">
                    <span>相片停留秒數</span>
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
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                    已選片段長度：{clip.duration.toFixed(1)} 秒（原片 {srcDur.toFixed(1)} 秒）
                  </div>
                </>
              )}
            </div>

            {/* Video Audio */}
            {clip.type === 'video' && (
              <div className="inspector-section">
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
              </div>
            )}

            {/* Date & Location Metadata */}
            <div className="inspector-section">
              <div className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MapPin size={13} />
                  拍攝日期與地點（EXIF）
                </span>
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

            {/* Caption */}
            <div className="inspector-section">
              <div className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Type size={13} />
                  回憶字幕 Caption
                </span>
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

              {/* 9-Grid Position Matrix */}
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

              {/* Fine-tune X/Y Position Sliders */}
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
            </div>

            {/* Framing & Ken Burns & Filter */}
            <div className="inspector-section">
              <div className="field-label">
                <span>畫面適配模式</span>
              </div>
              <div className="option-grid-3">
                {(
                  [
                    ['cover', '填滿裁切'],
                    ['blur', '模糊背景'],
                    ['frame', '留白相框'],
                  ] as Array<[FitMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    className={`option-pill ${clip.fitMode === mode ? 'active' : ''}`}
                    onClick={() => onUpdateClip(clip.id, (c) => ({ ...c, fitMode: mode }))}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {clip.type === 'image' && (
                <>
                  <div className="field-label" style={{ marginTop: 14 }}>
                    <span>Ken Burns 動態運鏡</span>
                  </div>
                  <div className="option-grid-2">
                    {KEN_BURNS_OPTIONS.map((kb) => (
                      <button
                        key={kb.value}
                        id={`btn-kb-${kb.value}`}
                        className={`option-pill ${clip.kenBurns === kb.value ? 'active' : ''}`}
                        onClick={() =>
                          onUpdateClip(clip.id, (c) => ({
                            ...c,
                            kenBurns: kb.value,
                            kenBurnsCustom: c.kenBurnsCustom ?? { ...DEFAULT_KEN_BURNS_CUSTOM },
                          }))
                        }
                      >
                        {kb.label}
                      </button>
                    ))}
                  </div>

                  {/* Interactive Custom Ken Burns Path Editor */}
                  {clip.kenBurns === 'custom' && (
                    <div className="kb-custom-box" id="panel-kb-custom">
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
                          id="btn-kb-swap"
                          type="button"
                          className="chip-btn"
                          style={{ padding: '2px 7px', fontSize: 11 }}
                          title="對調起點與終點"
                          onClick={() =>
                            updateKbCustom({
                              startScale: kbCustom.endScale,
                              startX: kbCustom.endX,
                              startY: kbCustom.endY,
                              endScale: kbCustom.startScale,
                              endX: kbCustom.startX,
                              endY: kbCustom.startY,
                            })
                          }
                        >
                          <ArrowLeftRight size={10} />
                          對調
                        </button>
                      </div>

                      <div className="kb-pad" ref={kbPadRef}>
                        {thumbUrls[clip.assetId] && (
                          <img
                            className="kb-pad-bg"
                            src={thumbUrls[clip.assetId]}
                            alt={clip.name}
                            draggable={false}
                          />
                        )}
                        <div className="kb-pad-grid" />
                        <svg className="kb-pad-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
                          <defs>
                            <marker
                              id="kb-arrow"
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
                            markerEnd="url(#kb-arrow)"
                          />
                        </svg>

                        <div
                          className="kb-handle start"
                          style={{ left: `${startPctX}%`, top: `${startPctY}%` }}
                          title="拖動設定起始焦點"
                          onPointerDown={(e) => startDragKbPoint(e, 'start')}
                        >
                          起
                        </div>
                        <div
                          className="kb-handle end"
                          style={{ left: `${endPctX}%`, top: `${endPctY}%` }}
                          title="拖動設定完結焦點"
                          onPointerDown={(e) => startDragKbPoint(e, 'end')}
                        >
                          終
                        </div>
                      </div>

                      {/* Start frame controls */}
                      <div className="kb-subcard">
                        <div className="kb-subhead">
                          <span>
                            <span className="dot-badge" style={{ background: 'var(--accent)' }} />
                            起始畫面
                          </span>
                          <button
                            id="btn-kb-preview-start"
                            type="button"
                            className="chip-btn"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={() => onPreviewClipProgress(clip.id, 0.02)}
                          >
                            預覽起點
                          </button>
                        </div>
                        <div className="field-label" style={{ marginBottom: 2 }}>
                          <span style={{ fontWeight: 500, fontSize: 11.5 }}>起始縮放</span>
                          <span className="field-value tabular">
                            {kbCustom.startScale.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          className="range-slider"
                          min={1}
                          max={1.8}
                          step={0.02}
                          value={kbCustom.startScale}
                          onChange={(e) => {
                            updateKbCustom({ startScale: Number(e.target.value) });
                            onPreviewClipProgress(clip.id, 0.02);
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
                            X: {kbCustom.startX}%
                            <input
                              type="range"
                              className="range-slider"
                              min={-100}
                              max={100}
                              step={5}
                              value={kbCustom.startX}
                              onChange={(e) => {
                                updateKbCustom({ startX: Number(e.target.value) });
                                onPreviewClipProgress(clip.id, 0.02);
                              }}
                            />
                          </label>
                          <label>
                            Y: {kbCustom.startY}%
                            <input
                              type="range"
                              className="range-slider"
                              min={-100}
                              max={100}
                              step={5}
                              value={kbCustom.startY}
                              onChange={(e) => {
                                updateKbCustom({ startY: Number(e.target.value) });
                                onPreviewClipProgress(clip.id, 0.02);
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      {/* End frame controls */}
                      <div className="kb-subcard">
                        <div className="kb-subhead">
                          <span>
                            <span className="dot-badge" style={{ background: 'var(--warm)' }} />
                            完結畫面
                          </span>
                          <button
                            id="btn-kb-preview-end"
                            type="button"
                            className="chip-btn"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={() => onPreviewClipProgress(clip.id, 0.98)}
                          >
                            預覽終點
                          </button>
                        </div>
                        <div className="field-label" style={{ marginBottom: 2 }}>
                          <span style={{ fontWeight: 500, fontSize: 11.5 }}>完結縮放</span>
                          <span className="field-value tabular">
                            {kbCustom.endScale.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          className="range-slider"
                          min={1}
                          max={1.8}
                          step={0.02}
                          value={kbCustom.endScale}
                          onChange={(e) => {
                            updateKbCustom({ endScale: Number(e.target.value) });
                            onPreviewClipProgress(clip.id, 0.98);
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
                            X: {kbCustom.endX}%
                            <input
                              type="range"
                              className="range-slider"
                              min={-100}
                              max={100}
                              step={5}
                              value={kbCustom.endX}
                              onChange={(e) => {
                                updateKbCustom({ endX: Number(e.target.value) });
                                onPreviewClipProgress(clip.id, 0.98);
                              }}
                            />
                          </label>
                          <label>
                            Y: {kbCustom.endY}%
                            <input
                              type="range"
                              className="range-slider"
                              min={-100}
                              max={100}
                              step={5}
                              value={kbCustom.endY}
                              onChange={(e) => {
                                updateKbCustom({ endY: Number(e.target.value) });
                                onPreviewClipProgress(clip.id, 0.98);
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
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
          <br />• 點擊時間軸上任意片段，可調整秒數、裁剪影片、設定九宮格字幕位置與自訂 Ken Burns 運鏡。
          <br />• 相片如含 GPS 資訊，會自動讀取並顯示拍攝地點。
          <br />• 按鍵盤 <strong>Space</strong> 可快速播放／暫停預覽。
        </div>
      </div>
    </aside>
  );
};
