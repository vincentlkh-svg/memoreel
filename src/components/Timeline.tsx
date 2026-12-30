import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  Film,
  Music,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AudioTrackConfig, ClipItem, SelectionTarget, TimelineLayout } from '../types';
import { getActiveCaptionCount } from '../types';
import { clamp, formatTimecode } from '../utils/format';

interface TimelineProps {
  layout: TimelineLayout;
  thumbUrls: Record<string, string>;
  audioTrack: AudioTrackConfig | null;
  waveformPeaks: number[];
  currentTime: number;
  selection: SelectionTarget;
  multiSelectMode: boolean;
  selectedClipIds: string[];
  onSeek: (time: number) => void;
  onSelect: (target: SelectionTarget) => void;
  onToggleMultiSelectMode: () => void;
  onToggleClipSelection: (clipId: string) => void;
  onSelectAllClips: () => void;
  onBatchDeleteClips: () => void;
  onReorderClips: (fromIndex: number, toIndex: number) => void;
  onResizeClip: (clipId: string, newDuration: number, trimStartDelta?: number) => void;
  onQuickAddMedia: () => void;
  onInsertMediaAt: (index: number) => void;
  onSplitAtPlayhead: () => void;
  onSelectMusicTab?: () => void;
}

export const Timeline: React.FC<TimelineProps> = ({
  layout,
  thumbUrls,
  audioTrack,
  waveformPeaks,
  currentTime,
  selection,
  multiSelectMode,
  selectedClipIds,
  onSeek,
  onSelect,
  onToggleMultiSelectMode,
  onToggleClipSelection,
  onSelectAllClips,
  onBatchDeleteClips,
  onReorderClips,
  onResizeClip,
  onQuickAddMedia,
  onInsertMediaAt,
  onSplitAtPlayhead,
}) => {
  // Pixels per second: supports zooming out to 10px/s for 10-minute timelines, or in to 110px/s
  const [pxPerSec, setPxPerSec] = useState(44);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedSet = useMemo(() => new Set(selectedClipIds), [selectedClipIds]);
  const canSplitNow = layout.slots.some(
    (s) => currentTime >= s.start + 0.4 && currentTime <= s.end - 0.4
  );

  // Target index for "於此處插入": right after selected clip, or after playhead slot, or at end
  const contextualInsertIndex = useMemo(() => {
    if (selection?.kind === 'clip') {
      const idx = layout.slots.findIndex((s) => s.clip.id === selection.clipId);
      if (idx >= 0) return idx + 1;
    }
    const atPlayhead = layout.slots.findIndex(
      (s) => currentTime >= s.start && currentTime <= s.end
    );
    if (atPlayhead >= 0) return atPlayhead + 1;
    return layout.slots.length;
  }, [layout.slots, selection, currentTime]);

  const displayDuration = Math.max(layout.totalDuration + 6, 20);
  const canvasWidth = Math.max(760, Math.ceil(displayDuration * pxPerSec) + 64);

  // Adaptive ruler tick interval so ticks never collide even on 10-minute zoomed-out timelines
  const tickStep = useMemo(() => {
    if (pxPerSec < 16) return 15;
    if (pxPerSec < 28) return 10;
    if (pxPerSec < 50) return 5;
    if (pxPerSec < 85) return 2;
    return 1;
  }, [pxPerSec]);

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let t = 0; t <= displayDuration; t += tickStep) {
      arr.push(t);
    }
    return arr;
  }, [displayDuration, tickStep]);

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = canvasRef.current;
    if (!el) return;
    const seekFromClientX = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      const x = Math.max(0, clientX - rect.left);
      const t = clamp(x / pxPerSec, 0, Math.max(0, layout.totalDuration));
      onSeek(t);
    };

    seekFromClientX(e.clientX);
    const onMove = (ev: PointerEvent) => seekFromClientX(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (
    e: React.PointerEvent,
    clip: ClipItem,
    edge: 'left' | 'right'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const initDur = clip.duration;
    const isCollage = Boolean(clip.collageLayout && clip.collageLayout !== 'single');
    const maxSource = clip.sourceDuration ?? 30;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dt = dx / pxPerSec;

      if (edge === 'right') {
        const maxDur = !isCollage && clip.type === 'video' ? Math.max(0.5, maxSource - clip.trimStart) : 60;
        const nextDur = Number(clamp(initDur + dt, 0.5, maxDur).toFixed(1));
        onResizeClip(clip.id, nextDur);
      } else if (!isCollage && clip.type === 'video') {
        const delta = clamp(dt, -clip.trimStart, initDur - 0.5);
        const nextDur = Number((initDur - delta).toFixed(1));
        onResizeClip(clip.id, nextDur, Number(delta.toFixed(1)));
      } else {
        const nextDur = Number(clamp(initDur - dt, 0.5, 60).toFixed(1));
        onResizeClip(clip.id, nextDur);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const audioBarStyle = useMemo(() => {
    if (!audioTrack) return null;
    const start = audioTrack.startOffset;
    const segDur = Math.max(0.5, audioTrack.trimEnd - audioTrack.trimStart);
    const visualDur = audioTrack.loop
      ? Math.max(layout.totalDuration - start, 4)
      : Math.min(Math.max(layout.totalDuration, segDur), segDur);
    return {
      left: Math.round(start * pxPerSec),
      width: Math.max(60, Math.round(visualDur * pxPerSec)),
    };
  }, [audioTrack, layout.totalDuration, pxPerSec]);

  return (
    <section className="timeline-dock" aria-label="時間軸編輯區">
      <div className="timeline-toolbar">
        <div className="timeline-toolbar-left">
          <button id="btn-timeline-add" className="btn btn-secondary btn-sm" onClick={onQuickAddMedia}>
            <Plus size={14} />
            加入素材
          </button>
          {layout.slots.length > 0 && (
            <button
              id="btn-timeline-insert-here"
              className="btn btn-secondary btn-sm"
              title={`於第 ${contextualInsertIndex} 個位置插入新相片或影片`}
              onClick={() => onInsertMediaAt(contextualInsertIndex)}
            >
              <Plus size={13} />
              插入新畫面
            </button>
          )}
          <button
            id="btn-timeline-split"
            className="btn btn-secondary btn-sm"
            disabled={!canSplitNow}
            title="在目前播放頭位置將影片或相片一分為二"
            onClick={onSplitAtPlayhead}
          >
            <Scissors size={13} />
            剪開片段
          </button>
          {layout.slots.length > 0 && (
            <button
              id="btn-timeline-multiselect"
              className={`btn btn-sm ${multiSelectMode ? 'btn-primary' : 'btn-secondary'}`}
              title="切換多選模式以一併刪除多個畫面（亦可按住 Ctrl / Cmd 點選片段）"
              onClick={onToggleMultiSelectMode}
            >
              <CheckSquare size={13} />
              {multiSelectMode ? '結束多選' : '多選'}
            </button>
          )}
          {(multiSelectMode || selectedClipIds.length > 0) && layout.slots.length > 0 && (
            <>
              <button
                id="btn-timeline-select-all"
                className="btn btn-ghost btn-sm"
                onClick={onSelectAllClips}
              >
                全選
              </button>
              <button
                id="btn-timeline-batch-delete"
                className="btn btn-sm"
                style={{
                  background: selectedClipIds.length > 0 ? 'var(--danger)' : '#fca5a5',
                  color: '#fff',
                  border: 'none',
                }}
                disabled={selectedClipIds.length === 0}
                onClick={onBatchDeleteClips}
              >
                <Trash2 size={13} />
                刪除已選 ({selectedClipIds.length})
              </button>
            </>
          )}
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }} className="tabular">
            共 {layout.slots.length} 個片段 · 總長 {formatTimecode(layout.totalDuration)}
          </span>
        </div>

        <div className="timeline-toolbar-right">
          <div className="timeline-zoom">
            <ZoomOut size={14} />
            <input
              id="input-timeline-zoom"
              type="range"
              min={10}
              max={110}
              step={2}
              value={pxPerSec}
              onChange={(e) => setPxPerSec(Number(e.target.value))}
              title="調整時間軸縮放比例（剪長片時可縮小總覽）"
            />
            <ZoomIn size={14} />
          </div>
        </div>
      </div>

      <div className="timeline-body">
        <div className="timeline-track-headers">
          <div className="track-header-ruler" />
          <div className="track-header-row track-header-video">
            <Film size={14} />
            畫面軌
          </div>
          <div className="track-header-row track-header-audio">
            <Music size={14} />
            音樂軌
          </div>
        </div>

        <div className="timeline-scroll" ref={scrollRef}>
          <div className="timeline-canvas" ref={canvasRef} style={{ width: canvasWidth }}>
            {/* Ruler */}
            <div className="timeline-ruler" onPointerDown={handleRulerPointerDown}>
              {ticks.map((t) => (
                <div
                  key={t}
                  className="ruler-tick tabular"
                  style={{ left: Math.round(t * pxPerSec) }}
                >
                  {formatTimecode(t)}
                </div>
              ))}
            </div>

            {/* Video / Photo Track */}
            <div
              className="timeline-track-lane lane-video"
              onClick={(e) => {
                if (e.target === e.currentTarget) onSelect(null);
              }}
            >
              {/* Insert at very start (index 0) */}
              {layout.slots.length > 0 && (
                <button
                  id="btn-tl-insert-0"
                  type="button"
                  className="tl-insert-btn"
                  style={{ left: 10 }}
                  title="於最開頭（第 1 個位置）插入新畫面"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInsertMediaAt(0);
                  }}
                >
                  <Plus size={12} />
                </button>
              )}

              {layout.slots.map((slot, idx) => {
                const { clip } = slot;
                const left = Math.round(slot.start * pxPerSec);
                const width = Math.max(44, Math.round(slot.duration * pxPerSec));
                const isSelected =
                  !multiSelectMode && selection?.kind === 'clip' && selection.clipId === clip.id;
                const isMultiChecked = selectedSet.has(clip.id);
                const thumb = thumbUrls[clip.assetId];

                return (
                  <React.Fragment key={clip.id}>
                    <div
                      className={`tl-clip ${isSelected ? 'selected' : ''} ${
                        isMultiChecked ? 'multi-selected' : ''
                      } ${dragIndex === idx ? 'dragging' : ''}`}
                      style={{ left, width }}
                      draggable={!multiSelectMode}
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIndex !== null && dragIndex !== idx) {
                          onReorderClips(dragIndex, idx);
                        }
                        setDragIndex(null);
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (multiSelectMode || e.metaKey || e.ctrlKey) {
                          onToggleClipSelection(clip.id);
                          return;
                        }
                        onSelect({ kind: 'clip', clipId: clip.id });
                        onSeek(slot.start + Math.min(0.6, slot.duration * 0.25));
                      }}
                    >
                      {(multiSelectMode || isMultiChecked) && (
                        <span className={`tl-multi-badge ${isMultiChecked ? 'checked' : ''}`}>
                          {isMultiChecked && <Check size={11} strokeWidth={3} />}
                        </span>
                      )}

                      {thumb && (
                        <div
                          className="tl-clip-bg"
                          style={{ backgroundImage: `url(${thumb})` }}
                        />
                      )}
                      {thumb && width > 84 && (
                        <img className="tl-clip-thumb" src={thumb} alt={clip.name} draggable={false} />
                      )}

                      <div className="tl-clip-content">
                        <div className="tl-clip-name">{clip.name}</div>
                        <div className="tl-clip-tags tabular">
                          <span className="tl-tag">{clip.duration.toFixed(1)}s</span>
                          {clip.collageLayout && clip.collageLayout !== 'single' && (
                            <span className="tl-tag" title="拼貼片段">
                              {clip.collageLayout === 'grid-3x3'
                                ? '9格'
                                : clip.collageLayout === 'grid-2x2'
                                  ? '4格'
                                  : clip.collageLayout === 'split-3v' ||
                                      clip.collageLayout === 'split-3h' ||
                                      clip.collageLayout === 'grid-1-2'
                                    ? '3格'
                                    : '雙格'}
                            </span>
                          )}
                          {getActiveCaptionCount(clip) > 0 && (
                            <span className="tl-tag" title="已設定字幕">
                              <Type size={10} />
                              {getActiveCaptionCount(clip) > 1
                                ? `${getActiveCaptionCount(clip)}字`
                                : '字'}
                            </span>
                          )}
                          {(() => {
                            const isCol = Boolean(clip.collageLayout && clip.collageLayout !== 'single');
                            if (!isCol) {
                              return clip.type === 'video' ? (
                                <span className="tl-tag" title={clip.muted ? '已靜音' : '保留原聲'}>
                                  {clip.muted ? <VolumeX size={10} /> : <Volume2 size={10} />}
                                </span>
                              ) : null;
                            }
                            const cellsList = clip.collageCells ?? [];
                            let hasAnyVid = false;
                            let hasSound = false;
                            for (let ci = 0; ci < cellsList.length; ci++) {
                              const cell = cellsList[ci];
                              if (!cell) continue;
                              const isPrimary =
                                ci === 0 && cell.assetId === clip.assetId && clip.type === 'video';
                              const isVid = cell.mediaType === 'video' || isPrimary;
                              if (!isVid) continue;
                              hasAnyVid = true;
                              if (isPrimary ? !clip.muted : cell.muted === false) {
                                hasSound = true;
                              }
                            }
                            if (!hasAnyVid) return null;
                            return (
                              <span className="tl-tag" title={hasSound ? '拼貼含影片原聲' : '拼貼影片已靜音'}>
                                {hasSound ? <Volume2 size={10} /> : <VolumeX size={10} />}
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      <div
                        className="tl-resize-handle left"
                        title="拖拉調整起始長度"
                        onPointerDown={(e) => startResize(e, clip, 'left')}
                      />
                      <div
                        className="tl-resize-handle right"
                        title="拖拉調整片段長度"
                        onPointerDown={(e) => startResize(e, clip, 'right')}
                      />
                    </div>

                    {/* Between-clips insert & transition controls */}
                    {idx < layout.slots.length - 1 && (
                      <>
                        <button
                          id={`btn-tl-insert-${idx + 1}`}
                          type="button"
                          className="tl-insert-btn"
                          style={{
                            left: Math.round(
                              (slot.end - slot.effectiveTransitionOut / 2) * pxPerSec
                            ),
                          }}
                          title={`於第 ${idx + 1} 與第 ${idx + 2} 個畫面之間插入新畫面`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onInsertMediaAt(idx + 1);
                          }}
                        >
                          <Plus size={12} />
                        </button>
                        <button
                          type="button"
                          className={`tl-transition-btn ${
                            clip.transitionOut !== 'none' ? 'has-effect' : ''
                          } ${
                            selection?.kind === 'transition' && selection.clipId === clip.id
                              ? 'active'
                              : ''
                          }`}
                          style={{
                            left: Math.round(
                              (slot.end - slot.effectiveTransitionOut / 2) * pxPerSec
                            ),
                          }}
                          title={`轉場設定：${clip.transitionOut === 'none' ? '無' : clip.transitionOut}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect({ kind: 'transition', clipId: clip.id });
                            onSeek(
                              Math.max(0, slot.end - Math.max(0.25, slot.effectiveTransitionOut / 2))
                            );
                          }}
                        >
                          <Sparkles size={12} />
                        </button>
                      </>
                    )}
                  </React.Fragment>
                );
              })}

              {/* Insert at end of track */}
              {layout.slots.length > 0 && (
                <button
                  id="btn-tl-insert-end"
                  type="button"
                  className="tl-insert-btn edge-end"
                  style={{
                    left: Math.round(layout.totalDuration * pxPerSec) + 12,
                  }}
                  title="於結尾插入新畫面"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInsertMediaAt(layout.slots.length);
                  }}
                >
                  <Plus size={14} />
                </button>
              )}
            </div>

            {/* Audio Track */}
            <div className="timeline-track-lane lane-audio">
              {audioTrack && audioBarStyle ? (
                <div
                  id="timeline-audio-bar"
                  className={`tl-audio-bar ${selection?.kind === 'audio' ? 'selected' : ''}`}
                  style={{ left: audioBarStyle.left, width: audioBarStyle.width }}
                  onClick={() => onSelect({ kind: 'audio' })}
                >
                  <div className="tl-waveform">
                    {(waveformPeaks.length > 0 ? waveformPeaks : Array(48).fill(0.45)).map(
                      (peak, i) => (
                        <div
                          key={i}
                          className="tl-waveform-bar"
                          style={{ height: `${Math.round(clamp(peak, 0.12, 1) * 76)}%` }}
                        />
                      )
                    )}
                  </div>
                  <div className="tl-audio-label">
                    <Music size={12} />
                    {audioTrack.name} · {Math.round(audioTrack.volume * 100)}%
                    {audioTrack.loop ? ' · 循環' : ''}
                  </div>
                </div>
              ) : (
                <div className="tl-audio-empty">
                  尚未加入背景音樂 —— 可於左欄「音樂配樂」選擇內置配樂或上傳 MP3 / M4A
                </div>
              )}
            </div>

            {/* Playhead */}
            <div
              className="tl-playhead"
              style={{ left: Math.round(currentTime * pxPerSec) }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
