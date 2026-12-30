import React from 'react';
import {
  Film,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AspectRatio } from '../types';
import { formatTimecodePrecise, getCanvasDimensions } from '../utils/format';

interface PreviewStageProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  aspectRatio: AspectRatio;
  hasClips: boolean;
  isPlaying: boolean;
  currentTime: number;
  totalDuration: number;
  previewMuted: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onToggleMute: () => void;
  onQuickUpload: () => void;
  onLoadSampleIntoCurrent?: () => void;
}

export const PreviewStage: React.FC<PreviewStageProps> = ({
  canvasRef,
  aspectRatio,
  hasClips,
  isPlaying,
  currentTime,
  totalDuration,
  previewMuted,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onQuickUpload,
}) => {
  const { width, height } = getCanvasDimensions(aspectRatio, 'preview');

  return (
    <section className="stage-column">
      <div className="stage-canvas-wrap">
        {hasClips ? (
          <div
            className="stage-canvas-frame"
            style={{
              aspectRatio: `${width} / ${height}`,
              height: aspectRatio === '9:16' ? '100%' : 'auto',
              width: aspectRatio === '16:9' ? '100%' : 'auto',
              maxWidth: '100%',
              maxHeight: '100%',
            }}
          >
            <canvas
              ref={canvasRef}
              id="preview-canvas"
              className="stage-canvas"
              width={width}
              height={height}
              onClick={onTogglePlay}
              style={{ cursor: 'pointer' }}
            />
          </div>
        ) : (
          <div className="stage-empty">
            <div className="empty-hub-icon" style={{ margin: '0 auto' }}>
              <Film size={24} />
            </div>
            <h3>從匯入第一張相片或影片開始</h3>
            <p>
              拖放檔案到左側素材欄，或點擊下方按鈕選取多張旅行、生活相片與短片，立即開始剪輯。
            </p>
            <button id="btn-stage-upload" className="btn btn-primary" onClick={onQuickUpload}>
              <Upload size={15} />
              選擇相片／影片
            </button>
          </div>
        )}
      </div>

      <div className="stage-controls">
        <div className="transport-bar">
          <button
            id="btn-jump-start"
            className="btn btn-ghost btn-icon"
            title="回到開頭"
            disabled={!hasClips}
            onClick={() => onSeek(0)}
          >
            <SkipBack size={15} />
          </button>

          <button
            id="btn-play-pause"
            className="play-circle-btn"
            title={isPlaying ? '暫停 (Space)' : '播放 (Space)'}
            disabled={!hasClips}
            onClick={onTogglePlay}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: 2 }} />}
          </button>

          <button
            id="btn-step-forward"
            className="btn btn-ghost btn-icon"
            title="快進 3 秒"
            disabled={!hasClips}
            onClick={() => onSeek(Math.min(totalDuration, currentTime + 3))}
          >
            <SkipForward size={15} />
          </button>

          <div className="timecode-display tabular">
            <strong>{formatTimecodePrecise(currentTime)}</strong> /{' '}
            {formatTimecodePrecise(totalDuration)}
          </div>

          <button
            id="btn-preview-mute"
            className="btn btn-ghost btn-icon"
            title={previewMuted ? '取消預覽靜音' : '靜音預覽'}
            onClick={onToggleMute}
          >
            {previewMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>

        <span
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <Sparkles size={13} />
          {aspectRatio} 即時預覽
        </span>
      </div>
    </section>
  );
};
