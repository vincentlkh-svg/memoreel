import type { AssetRecord, ProjectData } from '../types';
import { generateId } from '../utils/format';

const DB_NAME = 'memoreel_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_ASSETS = 'assets';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const pStore = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        pStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        const aStore = db.createObjectStore(STORE_ASSETS, { keyPath: 'id' });
        aStore.createIndex('projectId', 'projectId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

export async function listProjects(): Promise<ProjectData[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const store = tx.objectStore(STORE_PROJECTS);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as ProjectData[]) || [];
      rows.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getProject(id: string): Promise<ProjectData | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const req = tx.objectStore(STORE_PROJECTS).get(id);
    req.onsuccess = () => resolve(req.result as ProjectData | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProject(project: ProjectData): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(project);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteProject(projectId: string): Promise<void> {
  const db = await openDB();
  const assets = await listProjectAssets(projectId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_ASSETS], 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(projectId);
    const aStore = tx.objectStore(STORE_ASSETS);
    for (const a of assets) {
      aStore.delete(a.id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function duplicateProject(sourceId: string): Promise<ProjectData | null> {
  const source = await getProject(sourceId);
  if (!source) return null;
  const sourceAssets = await listProjectAssets(sourceId);

  const newProjectId = generateId('proj');
  const assetIdMap = new Map<string, string>();
  const clonedAssets: AssetRecord[] = [];

  for (const asset of sourceAssets) {
    const newAssetId = generateId('asset');
    assetIdMap.set(asset.id, newAssetId);
    clonedAssets.push({
      ...asset,
      id: newAssetId,
      projectId: newProjectId,
      createdAt: Date.now(),
    });
  }

  const now = Date.now();
  const clonedProject: ProjectData = {
    ...structuredClone(source),
    id: newProjectId,
    name: `${source.name} (副本)`,
    clips: source.clips.map((c) => ({
      ...structuredClone(c),
      id: generateId('clip'),
      assetId: assetIdMap.get(c.assetId) ?? c.assetId,
      collageCells: c.collageCells?.map((cell) =>
        cell ? { ...cell, assetId: assetIdMap.get(cell.assetId) ?? cell.assetId } : null
      ),
    })),
    audioTrack: source.audioTrack
      ? {
          ...structuredClone(source.audioTrack),
          id: generateId('audio'),
          assetId: source.audioTrack.assetId
            ? assetIdMap.get(source.audioTrack.assetId) ?? source.audioTrack.assetId
            : undefined,
        }
      : null,
    createdAt: now,
    updatedAt: now,
  };

  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_ASSETS], 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(clonedProject);
    const aStore = tx.objectStore(STORE_ASSETS);
    for (const a of clonedAssets) {
      aStore.put(a);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return clonedProject;
}

export async function saveAsset(asset: AssetRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ASSETS, 'readwrite');
    tx.objectStore(STORE_ASSETS).put(asset);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAsset(assetId: string): Promise<AssetRecord | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ASSETS, 'readonly');
    const req = tx.objectStore(STORE_ASSETS).get(assetId);
    req.onsuccess = () => resolve(req.result as AssetRecord | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function listProjectAssets(projectId: string): Promise<AssetRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ASSETS, 'readonly');
    const index = tx.objectStore(STORE_ASSETS).index('projectId');
    const req = index.getAll(projectId);
    req.onsuccess = () => resolve((req.result as AssetRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteAsset(assetId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ASSETS, 'readwrite');
    tx.objectStore(STORE_ASSETS).delete(assetId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getStorageSummary(): Promise<{
  usedBytes: number;
  quotaBytes: number;
  assetBytes: number;
}> {
  let usedBytes = 0;
  let quotaBytes = 0;
  if (navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usedBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? 0;
    } catch {
      // ignore
    }
  }

  let assetBytes = 0;
  try {
    const db = await openDB();
    assetBytes = await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE_ASSETS, 'readonly');
      const req = tx.objectStore(STORE_ASSETS).getAll();
      req.onsuccess = () => {
        const all = (req.result as AssetRecord[]) || [];
        resolve(all.reduce((acc, item) => acc + (item.size || item.blob?.size || 0), 0));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }

  return { usedBytes: Math.max(usedBytes, assetBytes), quotaBytes, assetBytes };
}

// Project Backup Export/Import (.memoreel.json with base64 blobs for small-medium projects)
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function exportProjectBackup(projectId: string): Promise<Blob> {
  const project = await getProject(projectId);
  if (!project) throw new Error('找不到此專案');
  const assets = await listProjectAssets(projectId);

  const serializedAssets = [];
  for (const asset of assets) {
    serializedAssets.push({
      id: asset.id,
      type: asset.type,
      name: asset.name,
      mimeType: asset.mimeType,
      width: asset.width,
      height: asset.height,
      duration: asset.duration,
      takenAt: asset.takenAt,
      gps: asset.gps,
      locationName: asset.locationName,
      size: asset.size,
      createdAt: asset.createdAt,
      dataUrl: await blobToDataUrl(asset.blob),
      thumbDataUrl: asset.thumbBlob ? await blobToDataUrl(asset.thumbBlob) : undefined,
    });
  }

  const payload = {
    format: 'memoreel-backup-v1',
    exportedAt: Date.now(),
    project,
    assets: serializedAssets,
  };

  return new Blob([JSON.stringify(payload)], { type: 'application/json' });
}

export async function importProjectBackup(file: File): Promise<ProjectData> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || parsed.format !== 'memoreel-backup-v1' || !parsed.project) {
    throw new Error('無效的拾光剪專案備份檔');
  }

  const srcProject = parsed.project as ProjectData;
  const newProjectId = generateId('proj');
  const assetIdMap = new Map<string, string>();
  const newAssets: AssetRecord[] = [];

  for (const rawAsset of parsed.assets || []) {
    const newAssetId = generateId('asset');
    assetIdMap.set(rawAsset.id, newAssetId);
    const blob = await dataUrlToBlob(rawAsset.dataUrl);
    const thumbBlob = rawAsset.thumbDataUrl ? await dataUrlToBlob(rawAsset.thumbDataUrl) : undefined;
    newAssets.push({
      id: newAssetId,
      projectId: newProjectId,
      type: rawAsset.type,
      name: rawAsset.name,
      mimeType: rawAsset.mimeType || blob.type,
      blob,
      thumbBlob,
      width: rawAsset.width,
      height: rawAsset.height,
      duration: rawAsset.duration,
      takenAt: rawAsset.takenAt,
      gps: rawAsset.gps,
      locationName: rawAsset.locationName,
      size: blob.size,
      createdAt: rawAsset.createdAt || Date.now(),
    });
  }

  const now = Date.now();
  const importedProject: ProjectData = {
    ...srcProject,
    id: newProjectId,
    name: `${srcProject.name} (已匯入)`,
    clips: srcProject.clips.map((c) => ({
      ...c,
      id: generateId('clip'),
      assetId: assetIdMap.get(c.assetId) ?? c.assetId,
      collageCells: c.collageCells?.map((cell) =>
        cell ? { ...cell, assetId: assetIdMap.get(cell.assetId) ?? cell.assetId } : null
      ),
    })),
    audioTrack: srcProject.audioTrack
      ? {
          ...srcProject.audioTrack,
          id: generateId('audio'),
          assetId: srcProject.audioTrack.assetId
            ? assetIdMap.get(srcProject.audioTrack.assetId) ?? srcProject.audioTrack.assetId
            : undefined,
        }
      : null,
    createdAt: now,
    updatedAt: now,
  };

  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_ASSETS], 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(importedProject);
    const aStore = tx.objectStore(STORE_ASSETS);
    for (const a of newAssets) {
      aStore.put(a);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return importedProject;
}
