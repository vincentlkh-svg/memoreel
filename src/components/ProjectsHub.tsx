import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  Film,
  FolderPlus,
  HardDrive,
  Pencil,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ProjectData } from '../types';
import { computeTimelineLayout } from '../utils/timeline';
import { formatBytes, formatRelativeDate, formatTimecode } from '../utils/format';

interface ProjectsHubProps {
  projects: ProjectData[];
  storageUsedBytes: number;
  loadingDemo: boolean;
  onCreateProject: () => void;
  onCreateDemo: () => void;
  onOpenProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
  onDeleteProject: (id: string) => void;
  onExportBackup: (id: string) => void;
  onImportBackup: (file: File) => void;
}

export const ProjectsHub: React.FC<ProjectsHubProps> = ({
  projects,
  storageUsedBytes,
  loadingDemo,
  onCreateProject,
  onCreateDemo,
  onOpenProject,
  onDuplicateProject,
  onRenameProject,
  onDeleteProject,
  onExportBackup,
  onImportBackup,
}) => {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const startRename = (proj: ProjectData) => {
    setEditingId(proj.id);
    setEditingName(proj.name);
  };

  const commitRename = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenameProject(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <div className="hub-page">
      <header className="hub-header">
        <div className="hub-header-inner">
          <div className="brand-lockup">
            <div className="brand-mark">
              <Film size={19} />
            </div>
            <div>
              <h1 className="brand-title">
                拾光剪 <span className="brand-sub">MemoReel</span>
              </h1>
            </div>
          </div>

          <div className="hub-header-actions">
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,.memoreel"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
            <button
              id="btn-import-backup"
              className="btn btn-secondary"
              onClick={() => backupInputRef.current?.click()}
            >
              <Upload size={15} />
              匯入專案備份
            </button>
            <button id="btn-new-project-top" className="btn btn-primary" onClick={onCreateProject}>
              <FolderPlus size={16} />
              新增回憶專案
            </button>
          </div>
        </div>
      </header>

      <main className="hub-main">
        <section className="hub-hero">
          <div className="hub-hero-text">
            <h2>把相片與影片，輕鬆剪成有溫度的回憶片段</h2>
            <p>
              自由拖拉時間軸、一鍵讀取拍攝日期、加上文字 Caption、轉場動畫與氣氛配樂，直接匯出高清 MP4。所有進度自動儲存在本機瀏覽器，隨時回來繼續微調。
            </p>
            <div className="hub-hero-meta">
              <span>
                <ShieldCheck size={14} />
                100% 本機處理，檔案不離開裝置
              </span>
              <span>支援 9:16 · 16:9 · 1:1 自由切換</span>
              <span>支援 5–10 分鐘長片剪輯</span>
            </div>
          </div>
          <div className="hub-hero-actions">
            <button
              id="btn-load-demo"
              className="btn btn-secondary"
              onClick={onCreateDemo}
              disabled={loadingDemo}
            >
              <Sparkles size={15} />
              {loadingDemo ? '建立示範中...' : '建立示範專案'}
            </button>
            <button id="btn-new-project-hero" className="btn btn-primary" onClick={onCreateProject}>
              <FolderPlus size={16} />
              開始新剪輯
            </button>
          </div>
        </section>

        <div className="hub-section-head">
          <h3>我的本機專案（{projects.length}）</h3>
          <div className="storage-pill tabular">
            <HardDrive size={14} />
            本機素材佔用：{formatBytes(storageUsedBytes)}
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="empty-hub-state">
            <div className="empty-hub-icon">
              <Film size={24} />
            </div>
            <h3 style={{ margin: 0, fontSize: 16 }}>還未有任何回憶專案</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: 420 }}>
              你可以新建一個空白專案匯入相片或影片，或者先載入內置的「夏日海岸小旅行」示範專案體驗全部功能。
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button
                id="btn-empty-demo"
                className="btn btn-secondary"
                onClick={onCreateDemo}
                disabled={loadingDemo}
              >
                <Sparkles size={15} />
                {loadingDemo ? '準備示範中...' : '試玩示範專案'}
              </button>
              <button id="btn-empty-create" className="btn btn-primary" onClick={onCreateProject}>
                <FolderPlus size={15} />
                新增空白專案
              </button>
            </div>
          </div>
        ) : (
          <div className="projects-grid">
            {projects.map((proj) => {
              const { totalDuration } = computeTimelineLayout(proj.clips);
              return (
                <article key={proj.id} className="project-card">
                  <div className="project-card-cover" onClick={() => onOpenProject(proj.id)}>
                    {proj.coverThumbUrl ? (
                      <img src={proj.coverThumbUrl} alt={proj.name} />
                    ) : (
                      <div className="project-card-empty-cover">
                        <Film size={24} />
                        <span>尚未加入素材</span>
                      </div>
                    )}
                    <div className="project-card-badges">
                      <span className="cover-badge">{proj.aspectRatio}</span>
                      <span className="cover-badge tabular">{formatTimecode(totalDuration)}</span>
                    </div>
                  </div>

                  <div className="project-card-body">
                    <div className="project-card-title-row">
                      {editingId === proj.id ? (
                        <input
                          className="input-control"
                          value={editingName}
                          autoFocus
                          onChange={(e) => setEditingName(e.target.value)}
                          onBlur={() => commitRename(proj.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(proj.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                        />
                      ) : (
                        <h4
                          className="project-card-title"
                          title={proj.name}
                          onClick={() => onOpenProject(proj.id)}
                        >
                          {proj.name}
                        </h4>
                      )}
                    </div>

                    <div className="project-card-meta">
                      <span>{proj.clips.length} 個片段</span>
                      <span>·</span>
                      <span>{formatRelativeDate(proj.updatedAt)}修改</span>
                    </div>

                    <div className="project-card-actions">
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => onOpenProject(proj.id)}
                      >
                        繼續剪輯
                      </button>
                      <div className="project-card-icon-actions">
                        <button
                          className="btn btn-ghost btn-icon"
                          title="改名"
                          onClick={() => startRename(proj)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon"
                          title="複製專案"
                          onClick={() => onDuplicateProject(proj.id)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon"
                          title="下載專案備份檔"
                          onClick={() => onExportBackup(proj.id)}
                        >
                          <Download size={14} />
                        </button>
                        <button
                          className="btn btn-danger-ghost btn-icon"
                          title="刪除專案"
                          onClick={() => onDeleteProject(proj.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
