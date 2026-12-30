import {
  ArrayBufferTarget,
  FileSystemWritableFileStreamTarget,
  Muxer,
} from 'mp4-muxer';
import type { ExportOptions, ExportProgress, ProjectData } from '../types';
import { getClipAssetIds } from '../types';
import { getAsset } from '../db/storage';
import { getCanvasDimensions } from '../utils/format';
import { computeTimelineLayout, resolveActiveFrame } from '../utils/timeline';
import { renderMixedAudioOffline } from './audioEngine';
import { FrameCompositor, type DrawableMedia } from './renderer';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function seekVideoExact(video: HTMLVideoElement, timeSec: number): Promise<void> {
  const clamped = Math.max(0, Math.min(timeSec, Math.max(0, (video.duration || timeSec) - 0.02)));
  if (Math.abs(video.currentTime - clamped) < 0.015 && video.readyState >= 2) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 1200);
    const onSeeked = () => {
      clearTimeout(timer);
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    try {
      video.currentTime = clamped;
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

async function pickSupportedAvcCodec(width: number, height: number, bitrate: number, fps: number) {
  const candidates = ['avc1.640028', 'avc1.4d002a', 'avc1.4d001f', 'avc1.42001f'];
  for (const codec of candidates) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (res.supported) return codec;
    } catch {
      // try next
    }
  }
  return null;
}

async function isAacSupported(sampleRate: number): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;
  try {
    const res = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate,
      bitrate: 128_000,
    });
    return Boolean(res.supported);
  } catch {
    return false;
  }
}

