import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CalendarArrowUp,
  Check,
  CheckSquare,
  Film,
  GripVertical,
  Image as ImageIcon,
  LayoutGrid,
  MapPin,
  Music,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AudioTrackConfig, BuiltinTrackId, ClipItem } from '../types';
import { getClipDisplayKind } from '../types';
import { BUILTIN_TRACKS } from '../engine/musicSynth';
import { formatDateShort } from '../utils/format';

interface MediaSidebarProps {
  clips: ClipItem[];
  thumbUrls: Record<string, string>;
  selectedClipId: string | null;
  multiSelectMode: boolean;
  selectedClipIds: string[];
  audioTrack: AudioTrackConfig | null;
  auditioningId: string | null;
  importing: boolean;
  onUploadMedia: (files: FileList | File[]) => void;
  onInsertMediaAt: (index: number) => void;
  onSelectClip: (clipId: string) => void;
  onToggleMultiSelectMode: () => void;
  onToggleClipSelection: (clipId: string) => void;
  onSelectAllClips: () => void;
  onClearMultiSelection: () => void;
  onBatchDeleteClips: () => void;
  onReorderClips: (fromIndex: number, toIndex: number) => void;
  onSortByDate: () => void;
  onToggleAllDateBadges: () => void;
  onToggleAllLocationBadges: () => void;
  onAuditionBuiltin: (trackId: BuiltinTrackId) => void;
  onApplyBuiltinTrack: (trackId: BuiltinTrackId) => void;
  onUploadAudio: (file: File) => void;
}

