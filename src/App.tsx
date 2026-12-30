import { useCallback, useEffect, useState } from 'react';
import type { ProjectData } from './types';
import {
  deleteProject,
  duplicateProject,
  exportProjectBackup,
  getProject,
  getStorageSummary,
  importProjectBackup,
  listProjects,
  saveProject,
} from './db/storage';
import { createDemoProject } from './utils/media';
import { generateId } from './utils/format';
import { ProjectsHub } from './components/ProjectsHub';
import { StudioEditor } from './components/StudioEditor';

export default function App() {
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectData | null>(null);
  const [storageUsedBytes, setStorageUsedBytes] = useState(0);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshHub = useCallback(async () => {
    const [list, storage] = await Promise.all([listProjects(), getStorageSummary()]);
    setProjects(list);
    setStorageUsedBytes(storage.usedBytes);
  }, []);

  useEffect(() => {
    void refreshHub();
  }, [refreshHub]);

  const handleCreateProject = async () => {
    const now = Date.now();
    const d = new Date(now);
    const proj: ProjectData = {
      id: generateId('proj'),
      name: `我的回憶片段 ${d.getMonth() + 1}/${d.getDate()}`,
      aspectRatio: '9:16',
      clips: [],
      audioTrack: null,
      globalFilter: 'none',
      createdAt: now,
      updatedAt: now,
    };
    await saveProject(proj);
    setActiveProject(proj);
  };

  const handleCreateDemo = async () => {
    setLoadingDemo(true);
    try {
      const demo = await createDemoProject();
      setActiveProject(demo);
      notify('已建立示範回憶專案，可立即播放預覽或自由編輯！');
    } catch {
      notify('建立示範專案失敗，請重試');
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleOpenProject = async (id: string) => {
    const proj = await getProject(id);
    if (proj) {
      setActiveProject(proj);
    } else {
      notify('找不到該專案資料');
      void refreshHub();
    }
  };

  const handleDuplicateProject = async (id: string) => {
    const dup = await duplicateProject(id);
    if (dup) {
      await refreshHub();
      notify(`已複製專案：${dup.name}`);
    }
  };

  const handleRenameProject = async (id: string, newName: string) => {
    const proj = await getProject(id);
    if (!proj) return;
    await saveProject({ ...proj, name: newName, updatedAt: Date.now() });
    await refreshHub();
    notify('已更新專案名稱');
  };

  const handleDeleteProject = async (id: string) => {
    const proj = projects.find((p) => p.id === id);
    if (!window.confirm(`確定要刪除「${proj?.name ?? '此專案'}」及其本機素材嗎？此動作無法復原。`)) {
      return;
    }
    await deleteProject(id);
    await refreshHub();
    notify('已刪除專案');
  };

  const handleExportBackup = async (id: string) => {
    try {
      const proj = projects.find((p) => p.id === id);
      const blob = await exportProjectBackup(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(proj?.name ?? 'memoreel').replace(/[\\/:*?"<>|]/g, '_')}.memoreel.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      notify('專案備份檔已開始下載');
    } catch {
      notify('匯出備份失敗（大型影片專案請留意記憶體空間）');
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const imported = await importProjectBackup(file);
      await refreshHub();
      notify(`已成功匯入專案：${imported.name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : '匯入備份檔失敗');
    }
  };

  return (
    <>
      {activeProject ? (
        <StudioEditor
          key={activeProject.id}
          initialProject={activeProject}
          onBackToHub={() => {
            setActiveProject(null);
            void refreshHub();
          }}
          onNotify={notify}
        />
      ) : (
        <ProjectsHub
          projects={projects}
          storageUsedBytes={storageUsedBytes}
          loadingDemo={loadingDemo}
          onCreateProject={() => void handleCreateProject()}
          onCreateDemo={() => void handleCreateDemo()}
          onOpenProject={(id) => void handleOpenProject(id)}
          onDuplicateProject={(id) => void handleDuplicateProject(id)}
          onRenameProject={(id, name) => void handleRenameProject(id, name)}
          onDeleteProject={(id) => void handleDeleteProject(id)}
          onExportBackup={(id) => void handleExportBackup(id)}
          onImportBackup={(file) => void handleImportBackup(file)}
        />
      )}

      {toast && (
        <div className="toast-banner" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
