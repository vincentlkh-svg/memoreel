import type { AssetRecord, ClipItem, ProjectData } from '../types';
import { DEFAULT_CAPTION } from '../types';
import { saveAsset, saveProject } from '../db/storage';
import { extractTakenTimestamp } from './exif';
import { generateId } from './format';

export async function createThumbnailFromImage(
  blob: Blob,
  maxWidth = 240
): Promise<{ thumbBlob: Blob; dataUrl: string; width: number; height: number }> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('無法讀取相片檔案'));
      el.src = url;
    });
    const width = img.naturalWidth || 1280;
    const height = img.naturalHeight || 720;
    const scale = Math.min(1, maxWidth / Math.max(width, height));
    const tw = Math.max(2, Math.round(width * scale));
    const th = Math.max(2, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, tw, th);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    const thumbBlob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b ?? blob), 'image/jpeg', 0.78)
    );
    return { thumbBlob, dataUrl, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoMetadata(
  blob: Blob,
  maxThumbWidth = 240
): Promise<{ thumbBlob?: Blob; dataUrl?: string; width: number; height: number; duration: number }> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('無法讀取影片中繼資料'));
      video.src = url;
    });

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5;

    // Seek to 0.2s or 10% for a representative poster frame
    const seekTime = Math.min(duration * 0.1, 0.5);
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 1500);
      video.onseeked = () => {
        clearTimeout(timeout);
        resolve();
      };
      try {
        video.currentTime = seekTime;
      } catch {
        clearTimeout(timeout);
        resolve();
      }
    });

    const scale = Math.min(1, maxThumbWidth / Math.max(width, height));
    const tw = Math.max(2, Math.round(width * scale));
    const th = Math.max(2, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, tw, th);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      const thumbBlob = await new Promise<Blob | undefined>((resolve) =>
        canvas.toBlob((b) => resolve(b ?? undefined), 'image/jpeg', 0.78)
      );
      return { thumbBlob, dataUrl, width, height, duration };
    }
    return { width, height, duration };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function extractAudioDuration(blob: Blob): Promise<number> {
  const url = URL.createObjectURL(blob);
  const audio = document.createElement('audio');
  audio.preload = 'metadata';
  try {
    await new Promise<void>((resolve, reject) => {
      audio.onloadedmetadata = () => resolve();
      audio.onerror = () => reject(new Error('無法讀取音訊檔案'));
      audio.src = url;
    });
    return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 60;
  } finally {
    audio.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

export async function ingestMediaFile(
  projectId: string,
  file: File
): Promise<{ asset: AssetRecord; clip: ClipItem; coverDataUrl?: string }> {
  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isVideo && !isImage) {
    throw new Error(`不支援的檔案格式：${file.name}`);
  }

  const assetId = generateId('asset');
  const takenAt = isImage
    ? await extractTakenTimestamp(file)
    : file.lastModified || Date.now();

  if (isImage) {
    const { thumbBlob, dataUrl, width, height } = await createThumbnailFromImage(file);
    const asset: AssetRecord = {
      id: assetId,
      projectId,
      type: 'image',
      name: file.name,
      mimeType: file.type || 'image/jpeg',
      blob: file,
      thumbBlob,
      width,
      height,
      takenAt,
      size: file.size,
      createdAt: Date.now(),
    };
    await saveAsset(asset);

    const clip: ClipItem = {
      id: generateId('clip'),
      assetId,
      type: 'image',
      name: file.name.replace(/\.[^.]+$/, ''),
      duration: 4,
      trimStart: 0,
      trimEnd: 4,
      fitMode: 'blur',
      kenBurns: 'auto',
      filter: 'none',
      muted: true,
      volume: 1,
      transitionOut: 'fade',
      transitionDuration: 0.7,
      caption: { ...DEFAULT_CAPTION },
      takenAt,
      width,
      height,
    };

    return { asset, clip, coverDataUrl: dataUrl };
  } else {
    const { thumbBlob, dataUrl, width, height, duration } = await extractVideoMetadata(file);
    const safeDur = Math.max(0.5, Number(duration.toFixed(2)));
    const asset: AssetRecord = {
      id: assetId,
      projectId,
      type: 'video',
      name: file.name,
      mimeType: file.type || 'video/mp4',
      blob: file,
      thumbBlob,
      width,
      height,
      duration: safeDur,
      takenAt,
      size: file.size,
      createdAt: Date.now(),
    };
    await saveAsset(asset);

    const clip: ClipItem = {
      id: generateId('clip'),
      assetId,
      type: 'video',
      name: file.name.replace(/\.[^.]+$/, ''),
      duration: safeDur,
      sourceDuration: safeDur,
      trimStart: 0,
      trimEnd: safeDur,
      fitMode: 'blur',
      kenBurns: 'none',
      filter: 'none',
      muted: false,
      volume: 0.85,
      transitionOut: 'fade',
      transitionDuration: 0.6,
      caption: { ...DEFAULT_CAPTION },
      takenAt,
      width,
      height,
    };

    return { asset, clip, coverDataUrl: dataUrl };
  }
}

/**
 * Creates a ready-to-explore sample memory project using bundled high-res photographs.
 */
export async function createDemoProject(): Promise<ProjectData> {
  const projectId = generateId('proj');
  const base = import.meta.env.BASE_URL;
  const samples = [
    {
      url: `${base}samples/cafe_morning.jpg`,
      name: '晨光咖啡館',
      caption: '週末早上的第一杯拿鐵，陽光剛剛好',
      takenAt: new Date(2026, 7, 15, 9, 30).getTime(),
      kenBurns: 'zoom-in' as const,
      transitionOut: 'fade' as const,
    },
    {
      url: `${base}samples/coastal_trail.jpg`,
      name: '海邊木棧道',
      caption: '沿著海岸線慢慢走，吹著最舒服的海風',
      takenAt: new Date(2026, 7, 15, 14, 20).getTime(),
      kenBurns: 'pan-right' as const,
      transitionOut: 'slide-left' as const,
    },
    {
      url: `${base}samples/harbor_sunset.jpg`,
      name: '海港日落散步',
      caption: '把今天的金色晚霞，留在這段回憶裡',
      takenAt: new Date(2026, 7, 15, 18, 45).getTime(),
      kenBurns: 'zoom-out' as const,
      transitionOut: 'none' as const,
    },
  ];

  const clips: ClipItem[] = [];
  let coverThumbUrl: string | undefined;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const resp = await fetch(s.url);
    const blob = await resp.blob();
    const { thumbBlob, dataUrl, width, height } = await createThumbnailFromImage(blob);
    if (i === 0) coverThumbUrl = dataUrl;

    const assetId = generateId('asset');
    const asset: AssetRecord = {
      id: assetId,
      projectId,
      type: 'image',
      name: `${s.name}.jpg`,
      mimeType: 'image/jpeg',
      blob,
      thumbBlob,
      width,
      height,
      takenAt: s.takenAt,
      size: blob.size,
      createdAt: Date.now(),
    };
    await saveAsset(asset);

    clips.push({
      id: generateId('clip'),
      assetId,
      type: 'image',
      name: s.name,
      duration: 4.5,
      trimStart: 0,
      trimEnd: 4.5,
      fitMode: 'cover',
      kenBurns: s.kenBurns,
      filter: 'none',
      muted: true,
      volume: 1,
      transitionOut: s.transitionOut,
      transitionDuration: 0.8,
      caption: {
        ...DEFAULT_CAPTION,
        text: s.caption,
        font: 'serif',
        fontSize: 40,
        bgStyle: 'pill',
        position: 'bottom',
        animation: i === 1 ? 'slide-up' : 'fade',
        showDateBadge: true,
      },
      takenAt: s.takenAt,
      width,
      height,
    });
  }

  const now = Date.now();
  const project: ProjectData = {
    id: projectId,
    name: '夏日海岸小旅行（示範專案）',
    aspectRatio: '16:9',
    clips,
    audioTrack: {
      id: generateId('audio'),
      sourceType: 'builtin',
      builtinId: 'warm-piano',
      name: '晨光微風・溫馨鋼琴',
      duration: 32,
      startOffset: 0,
      trimStart: 0,
      trimEnd: 32,
      loop: true,
      volume: 0.72,
      fadeIn: 1.2,
      fadeOut: 2.0,
      duckOnVideoAudio: true,
    },
    globalFilter: 'none',
    coverThumbUrl,
    createdAt: now,
    updatedAt: now,
  };

  await saveProject(project);
  return project;
}
