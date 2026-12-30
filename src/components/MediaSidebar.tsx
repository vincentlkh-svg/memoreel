import React, { useRef, useState } from 'react';
import {
  Calendar,
  CalendarArrowUp,
  Check,
  Film,
  Image as ImageIcon,
  Music,
  Play,
  Plus,
  Square,
  Upload,
} from 'lucide-react';
import type { AudioTrackConfig, BuiltinTrackId, ClipItem } from '../types';
import { BUILTIN_TRACKS } from '../engine/musicSynth';
import { formatDateShort } from '../utils/format';

interface MediaSidebarProps {
  clips: ClipItem[];
  thumbUrls: Record<string, string>;
  selectedClipId: string | null;
  audioTrack: AudioTrackConfig | null;
  auditioningId: string | null;
  importing: boolean;
  onUploadMedia: (files: FileList | File[]) => void;
  onSelectClip: (clipId: string) => void;
  onSortByDate: () => void;
  onToggleAllDateBadges: () => void;
  onAuditionBuiltin: (trackId: BuiltinTrackId) => void;
  onApplyBuiltinTrack: (trackId: BuiltinTrackId) => void;
  onUploadAudio: (file: File) => void;
}

export const MediaSidebar: React.FC<MediaSidebarProps> = ({
  clips,
  thumbUrls,
  selectedClipId,
  audioTrack,
  auditioningId,
  importing,
  onUploadMedia,
  onSelectClip,
  onSortByDate,
  onToggleAllDateBadges,
  onAuditionBuiltin,
  onApplyBuiltinTrack,
  onUploadAudio,
}) => {
  const [tab, setTab] = useState<'media' | 'music'>('media');
  const [dragOver, setDragOver] = useState(false);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const allHaveDateBadge = clips.length > 0 && clips.every((c) => c.caption.showDateBadge);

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
          音樂配樂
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
              {importing ? '正在處理素材與讀取 EXIF...' : '點擊或拖放加入相片／影片'}
            </div>
            <div className="upload-dropzone-sub">支援 JPG、PNG、WebP、MP4、MOV</div>
          </div>

          {clips.length > 0 && (
            <div className="batch-bar">
              <button
                id="btn-sort-exif"
                className="chip-btn"
                title="依 EXIF 拍攝日期由早到晚排列"
                onClick={onSortByDate}
              >
                <CalendarArrowUp size={13} />
                按拍攝日期排序
              </button>
              <button
                id="btn-batch-date-badge"
                className={`chip-btn ${allHaveDateBadge ? 'active' : ''}`}
                onClick={onToggleAllDateBadges}
              >
                <Calendar size={13} />
                {allHaveDateBadge ? '隱藏全部日期' : '全部顯示日期'}
              </button>
            </div>
          )}

          <div className="media-list">
            {clips.map((clip, idx) => (
              <div
                key={clip.id}
                className={`media-item ${selectedClipId === clip.id ? 'selected' : ''}`}
                onClick={() => onSelectClip(clip.id)}
              >
                {thumbUrls[clip.assetId] ? (
                  <img className="media-thumb" src={thumbUrls[clip.assetId]} alt={clip.name} />
                ) : (
                  <div
                    className="media-thumb"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    {clip.type === 'video' ? <Film size={15} /> : <ImageIcon size={15} />}
                  </div>
                )}

                <div className="media-item-info">
                  <div className="media-item-name">
                    {idx + 1}. {clip.name}
                  </div>
                  <div className="media-item-meta tabular">
                    <span>{clip.type === 'video' ? '影片' : '相片'}</span>
                    <span>·</span>
                    <span>{clip.duration.toFixed(1)}s</span>
                    {clip.takenAt && (
                      <>
                        <span>·</span>
                        <span>{formatDateShort(clip.takenAt)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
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
            style={{ width: '100%', marginBottom: 14 }}
            onClick={() => audioInputRef.current?.click()}
          >
            <Upload size={15} />
            上傳自己的音樂（MP3 / M4A / WAV）
          </button>

          <div className="field-label" style={{ marginBottom: 10 }}>
            <span>內置無版權氣氛配樂</span>
            <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>本機離線生成</span>
          </div>

          {BUILTIN_TRACKS.map((track) => {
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
                  {isAuditioning ? <Square size={13} /> : <Play size={14} style={{ marginLeft: 2 }} />}
                </button>
                <div className="music-info">
                  <div className="music-name">{track.name}</div>
                  <div className="music-mood">
                    {track.mood} · {track.bpm} BPM
                  </div>
                </div>
                <button
                  className={`btn btn-sm ${isApplied ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => onApplyBuiltinTrack(track.id)}
                >
                  {isApplied ? (
                    <>
                      <Check size={13} />
                      使用中
                    </>
                  ) : (
                    <>
                      <Plus size={13} />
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