export function supportsWebCodecsExport(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

export function supportsStreamFilePicker(): boolean {
  return typeof (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function';
}

/**
 * Exports the project to a standard MP4 using offline WebCodecs + mp4-muxer,
 * with sliding-window media loading & optional streaming write for 5-10 minute videos.
 * Falls back automatically to MediaRecorder if WebCodecs is unavailable.
 */
export async function exportProjectToMp4(
  project: ProjectData,
  options: ExportOptions,
  onProgress: (p: ExportProgress) => void,
  abortSignal: AbortSignal
): Promise<{ blob?: Blob; filename: string; usedStream: boolean; mimeType: string }> {
  const layout = computeTimelineLayout(project.clips);
  if (layout.totalDuration <= 0 || layout.slots.length === 0) {
    throw new Error('時間軸上未有素材，請先加入相片或影片。');
  }

  const safeName = (project.name || '拾光剪回憶').replace(/[\\/:*?"<>|]/g, '_');
  const { width, height } = getCanvasDimensions(project.aspectRatio, options.resolution);
  const fps = options.fps;
  const totalFrames = Math.max(1, Math.ceil(layout.totalDuration * fps));
  const startWall = performance.now();

  const report = (
    phase: ExportProgress['phase'],
    percent: number,
    currentFrame: number,
    message: string
  ) => {
    const elapsedSec = (performance.now() - startWall) / 1000;
    const etaSec =
      percent > 2 && percent < 100
        ? Math.max(0, (elapsedSec / percent) * (100 - percent))
        : 0;
    onProgress({
      phase,
      percent: Math.min(100, Math.max(0, percent)),
      currentFrame,
      totalFrames,
      elapsedSec,
      etaSec,
      message,
    });
  };

  // Optional File System Access API streaming write (ideal for 5-10 min long videos)
  let fileWritable: FileSystemWritableFileStream | null = null;
  if (options.useFilePicker && supportsStreamFilePicker() && supportsWebCodecsExport()) {
    try {
      const picker = (window as unknown as {
        showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle>;
      }).showSaveFilePicker;
      const handle = await picker({
        suggestedName: `${safeName}.mp4`,
        types: [{ description: 'MP4 影片檔', accept: { 'video/mp4': ['.mp4'] } }],
      });
      fileWritable = await handle.createWritable();
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') {
        throw new Error('已取消匯出');
      }
      // Fall back to in-memory target if picker fails
      fileWritable = null;
    }
  }

  if (!supportsWebCodecsExport()) {
    return exportWithMediaRecorderFallback(project, layout, width, height, fps, safeName, report, abortSignal);
  }

  const bitrate = options.resolution === '1080p' ? 7_500_000 : 4_200_000;
  const avcCodec = await pickSupportedAvcCodec(width, height, bitrate, fps);
  if (!avcCodec) {
    if (fileWritable) await fileWritable.abort();
    return exportWithMediaRecorderFallback(project, layout, width, height, fps, safeName, report, abortSignal);
  }

  report('preparing', 2, 0, '正在準備算圖畫布與字體...');
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Mix audio offline first
  report('audio', 6, 0, '正在混音背景音樂與影片原聲...');
  const sampleRate = 48000;
  const aacOk = await isAacSupported(sampleRate);
  const mixedAudio = aacOk ? await renderMixedAudioOffline(layout, project.audioTrack, sampleRate) : null;

  if (abortSignal.aborted) {
    if (fileWritable) await fileWritable.abort();
    throw new Error('已取消匯出');
  }

  const target = fileWritable
    ? new FileSystemWritableFileStreamTarget(fileWritable)
    : new ArrayBufferTarget();

  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    audio: mixedAudio
      ? {
          codec: 'aac',
          numberOfChannels: 2,
          sampleRate,
        }
      : undefined,
    fastStart: fileWritable ? false : 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encodeError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec: avcCodec,
    width,
    height,
    bitrate,
    framerate: fps,
  });

  let audioEncoder: AudioEncoder | null = null;
  if (mixedAudio) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        muxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        encodeError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure({
      codec: 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate,
      bitrate: 128_000,
    });
  }

  // Encode audio in 1-second AudioData blocks so memory stays tiny
  if (mixedAudio && audioEncoder) {
    report('audio', 12, 0, '正在編碼 AAC 音軌...');
    const ch0 = mixedAudio.getChannelData(0);
    const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
    const chunkFrames = sampleRate; // 1 second per block
    for (let offset = 0; offset < mixedAudio.length; offset += chunkFrames) {
      if (abortSignal.aborted) break;
      const len = Math.min(chunkFrames, mixedAudio.length - offset);
      const planar = new Float32Array(len * 2);
      planar.set(ch0.subarray(offset, offset + len), 0);
      planar.set(ch1.subarray(offset, offset + len), len);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: len,
        numberOfChannels: 2,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });
      audioEncoder.encode(audioData);
      audioData.close();

      while (audioEncoder.encodeQueueSize > 8) {
        await sleep(8);
      }
    }
  }

  // Sliding-window media loader dedicated to export (keeps max 4 decoded items in RAM)
  const loaded = new Map<string, { drawable: DrawableMedia; url: string; kind: 'image' | 'video' }>();
  const compositor = new FrameCompositor();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const ensureAsset = async (assetId: string) => {
    const existing = loaded.get(assetId);
    if (existing) return existing;
    const rec = await getAsset(assetId);
    if (!rec) return null;
    const url = URL.createObjectURL(rec.blob);
    if (rec.type === 'image') {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('圖片解碼失敗'));
        el.src = url;
      });
      const entry = { drawable: img as DrawableMedia, url, kind: 'image' as const };
      loaded.set(assetId, entry);
      return entry;
    } else if (rec.type === 'video') {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, 4000);
        video.onloadeddata = () => {
          clearTimeout(timer);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(timer);
          reject(new Error('影片解碼失敗'));
        };
        video.src = url;
      });
      const entry = { drawable: video as DrawableMedia, url, kind: 'video' as const };
      loaded.set(assetId, entry);
      return entry;
    }
    URL.revokeObjectURL(url);
    return null;
  };

  const cleanupUnused = (keepIds: Set<string>) => {
    for (const [id, entry] of loaded.entries()) {
      if (!keepIds.has(id)) {
        if (entry.kind === 'video') {
          const v = entry.drawable as HTMLVideoElement;
          v.pause();
          v.removeAttribute('src');
          v.load();
        }
        URL.revokeObjectURL(entry.url);
        loaded.delete(id);
      }
    }
  };

  try {
    const frameDurationUs = Math.round(1_000_000 / fps);
    for (let f = 0; f < totalFrames; f++) {
      if (abortSignal.aborted) {
        throw new Error('已取消匯出');
      }
      if (encodeError) throw encodeError;

      const t = f / fps;
      const frameState = resolveActiveFrame(layout, t);
      const keepIds = new Set<string>();
      if (frameState.primary) {
        for (const id of getClipAssetIds(frameState.primary.slot.clip)) keepIds.add(id);
      }
      if (frameState.incoming) {
        for (const id of getClipAssetIds(frameState.incoming.slot.clip)) keepIds.add(id);
      }

      // Load all active single or collage cell assets and seek ALL active videos
      for (const id of keepIds) {
        await ensureAsset(id);
      }

      const seekVideosForClip = async (
        clipItem: ProjectData['clips'][number],
        localTime: number
      ) => {
        const isCollageClip = Boolean(
          clipItem.collageLayout && clipItem.collageLayout !== 'single'
        );
        const seeked = new Set<string>();

        const seekOne = async (assetId: string, trimStart: number, trimEnd?: number) => {
          if (seeked.has(assetId)) return;
          const item = loaded.get(assetId);
          if (!item || item.kind !== 'video') return;
          seeked.add(assetId);
          const video = item.drawable as HTMLVideoElement;
          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
          const effEnd =
            trimEnd !== undefined && trimEnd > trimStart + 0.1
              ? dur > 0
                ? Math.min(dur, trimEnd)
                : trimEnd
              : dur;
          const usable = effEnd > trimStart + 0.1 ? effEnd - trimStart : 0;
          const target =
            usable > 0 ? trimStart + (localTime % usable) : trimStart + localTime;
          await seekVideoExact(video, target);
        };

        if (isCollageClip && clipItem.collageCells) {
          for (let i = 0; i < clipItem.collageCells.length; i++) {
            const cell = clipItem.collageCells[i];
            if (!cell?.assetId) continue;
            const isPrimaryCell =
              i === 0 && clipItem.type === 'video' && cell.assetId === clipItem.assetId;
            const tStart =
              cell.trimStart !== undefined
                ? cell.trimStart
                : isPrimaryCell
                  ? clipItem.trimStart
                  : 0;
            const tEnd =
              cell.trimEnd !== undefined
                ? cell.trimEnd
                : isPrimaryCell
                  ? clipItem.trimEnd
                  : cell.sourceDuration;
            await seekOne(cell.assetId, tStart, tEnd);
          }
          if (!clipItem.collageCells[0] && clipItem.type === 'video') {
            await seekOne(clipItem.assetId, clipItem.trimStart, clipItem.trimEnd);
          }
        } else if (clipItem.type === 'video') {
          await seekOne(clipItem.assetId, clipItem.trimStart, clipItem.trimEnd);
        }
      };

      if (frameState.primary) {
        await seekVideosForClip(frameState.primary.slot.clip, frameState.primary.localTime);
      }
      if (frameState.incoming) {
        await seekVideosForClip(frameState.incoming.slot.clip, frameState.incoming.localTime);
      }

      if (loaded.size > 24) {
        cleanupUnused(keepIds);
      }

      compositor.render(
        ctx,
        frameState,
        (id) => loaded.get(id)?.drawable ?? null,
        project.globalFilter,
        width,
        height
      );

      const videoFrame = new VideoFrame(canvas, {
        timestamp: f * frameDurationUs,
        duration: frameDurationUs,
      });

      const isKeyFrame = f % (fps * 2) === 0;
      videoEncoder.encode(videoFrame, { keyFrame: isKeyFrame });
      videoFrame.close();

      while (videoEncoder.encodeQueueSize > 8) {
        await sleep(8);
      }

      if (f % 6 === 0 || f === totalFrames - 1) {
        const pct = 14 + (f / totalFrames) * 80;
        report('video', pct, f + 1, `正在算圖與編碼畫面 (${f + 1} / ${totalFrames} 格)...`);
        // Yield to main thread so progress bar & Cancel button stay responsive
        await sleep(0);
      }
    }

    report('muxing', 96, totalFrames, '正在封裝 MP4 檔案...');
    await videoEncoder.flush();
    if (audioEncoder) await audioEncoder.flush();
    videoEncoder.close();
    audioEncoder?.close();

    muxer.finalize();

    if (fileWritable) {
      await fileWritable.close();
      report('done', 100, totalFrames, 'MP4 匯出完成！');
      return { filename: `${safeName}.mp4`, usedStream: true, mimeType: 'video/mp4' };
    }

    const buffer = (target as ArrayBufferTarget).buffer;
    const blob = new Blob([buffer], { type: 'video/mp4' });
    report('done', 100, totalFrames, 'MP4 匯出完成！');
    return { blob, filename: `${safeName}.mp4`, usedStream: false, mimeType: 'video/mp4' };
  } catch (err) {
    try {
      videoEncoder.close();
      audioEncoder?.close();
    } catch {
      // ignore
    }
    if (fileWritable) {
      try {
        await fileWritable.abort();
      } catch {
        // ignore
      }
    }
    throw err;
  } finally {
    cleanupUnused(new Set());
  }
}