export const MediaSidebar: React.FC<MediaSidebarProps> = ({
  clips,
  thumbUrls,
  selectedClipId,
  multiSelectMode,
  selectedClipIds,
  audioTrack,
  auditioningId,
  importing,
  onUploadMedia,
  onInsertMediaAt,
  onSelectClip,
  onToggleMultiSelectMode,
  onToggleClipSelection,
  onSelectAllClips,
  onClearMultiSelection,
  onBatchDeleteClips,
  onReorderClips,
  onSortByDate,
  onToggleAllDateBadges,
  onToggleAllLocationBadges,
  onAuditionBuiltin,
  onApplyBuiltinTrack,
  onUploadAudio,
}) => {
  const [tab, setTab] = useState<'media' | 'music'>('media');
  const [musicFilter, setMusicFilter] = useState<'all' | 'upbeat' | 'gentle'>('all');
  const [dragOver, setDragOver] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const allHaveDateBadge = clips.length > 0 && clips.every((c) => c.caption.showDateBadge);
  const clipsWithLocation = clips.filter((c) => Boolean(c.locationName?.trim()));
  const allHaveLocationBadge =
    clipsWithLocation.length > 0 &&
    clipsWithLocation.every((c) => Boolean(c.caption.showLocationBadge));
  const selectedSet = useMemo(() => new Set(selectedClipIds), [selectedClipIds]);
  const allSelected = clips.length > 0 && selectedClipIds.length === clips.length;

  const filteredTracks = useMemo(() => {
    if (musicFilter === 'all') return BUILTIN_TRACKS;
    return BUILTIN_TRACKS.filter((t) => t.category === musicFilter);
  }, [musicFilter]);

  const upbeatCount = BUILTIN_TRACKS.filter((t) => t.category === 'upbeat').length;
  const gentleCount = BUILTIN_TRACKS.filter((t) => t.category === 'gentle').length;

  return (
    <aside className="panel panel-left">
      <div className="panel-tabs">
        <button
          id="tab-media-library"
          className={`panel-tab ${tab === 'media' ? 'active' : ''}`}
          onClick={() => setTab('media')}
        >
          <ImageIcon size={15} />
          素材 ({clips.length})
        </button>
        <button
          id="tab-music-library"
          className={`panel-tab ${tab === 'music' ? 'active' : ''}`}
          onClick={() => setTab('music')}
        >
          <Music size={15} />
          音樂配樂 ({BUILTIN_TRACKS.length})
        </button>
      </div>

      {tab === 'media' ? (
        <div className="panel-scroll">
          <input
            ref={mediaInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadMedia(e.target.files);
              }
              e.target.value = '';
            }}
          />

          <div
            id="dropzone-media"
            className={`upload-dropzone ${dragOver ? 'drag-over' : ''}`}
            onClick={() => mediaInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                onUploadMedia(e.dataTransfer.files);
              }
            }}
          >
            <Upload size={20} style={{ color: 'var(--accent)' }} />
            <div className="upload-dropzone-title">
              {importing ? '正在讀取相片日期與地點...' : '點擊或拖放加入相片／影片'}
            </div>
            <div className="upload-dropzone-sub">自動讀取 EXIF 拍攝日期與 GPS 地點</div>
          </div>

          {clips.length > 0 && (
            <div className="batch-bar">
              <button
                id="btn-toggle-multiselect"
                className={`chip-btn ${multiSelectMode ? 'active' : ''}`}
                title="一併勾選多個畫面作批次刪除"
                onClick={onToggleMultiSelectMode}
              >
                <CheckSquare size={13} />
                {multiSelectMode ? '結束多選' : '多選刪除'}
              </button>
              <button
                id="btn-insert-at-start"
                className="chip-btn"
                title="於最開頭（第 1 個位置）插入新相片或影片"
                onClick={() => onInsertMediaAt(0)}
              >
                <Plus size={13} />
                開頭插入
              </button>
              <button
                id="btn-sort-exif"
                className="chip-btn"
                title="依 EXIF 拍攝日期由早到晚排列"
                onClick={onSortByDate}
              >
                <CalendarArrowUp size={13} />
                按日期排序
              </button>
              <button
                id="btn-batch-date-badge"
                className={`chip-btn ${allHaveDateBadge ? 'active' : ''}`}
                onClick={onToggleAllDateBadges}
              >
                <Calendar size={13} />
                {allHaveDateBadge ? '隱藏日期' : '顯示日期'}
              </button>
              <button
                id="btn-batch-location-badge"
                className={`chip-btn ${allHaveLocationBadge ? 'active' : ''}`}
                disabled={clipsWithLocation.length === 0}
                title={
                  clipsWithLocation.length > 0
                    ? '批次開關所有含地點相片的地點標記'
                    : '目前沒有含地點資訊的相片（可於右側手動填入）'
                }
                onClick={onToggleAllLocationBadges}
              >
                <MapPin size={13} />
                {allHaveLocationBadge ? '隱藏地點' : '顯示地點'}
              </button>
            </div>
          )}

          {multiSelectMode && clips.length > 0 && (
            <div className="multiselect-bar" id="panel-multiselect-bar">
              <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                <button
                  id="btn-multiselect-all"
                  type="button"
                  className="chip-btn"
                  style={{ padding: '3px 8px', fontSize: 11.5 }}
                  onClick={allSelected ? onClearMultiSelection : onSelectAllClips}
                >
                  {allSelected ? '取消全選' : '全選'}
                </button>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }} className="tabular">
                  已選 {selectedClipIds.length} 個
                </span>
              </div>
              <button
                id="btn-multiselect-delete"
                type="button"
                className="btn btn-sm"
                style={{
                  background: selectedClipIds.length > 0 ? 'var(--danger)' : '#fca5a5',
                  color: '#fff',
                  border: 'none',
                  padding: '4px 10px',
                  fontSize: 11.5,
                }}
                disabled={selectedClipIds.length === 0}
                onClick={onBatchDeleteClips}
              >
                <Trash2 size={12} />
                刪除已選 ({selectedClipIds.length})
              </button>
            </div>
          )}

          {!multiSelectMode && clips.length > 1 && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6 }}>
              提示：可上下拖曳畫面調整播放次序
            </div>
          )}

          <div className="media-list">
            {clips.map((clip, idx) => {
              const kind = getClipDisplayKind(clip);
              const kindLabel = kind === 'collage' ? '拼貼' : kind === 'video' ? '影片' : '相片';
              const isChecked = selectedSet.has(clip.id);
              const isDraggingThis = dragIdx === idx;
              const isDropAbove = dragIdx !== null && dragOverIdx === idx && dragIdx > idx;
              const isDropBelow = dragIdx !== null && dragOverIdx === idx && dragIdx < idx;
              return (
                <div
                  key={clip.id}
                  draggable={!multiSelectMode}
                  className={`media-item ${
                    !multiSelectMode && selectedClipId === clip.id ? 'selected' : ''
                  } ${isChecked ? 'multi-selected' : ''} ${
                    isDraggingThis ? 'dragging' : ''
                  } ${isDropAbove ? 'drop-above' : ''} ${isDropBelow ? 'drop-below' : ''}`}
                  onDragStart={(e) => {
                    if (multiSelectMode) return;
                    setDragIdx(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragOver={(e) => {
                    if (multiSelectMode || dragIdx === null) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    if (multiSelectMode) return;
                    e.preventDefault();
                    const fromIdx =
                      dragIdx !== null ? dragIdx : Number(e.dataTransfer.getData('text/plain'));
                    if (Number.isInteger(fromIdx) && fromIdx !== idx) {
                      onReorderClips(fromIdx, idx);
                    }
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onClick={() => {
                    if (multiSelectMode) {
                      onToggleClipSelection(clip.id);
                    } else {
                      onSelectClip(clip.id);
                    }
                  }}
                >
                  {multiSelectMode ? (
                    <span className={`media-check ${isChecked ? 'checked' : ''}`}>
                      {isChecked && <Check size={12} strokeWidth={3} />}
                    </span>
                  ) : (
                    <span className="media-drag-grip" title="按住拖曳移動次序">
                      <GripVertical size={13} />
                    </span>
                  )}

                  {thumbUrls[clip.assetId] ? (
                    <img
                      className="media-thumb"
                      src={thumbUrls[clip.assetId]}
                      alt={clip.name}
                      draggable={false}
                    />
                  ) : (
                    <div
                      className="media-thumb"
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      {kind === 'collage' ? (
                        <LayoutGrid size={15} />
                      ) : kind === 'video' ? (
                        <Film size={15} />
                      ) : (
                        <ImageIcon size={15} />
                      )}
                    </div>
                  )}

                  <div className="media-item-info">
                    <div className="media-item-name">
                      {idx + 1}. {clip.name}
                    </div>
                    <div
                      className="media-item-meta tabular"
                      style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                    >
                      <span style={{ flexShrink: 0 }}>{kindLabel}</span>
                      <span style={{ flexShrink: 0 }}>·</span>
                      <span style={{ flexShrink: 0 }}>{clip.duration.toFixed(1)}s</span>
                      {clip.takenAt && (
                        <>
                          <span style={{ flexShrink: 0 }}>·</span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {formatDateShort(clip.takenAt)}
                          </span>
                        </>
                      )}
                    </div>
                    {clip.locationName && (
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--accent)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 3,
                          marginTop: 1,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <MapPin size={10} style={{ flexShrink: 0 }} />
                        {clip.locationName}
                      </div>
                    )}
                  </div>

                  {!multiSelectMode && (
                    <button
                      id={`btn-media-insert-after-${idx}`}
                      type="button"
                      className="media-item-insert-btn"
                      title={`於第 ${idx + 1} 個畫面之後插入新相／片`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onInsertMediaAt(idx + 1);
                      }}
                    >
                      <Plus size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="panel-scroll">
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.mp3,.m4a,.wav,.aac"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadAudio(file);
              e.target.value = '';
            }}
          />

          <button
            id="btn-upload-audio"
            className="btn btn-secondary"
            style={{ width: '100%', marginBottom: 12 }}
            onClick={() => audioInputRef.current?.click()}
          >
            <Upload size={15} />
            上傳自己的音樂（MP3 / M4A / WAV）
          </button>

          <div className="batch-bar" style={{ marginBottom: 12 }}>
            <button
              id="btn-music-filter-all"
              className={`chip-btn ${musicFilter === 'all' ? 'active' : ''}`}
              onClick={() => setMusicFilter('all')}
            >
              全部 ({BUILTIN_TRACKS.length})
            </button>
            <button
              id="btn-music-filter-upbeat"
              className={`chip-btn ${musicFilter === 'upbeat' ? 'active' : ''}`}
              onClick={() => setMusicFilter('upbeat')}
            >
              輕快首選 ({upbeatCount})
            </button>
            <button
              id="btn-music-filter-gentle"
              className={`chip-btn ${musicFilter === 'gentle' ? 'active' : ''}`}
              onClick={() => setMusicFilter('gentle')}
            >
              溫馨柔和 ({gentleCount})
            </button>
          </div>

          {filteredTracks.map((track) => {
            const isApplied =
              audioTrack?.sourceType === 'builtin' && audioTrack.builtinId === track.id;
            const isAuditioning = auditioningId === track.id;
            return (
              <div key={track.id} className={`music-card ${isApplied ? 'active' : ''}`}>
                <button
                  className={`music-play-btn ${isAuditioning ? 'playing' : ''}`}
                  title={isAuditioning ? '停止試聽' : '試聽'}
                  onClick={() => onAuditionBuiltin(track.id)}
                >
                  {isAuditioning ? <Square size={12} /> : <Play size={13} style={{ marginLeft: 2 }} />}
                </button>
                <div className="music-info">
                  <div className="music-name">{track.name}</div>
                  <div className="music-mood">
                    {track.category === 'upbeat' ? '輕快 · ' : ''}
                    {track.mood} · {track.bpm} BPM
                  </div>
                </div>
                <button
                  className={`btn btn-sm ${isApplied ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0 9px' }}
                  onClick={() => onApplyBuiltinTrack(track.id)}
                >
                  {isApplied ? (
                    <>
                      <Check size={12} />
                      使用中
                    </>
                  ) : (
                    <>
                      <Plus size={12} />
                      套用
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
};
