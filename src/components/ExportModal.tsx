import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  HardDrive,
  Info,
  Loader2,
  X,
} from 'lucide-react';
import type { ExportOptions, ExportProgress, ProjectData } from '../types';
import {
  exportProjectToMp4,
  supportsStreamFilePicker,
  supportsWebCodecsExport,
} from '../engine/exporter';
import { computeTimelineLayout } from '../utils/timeline';
import { formatTimecode } from '../utils/format';

interface ExportModalProps {
  project: ProjectData;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ project, onClose }) => {
  const layout = computeTimelineLayout(project.clips);
  const canStream = supportsStreamFilePicker() && supportsWebCodecsExport();
  const isLongVideo = layout.totalDuration >= 120;

  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [useFilePicker, setUseFilePicker] = useState<boolean>(canStream && isLongVideo);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [exporting, setExporting] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>('');
  const [usedStream, setUsedStream] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const startExport = async () => {
    setErrorMsg(null);
    setExporting(true);
    setUsedStream(false);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;

    const opts: ExportOptions = {
      resolution,
      fps: 30,
      useFilePicker,
    };

    try {
      const result = await exportProjectToMp4(
        project,
        opts,
        (p) => setProgress(p),
        controller.signal
      );

      setDownloadName(result.filename);
      setUsedStream(result.usedStream);

      if (result.blob) {
        const url = URL.createObjectURL(result.blob);
        setDownloadUrl(url);
        // Trigger automatic download cleanly
        const a = document.createElement('a');
        a.href = url;
        a.download = result.filename;
        a.click();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '匯出過程發生錯誤';
      setErrorMsg(msg);
      setProgress(null);
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (exporting && abortRef.current) {
      abortRef.current.abort();
    } else {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      onClose();
    }
  };

  const estMb = Math.max(
    1,
    Math.round((layout.totalDuration * (resolution === '1080p' ? 7.6 : 4.3)) / 8)
  );

  return (
    <div className="modal-backdrop" onClick={() => !exporting && handleCancel()}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="匯出回憶影片（MP4）"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Film size={18} style={{ color: 'var(--accent)' }} />
            匯出回憶影片（MP4）
          </h3>
          {!exporting && (
            <button className="btn btn-ghost btn-icon" onClick={handleCancel}>
              <X size={16} />
            </button>
          )}
        </div>

        <div className="modal-body">
          {!exporting && !progress && (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  background: 'var(--bg-app)',
                  padding: '10px 14px',
                  borderRadius: 10,
                }}
                className="tabular"
              >
                <span>畫面比例：{project.aspectRatio}</span>
                <span>總片長：{formatTimecode(layout.totalDuration)}</span>
                <span>預估大小：約 {estMb} MB</span>
              </div>

              <div>
                <div className="field-label">
                  <span>輸出畫質</span>
                </div>
                <div className="option-grid-2">
                  <button
                    className={`option-pill ${resolution === '720p' ? 'active' : ''}`}
                    onClick={() => setResolution('720p')}
                  >
                    720p HD（快速、省空間）
                  </button>
                  <button
                    className={`option-pill ${resolution === '1080p' ? 'active' : ''}`}
                    onClick={() => setResolution('1080p')}
                  >
                    1080p Full HD（推薦）
                  </button>
                </div>
              </div>

              {canStream && (
                <div className="toggle-row" style={{ padding: '6px 2px' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <HardDrive size={14} style={{ color: 'var(--accent)' }} />
                      邊算圖邊直接寫入硬碟（省記憶體模式）
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      剪 5–10 分鐘長片時建議開啟，大幅減低瀏覽器記憶體佔用
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`switch ${useFilePicker ? 'on' : ''}`}
                    onClick={() => setUseFilePicker((v) => !v)}
                  />
                </div>
              )}

              <div className="info-banner">
                <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  {supportsWebCodecsExport()
                    ? '本機採用 WebCodecs 硬體加速算圖（H.264 + AAC），全程離線完成，匯出期間請保持此分頁開啟。'
                    : '目前瀏覽器將使用相容模式進行匯出，過程請保持分頁在前台。'}
                </span>
              </div>
            </>
          )}

          {exporting && progress && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                <Loader2 size={17} style={{ color: 'var(--accent)' }} />
                <span>{progress.message}</span>
              </div>

              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progress.percent.toFixed(1)}%` }} />
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12.5,
                  color: 'var(--text-secondary)',
                }}
                className="tabular"
              >
                <span>進度：{Math.round(progress.percent)}%</span>
                <span>
                  已耗時 {formatTimecode(progress.elapsedSec)}
                  {progress.etaSec > 1 ? ` · 預計剩餘 ${formatTimecode(progress.etaSec)}` : ''}
                </span>
              </div>
            </div>
          )}

          {!exporting && progress?.phase === 'done' && (
            <div
              style={{
                textAlign: 'center',
                padding: '12px 6px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <CheckCircle2 size={40} style={{ color: 'var(--success)' }} />
              <div style={{ fontSize: 16, fontWeight: 700 }}>回憶影片匯出成功！</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {usedStream
                  ? `已直接儲存至你指定的檔案：${downloadName}`
                  : `檔案 ${downloadName} 已開始下載，如未自動下載可點擊下方按鈕。`}
              </div>
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  download={downloadName}
                  className="btn btn-primary"
                  style={{ textDecoration: 'none', marginTop: 4 }}
                >
                  <Download size={15} />
                  重新下載 {downloadName}
                </a>
              )}
            </div>
          )}

          {errorMsg && (
            <div
              style={{
                background: 'var(--danger-soft)',
                color: 'var(--danger)',
                padding: '10px 12px',
                borderRadius: 10,
                fontSize: 13,
              }}
            >
              {errorMsg}
            </div>
          )}
        </div>

        <div className="modal-foot">
          {exporting ? (
            <button className="btn btn-secondary" onClick={handleCancel}>
              取消匯出
            </button>
          ) : progress?.phase === 'done' ? (
            <>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setProgress(null);
                  setErrorMsg(null);
                }}
              >
                調整設定再匯出
              </button>
              <button className="btn btn-primary" onClick={handleCancel}>
                完成
              </button>
            </>
          ) : (
            <>
              <button className="btn btn-secondary" onClick={handleCancel}>
                關閉
              </button>
              <button
                id="btn-start-export"
                className="btn btn-primary"
                disabled={layout.slots.length === 0}
                onClick={startExport}
              >
                <Download size={15} />
                開始匯出 MP4
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