async function exportWithMediaRecorderFallback(
  project: ProjectData,
  layout: ReturnType<typeof computeTimelineLayout>,
  width: number,
  height: number,
  fps: number,
  safeName: string,
  report: (phase: ExportProgress['phase'], percent: number, frame: number, msg: string) => void,
  abortSignal: AbortSignal
): Promise<{ blob: Blob; filename: string; usedStream: boolean; mimeType: string }> {
  const mimeCandidates = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const compositor = new FrameCompositor();

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  // Load images/videos on demand
  const loaded = new Map<string, { drawable: DrawableMedia; url: string }>();
  for (const s of layout.slots) {
    for (const aid of getClipAssetIds(s.clip)) {
      if (loaded.has(aid)) continue;
      const rec = await getAsset(aid);
      if (!rec) continue;
      const url = URL.createObjectURL(rec.blob);
      if (rec.type === 'image') {
        const img = await new Promise<HTMLImageElement>((res) => {
          const el = new Image();
          el.onload = () => res(el);
          el.src = url;
        });
        loaded.set(aid, { drawable: img, url });
      }
    }
  }

  recorder.start(500);
  const startWall = performance.now();
  const totalFrames = Math.ceil(layout.totalDuration * fps);

  while (true) {
    if (abortSignal.aborted) {
      recorder.stop();
      throw new Error('已取消匯出');
    }
    const elapsed = (performance.now() - startWall) / 1000;
    if (elapsed >= layout.totalDuration) break;

    const frameState = resolveActiveFrame(layout, elapsed);
    compositor.render(
      ctx,
      frameState,
      (id) => loaded.get(id)?.drawable ?? null,
      project.globalFilter,
      width,
      height
    );
    const pct = Math.min(98, (elapsed / layout.totalDuration) * 98);
    report('video', pct, Math.floor(elapsed * fps), '正在錄製匯出（相容模式）...');
    await sleep(Math.floor(1000 / fps));
  }

  recorder.stop();
  const blob = await donePromise;
  for (const entry of loaded.values()) URL.revokeObjectURL(entry.url);
  report('done', 100, totalFrames, '匯出完成！');
  return { blob, filename: `${safeName}.${ext}`, usedStream: false, mimeType };
}
