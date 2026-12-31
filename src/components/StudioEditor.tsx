import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  Loader2,
} from 'lucide-react';
import type {
  AspectRatio,
  AudioTrackConfig,
  BackgroundPreset,
  BuiltinTrackId,
  ClipItem,
  CollageCell,
  ColorFilter,
  ProjectData,
  SelectionTarget,
  TransitionType,
} from '../types';
import { computeLongestCollageVideoDuration, getClipAssetIds } from '../types';
import { getAsset, saveAsset, saveProject } from '../db/storage';
import { MediaSourceCache } from '../engine/mediaCache';
import { FrameCompositor } from '../engine/renderer';
import {
  BUILTIN_TRACKS,
  extractWaveformPeaks,
  renderBuiltinTrackBuffer,
} from '../engine/musicSynth';
import { LiveAudioController, resolveAudioTrackBuffer } from '../engine/audioEngine';
import { extractAudioDuration, ingestImageAssetOnly, ingestMediaFile } from '../utils/media';
import { computeTimelineLayout, resolveActiveFrame } from '../utils/timeline';
import { clamp, generateId, getCanvasDimensions } from '../utils/format';
import { MediaSidebar } from './MediaSidebar';
import { PreviewStage } from './PreviewStage';
import { InspectorPanel } from './InspectorPanel';
import { Timeline } from './Timeline';
import { ExportModal } from './ExportModal';

interface StudioEditorProps {
  initialProject: ProjectData;
  onBackToHub: () => void;
  onNotify: (msg: string) => void;
}

export const StudioEditor: React.FC<StudioEditorProps> = ({
  initialProject,
  onBackToHub,
  onNotify,
}) => {
  const [project, setProject] = useState<ProjectData>(initialProject);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [selection, setSelection] = useState<SelectionTarget>(
    initialProject.clips[0] ? { kind: 'clip', clipId: initialProject.clips[0].id } : null
  );
  const [currentTime, setCurrentTime] = useState(
    initialProject.clips.length > 0 ? Math.min(0.6, initialProject.clips[0].duration * 0.25) : 0
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [importing, setImporting] = useState(false);
  const [thumbUrls, setThumbUrls] = useState<Record<string, string>>({});
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [auditioningId, setAuditioningId] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedClipIds, setSelectedClipIds] = useState<string[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const quickUploadInputRef = useRef<HTMLInputElement | null>(null);
  const insertUploadInputRef = useRef<HTMLInputElement | null>(null);
  const pendingInsertIndexRef = useRef<number | undefined>(undefined);

  const mediaCacheRef = useRef<MediaSourceCache | null>(null);
  if (!mediaCacheRef.current) mediaCacheRef.current = new MediaSourceCache();

  const compositorRef = useRef<FrameCompositor | null>(null);
  if (!compositorRef.current) compositorRef.current = new FrameCompositor();

  const audioCtrlRef = useRef<LiveAudioController | null>(null);
  if (!audioCtrlRef.current) audioCtrlRef.current = new LiveAudioController();

  const bgmBufferRef = useRef<AudioBuffer | null>(null);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;

  const previewMutedRef = useRef(previewMuted);
  previewMutedRef.current = previewMuted;

  const layout = useMemo(() => computeTimelineLayout(project.clips), [project.clips]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const projectRef = useRef(project);
  projectRef.current = project;

  // Dispose engines on unmount
  useEffect(() => {
    const cache = mediaCacheRef.current;
    const audioCtrl = audioCtrlRef.current;
    return () => {
      cache?.dispose();
      audioCtrl?.dispose();
    };
  }, []);

  // Debounced IndexedDB auto-save (500ms)
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      const updated = { ...project, updatedAt: Date.now() };
      void saveProject(updated).then(() => setSaveState('saved'));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [project]);

  // Load lightweight thumbnails for all clips and collage cells
  useEffect(() => {
    let active = true;
    const cache = mediaCacheRef.current!;
    const allIds = new Set<string>();
    for (const c of project.clips) {
      for (const id of getClipAssetIds(c)) allIds.add(id);
    }
    const missing = Array.from(allIds).filter((id) => !thumbUrls[id]);

    if (missing.length === 0) return;
    void (async () => {
      const next: Record<string, string> = {};
      for (const id of missing) {
        const url = await cache.getThumbUrl(id);
        if (url) next[id] = url;
      }
      if (active && Object.keys(next).length > 0) {
        setThumbUrls((prev) => ({ ...prev, ...next }));
      }
    })();
    return () => {
      active = false;
    };
  }, [project.clips, thumbUrls]);

  // Decode BGM AudioBuffer + compute waveform peaks whenever audio track source changes
  const audioKey = project.audioTrack
    ? `${project.audioTrack.sourceType}:${project.audioTrack.builtinId ?? ''}:${project.audioTrack.assetId ?? ''}`
    : 'none';

  useEffect(() => {
    let cancelled = false;
    if (!project.audioTrack) {
      bgmBufferRef.current = null;
      setWaveformPeaks([]);
      return;
    }
    void resolveAudioTrackBuffer(project.audioTrack).then((buf) => {
      if (cancelled) return;
      bgmBufferRef.current = buf;
      if (buf) {
        setWaveformPeaks(extractWaveformPeaks(buf, 88));
      } else {
        setWaveformPeaks([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [audioKey]);

  // Render a single frame at time `t` onto the preview Canvas
  const renderAtTime = useCallback(
    async (t: number, syncVideoSeek: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const curProject = projectRef.current;
      const curLayout = layoutRef.current;
      const { width, height } = getCanvasDimensions(curProject.aspectRatio, 'preview');
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const frameState = resolveActiveFrame(curLayout, t);
      const cache = mediaCacheRef.current!;

      // Prefetch sliding window (including all collage cell assets)
      if (frameState.primary) {
        const idx = frameState.primary.slot.index;
        const windowIds: string[] = [];
        for (const s of curLayout.slots.slice(Math.max(0, idx - 1), Math.min(curLayout.slots.length, idx + 3))) {
          windowIds.push(...getClipAssetIds(s.clip));
        }
        cache.prefetchWindow(windowIds);
      }

      // Ensure all visible single or collage assets are ready
      const activeIds = new Set<string>();
      if (frameState.primary) {
        for (const id of getClipAssetIds(frameState.primary.slot.clip)) activeIds.add(id);
      }
      if (frameState.incoming) {
        for (const id of getClipAssetIds(frameState.incoming.slot.clip)) activeIds.add(id);
      }

      for (const id of activeIds) {
        if (!cache.getSync(id)) {
          await cache.ensureLoaded(id);
        }
      }

      // Sync ALL video elements (single clips AND video collage sub-cells)
      const syncVideoForSlot = (
        slotInfo: { slot: { clip: ClipItem }; localTime: number } | undefined
      ) => {
        if (!slotInfo) return;
        const { clip } = slotInfo.slot;
        const isCollageClip = Boolean(clip.collageLayout && clip.collageLayout !== 'single');
        const synced = new Set<string>();

        const syncOneVideo = (
          assetId: string,
          trimStart: number,
          trimEnd: number | undefined,
          muted: boolean,
          volume: number
        ) => {
          if (synced.has(assetId)) return;
          const loaded = cache.getSync(assetId);
          if (!loaded || loaded.kind !== 'video') return;
          synced.add(assetId);
          const video = loaded.video;
          const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
          const effEnd =
            trimEnd !== undefined && trimEnd > trimStart + 0.1
              ? dur > 0
                ? Math.min(dur, trimEnd)
                : trimEnd
              : dur;
          const usable = effEnd > trimStart + 0.1 ? effEnd - trimStart : 0;
          const targetSec =
            usable > 0
              ? trimStart + (slotInfo.localTime % usable)
              : trimStart + slotInfo.localTime;
          video.muted = previewMutedRef.current || muted;
          video.volume = clamp(volume, 0, 1);

          if (isPlayingRef.current) {
            if (Math.abs(video.currentTime - targetSec) > 0.35) {
              try {
                video.currentTime = targetSec;
              } catch {
                // ignore
              }
            }
            if (video.paused) {
              void video.play().catch(() => {});
            }
          } else if (syncVideoSeek) {
            if (!video.paused) video.pause();
            if (Math.abs(video.currentTime - targetSec) > 0.04) {
              const redrawAfterSeek = () => {
                if (!isPlayingRef.current && canvasRef.current) {
                  const c2 = canvasRef.current.getContext('2d');
                  if (c2) {
                    const fs = resolveActiveFrame(layoutRef.current, currentTimeRef.current);
                    const dims = getCanvasDimensions(projectRef.current.aspectRatio, 'preview');
                    compositorRef.current!.render(
                      c2,
                      fs,
                      (id) => {
                        const it = cache.getSync(id);
                        return it ? (it.kind === 'image' ? it.image : it.video) : null;
                      },
                      projectRef.current.globalFilter,
                      dims.width,
                      dims.height
                    );
                  }
                }
              };
              video.addEventListener('seeked', redrawAfterSeek, { once: true });
              try {
                video.currentTime = targetSec;
              } catch {
                video.removeEventListener('seeked', redrawAfterSeek);
              }
            }
          }
        };

        if (isCollageClip && clip.collageCells) {
          for (let i = 0; i < clip.collageCells.length; i++) {
            const cell = clip.collageCells[i];
            if (!cell?.assetId) continue;
            const isPrimaryCell =
              i === 0 && cell.assetId === clip.assetId && clip.type === 'video';
            const tStart =
              cell.trimStart !== undefined
                ? cell.trimStart
                : isPrimaryCell
                  ? clip.trimStart
                  : 0;
            const tEnd =
              cell.trimEnd !== undefined
                ? cell.trimEnd
                : isPrimaryCell
                  ? clip.trimEnd
                  : cell.sourceDuration;
            syncOneVideo(
              cell.assetId,
              tStart,
              tEnd,
              isPrimaryCell ? clip.muted : cell.muted !== false,
              isPrimaryCell ? clip.volume : cell.volume ?? 0.8
            );
          }
        } else if (clip.type === 'video') {
          syncOneVideo(clip.assetId, clip.trimStart, clip.trimEnd, clip.muted, clip.volume);
        }
      };

      syncVideoForSlot(frameState.primary ?? undefined);
      syncVideoForSlot(frameState.incoming);

      compositorRef.current!.render(
        ctx,
        frameState,
        (assetId) => {
          const item = cache.getSync(assetId);
          if (!item) return null;
          return item.kind === 'image' ? item.image : item.video;
        },
        curProject.globalFilter,
        width,
        height
      );
    },
    []
  );

  // Re-render preview whenever project edits or scrubbed time change while paused
  useEffect(() => {
    if (!isPlaying) {
      void renderAtTime(currentTime, true);
    }
  }, [project, currentTime, isPlaying, renderAtTime]);

  // Playback loop (requestAnimationFrame + Web Audio BGM sync)
  useEffect(() => {
    if (!isPlaying) {
      audioCtrlRef.current?.stopBgm();
      mediaCacheRef.current?.pauseAllVideos();
      return;
    }

    const total = layoutRef.current.totalDuration;
    if (total <= 0) {
      setIsPlaying(false);
      return;
    }

    let startTimelineTime = currentTimeRef.current;
    if (startTimelineTime >= total - 0.05) {
      startTimelineTime = 0;
      setCurrentTime(0);
    }

    const startWall = performance.now();

    // Start BGM synced to playhead
    const audioTrack = projectRef.current.audioTrack;
    if (audioTrack && bgmBufferRef.current && !previewMutedRef.current) {
      audioCtrlRef.current?.startBgm(
        bgmBufferRef.current,
        audioTrack,
        startTimelineTime,
        total,
        layoutRef.current
      );
    }

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = (now - startWall) / 1000;
      const nextT = startTimelineTime + elapsed;
      const curTotal = layoutRef.current.totalDuration;

      if (nextT >= curTotal) {
        setCurrentTime(curTotal);
        void renderAtTime(curTotal, true);
        setIsPlaying(false);
        return;
      }

      setCurrentTime(nextT);
      if (!previewMutedRef.current) {
        audioCtrlRef.current?.updateBgmGain(
          nextT,
          curTotal,
          projectRef.current.audioTrack,
          layoutRef.current
        );
      }
      void renderAtTime(nextT, false);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      audioCtrlRef.current?.stopBgm();
      mediaCacheRef.current?.pauseAllVideos();
    };
  }, [isPlaying, renderAtTime]);

  // Mute toggle during active playback
  useEffect(() => {
    if (!isPlaying) return;
    if (previewMuted) {
      audioCtrlRef.current?.stopBgm();
    } else if (project.audioTrack && bgmBufferRef.current) {
      audioCtrlRef.current?.startBgm(
        bgmBufferRef.current,
        project.audioTrack,
        currentTimeRef.current,
        layoutRef.current.totalDuration,
        layoutRef.current
      );
    }
  }, [previewMuted, isPlaying, project.audioTrack]);

  // Spacebar shortcut for Play/Pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (layoutRef.current.totalDuration > 0) {
          setIsPlaying((p) => !p);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Handlers
  const handleUploadMedia = async (files: FileList | File[], insertIndex?: number) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    setIsPlaying(false);
    setImporting(true);
    try {
      const newClips: ClipItem[] = [];
      const newThumbs: Record<string, string> = {};
      let firstCover: string | undefined;

      for (const file of arr) {
        try {
          const { clip, coverDataUrl } = await ingestMediaFile(project.id, file);
          newClips.push(clip);
          if (coverDataUrl) {
            newThumbs[clip.assetId] = coverDataUrl;
            if (!firstCover) firstCover = coverDataUrl;
          }
        } catch (err) {
          onNotify(err instanceof Error ? err.message : `無法匯入 ${file.name}`);
        }
      }

      if (Object.keys(newThumbs).length > 0) {
        setThumbUrls((prev) => ({ ...prev, ...newThumbs }));
      }

      if (newClips.length > 0) {
        const currentClips = projectRef.current.clips;
        const clampedIndex =
          insertIndex !== undefined
            ? Math.max(0, Math.min(insertIndex, currentClips.length))
            : undefined;
        const nextClipsSnapshot = [...currentClips];
        if (clampedIndex !== undefined) {
          nextClipsSnapshot.splice(clampedIndex, 0, ...newClips);
        } else {
          nextClipsSnapshot.push(...newClips);
        }
        setProject((prev) => {
          const nextClips = [...prev.clips];
          if (clampedIndex !== undefined) {
            const idx = Math.max(0, Math.min(clampedIndex, nextClips.length));
            nextClips.splice(idx, 0, ...newClips);
          } else {
            nextClips.push(...newClips);
          }
          return {
            ...prev,
            coverThumbUrl: prev.coverThumbUrl || firstCover,
            clips: nextClips,
          };
        });
        setSelection({ kind: 'clip', clipId: newClips[0].id });
        // Seek preview cleanly onto the newly inserted clip
        const nextLayout = computeTimelineLayout(nextClipsSnapshot);
        const insertedSlot = nextLayout.slots.find((s) => s.clip.id === newClips[0].id);
        if (insertedSlot) {
          setCurrentTime(insertedSlot.start + Math.min(0.6, insertedSlot.duration * 0.25));
        }
        onNotify(
          clampedIndex !== undefined
            ? `已於第 ${clampedIndex + 1} 個位置插入 ${newClips.length} 個畫面`
            : `已加入 ${newClips.length} 個素材`
        );
      }
    } finally {
      setImporting(false);
    }
  };

  const triggerInsertMediaAt = (insertIndex: number) => {
    pendingInsertIndexRef.current = insertIndex;
    insertUploadInputRef.current?.click();
  };

  const handleReplaceClipMediaFromFile = async (clipId: string, file: File) => {
    setIsPlaying(false);
    setImporting(true);
    try {
      const { clip: incoming, coverDataUrl } = await ingestMediaFile(project.id, file);
      if (coverDataUrl) {
        setThumbUrls((prev) => ({ ...prev, [incoming.assetId]: coverDataUrl }));
      }
      setProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) => {
          if (c.id !== clipId) return c;
          const isIncomingVideo = incoming.type === 'video';
          const nextDur = isIncomingVideo
            ? incoming.duration
            : c.type === 'video'
              ? 4
              : c.duration;
          const nextCells = c.collageCells?.map((cell, idx) =>
            idx === 0 && cell && cell.assetId === c.assetId
              ? {
                  ...cell,
                  assetId: incoming.assetId,
                  mediaType: incoming.type,
                  name: incoming.name,
                  sourceDuration: isIncomingVideo ? incoming.sourceDuration : undefined,
                  crop: undefined,
                  trimStart: 0,
                  trimEnd: isIncomingVideo ? incoming.trimEnd : undefined,
                  muted: isIncomingVideo ? false : true,
                  volume: isIncomingVideo ? 0.85 : cell.volume,
                }
              : cell
          );
          return {
            ...c,
            assetId: incoming.assetId,
            type: incoming.type,
            name: incoming.name,
            duration: nextDur,
            sourceDuration: isIncomingVideo ? incoming.sourceDuration : undefined,
            crop: undefined,
            trimStart: 0,
            trimEnd: isIncomingVideo ? incoming.trimEnd : nextDur,
            kenBurns: isIncomingVideo ? 'none' : c.type === 'video' ? 'auto' : c.kenBurns,
            muted: isIncomingVideo ? false : true,
            volume: isIncomingVideo ? 0.85 : c.volume,
            takenAt: incoming.takenAt,
            gps: incoming.gps,
            locationName: incoming.locationName,
            width: incoming.width,
            height: incoming.height,
            caption: {
              ...c.caption,
              showLocationBadge: incoming.locationName ? c.caption.showLocationBadge : false,
            },
            collageCells: nextCells,
          };
        }),
      }));
      onNotify(`已替換為「${incoming.name}」`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : `無法替換 ${file.name}`);
    } finally {
      setImporting(false);
    }
  };

  const handleReplaceClipMediaFromExisting = async (clipId: string, assetId: string) => {
    setIsPlaying(false);
    const asset = await getAsset(assetId);
    if (!asset) {
      onNotify('找不到該素材檔案');
      return;
    }
    const cleanName = asset.name.replace(/\.[^.]+$/, '');
    const isIncomingVideo = asset.type === 'video';
    const vidDur = isIncomingVideo ? Math.max(0.5, Number((asset.duration ?? 5).toFixed(2))) : undefined;

    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => {
        if (c.id !== clipId) return c;
        const nextDur = isIncomingVideo
          ? vidDur!
          : c.type === 'video'
            ? 4
            : c.duration;
        const nextCells = c.collageCells?.map((cell, idx) =>
          idx === 0 && cell && cell.assetId === c.assetId
            ? {
                ...cell,
                assetId: asset.id,
                mediaType: isIncomingVideo ? ('video' as const) : ('image' as const),
                name: cleanName,
                sourceDuration: vidDur,
                crop: undefined,
                trimStart: 0,
                trimEnd: vidDur,
                muted: isIncomingVideo ? false : true,
                volume: isIncomingVideo ? 0.85 : cell.volume,
              }
            : cell
        );
        return {
          ...c,
          assetId: asset.id,
          type: isIncomingVideo ? 'video' : 'image',
          name: cleanName,
          duration: nextDur,
          sourceDuration: vidDur,
          crop: undefined,
          trimStart: 0,
          trimEnd: isIncomingVideo ? vidDur! : nextDur,
          kenBurns: isIncomingVideo ? 'none' : c.type === 'video' ? 'auto' : c.kenBurns,
          muted: isIncomingVideo ? false : true,
          volume: isIncomingVideo ? 0.85 : c.volume,
          takenAt: asset.takenAt,
          gps: asset.gps,
          locationName: asset.locationName,
          width: asset.width ?? c.width,
          height: asset.height ?? c.height,
          collageCells: nextCells,
        };
      }),
    }));
    onNotify(`已替換為「${cleanName}」`);
  };

  const handleToggleMultiSelectMode = () => {
    setMultiSelectMode((prev) => {
      if (prev) setSelectedClipIds([]);
      return !prev;
    });
  };

  const handleToggleClipSelection = (clipId: string) => {
    setSelectedClipIds((prev) =>
      prev.includes(clipId) ? prev.filter((id) => id !== clipId) : [...prev, clipId]
    );
  };

  const handleSelectAllClips = () => {
    setSelectedClipIds(projectRef.current.clips.map((c) => c.id));
  };

  const handleClearMultiSelection = () => {
    setSelectedClipIds([]);
  };

  const handleBatchDeleteClips = (idsToDelete?: string[]) => {
    const targets = new Set(idsToDelete ?? selectedClipIds);
    if (targets.size === 0) return;
    setIsPlaying(false);
    setProject((prev) => {
      const nextClips = prev.clips.filter((c) => !targets.has(c.id));
      return { ...prev, clips: nextClips };
    });
    if (selection?.kind === 'clip' && targets.has(selection.clipId)) {
      setSelection(null);
    } else if (selection?.kind === 'transition' && targets.has(selection.clipId)) {
      setSelection(null);
    }
    setSelectedClipIds([]);
    setMultiSelectMode(false);
    onNotify(`已一併刪除 ${targets.size} 個畫面`);
  };

  const handleSortByDate = () => {
    setIsPlaying(false);
    setProject((prev) => ({
      ...prev,
      clips: [...prev.clips].sort((a, b) => (a.takenAt ?? 0) - (b.takenAt ?? 0)),
    }));
    onNotify('已依相片拍攝日期（EXIF）排序');
  };

  const handleToggleAllDateBadges = () => {
    setProject((prev) => {
      const allOn = prev.clips.every((c) => c.caption.showDateBadge);
      return {
        ...prev,
        clips: prev.clips.map((c) => ({
          ...c,
          caption: { ...c.caption, showDateBadge: !allOn },
        })),
      };
    });
  };

  const handleToggleAllLocationBadges = () => {
    setProject((prev) => {
      const withLoc = prev.clips.filter((c) => Boolean(c.locationName?.trim()));
      const allOn = withLoc.length > 0 && withLoc.every((c) => Boolean(c.caption.showLocationBadge));
      return {
        ...prev,
        clips: prev.clips.map((c) =>
          c.locationName?.trim()
            ? { ...c, caption: { ...c.caption, showLocationBadge: !allOn } }
            : c
        ),
      };
    });
  };

  const handlePreviewClipProgress = (clipId: string, progress: number) => {
    setIsPlaying(false);
    const slot = layoutRef.current.slots.find((s) => s.clip.id === clipId);
    if (!slot) return;
    const safeEnd =
      slot.effectiveTransitionOut > 0
        ? Math.max(slot.start + 0.1, slot.end - slot.effectiveTransitionOut - 0.04)
        : slot.end - 0.04;
    const target =
      progress >= 0.9
        ? safeEnd
        : slot.start + clamp(progress, 0, 1) * slot.duration;
    setCurrentTime(clamp(target, 0, Math.max(0, layoutRef.current.totalDuration)));
  };

  const handleUploadCollageMedia = async (
    files: FileList | File[]
  ): Promise<
    Array<{ assetId: string; name: string; mediaType: 'image' | 'video'; duration?: number }>
  > => {
    const arr = Array.from(files);
    const results: Array<{
      assetId: string;
      name: string;
      mediaType: 'image' | 'video';
      duration?: number;
    }> = [];
    const newThumbs: Record<string, string> = {};
    for (const file of arr) {
      try {
        const { asset, thumbDataUrl } = await ingestImageAssetOnly(project.id, file);
        results.push({
          assetId: asset.id,
          name: asset.name.replace(/\.[^.]+$/, ''),
          mediaType: asset.type === 'video' ? 'video' : 'image',
          duration: asset.duration,
        });
        if (thumbDataUrl) newThumbs[asset.id] = thumbDataUrl;
      } catch (err) {
        onNotify(err instanceof Error ? err.message : `無法讀取 ${file.name}`);
      }
    }
    if (Object.keys(newThumbs).length > 0) {
      setThumbUrls((prev) => ({ ...prev, ...newThumbs }));
    }
    return results;
  };

  const handleSplitAtPlayhead = () => {
    setIsPlaying(false);
    const curT = currentTimeRef.current;
    const slot = layoutRef.current.slots.find(
      (s) => curT >= s.start + 0.4 && curT <= s.end - 0.4
    );
    if (!slot) {
      onNotify('請將播放頭移至片段中間位置（距離兩端至少 0.4 秒）再剪開');
      return;
    }

    const offset = Number((curT - slot.start).toFixed(2));
    const firstDur = offset;
    const secondDur = Number((slot.duration - offset).toFixed(2));

    setProject((prev) => {
      const idx = prev.clips.findIndex((c) => c.id === slot.clip.id);
      if (idx < 0) return prev;
      const orig = prev.clips[idx];

      const splitCellForFirst = (cell: CollageCell | null, cellIdx: number): CollageCell | null => {
        if (!cell) return null;
        const isVid =
          cell.mediaType === 'video' ||
          (cellIdx === 0 && cell.assetId === orig.assetId && orig.type === 'video');
        if (!isVid) return cell;
        const cStart = cell.trimStart ?? (cellIdx === 0 ? orig.trimStart : 0);
        const cEnd = cell.trimEnd ?? cell.sourceDuration ?? (cellIdx === 0 ? orig.trimEnd : undefined);
        const nextEnd = cEnd !== undefined ? Math.min(cEnd, Number((cStart + firstDur).toFixed(2))) : Number((cStart + firstDur).toFixed(2));
        return {
          ...cell,
          trimStart: cStart,
          trimEnd: Math.max(cStart + 0.2, nextEnd),
        };
      };

      const splitCellForSecond = (cell: CollageCell | null, cellIdx: number): CollageCell | null => {
        if (!cell) return null;
        const isVid =
          cell.mediaType === 'video' ||
          (cellIdx === 0 && cell.assetId === orig.assetId && orig.type === 'video');
        if (!isVid) return cell;
        const cStart = cell.trimStart ?? (cellIdx === 0 ? orig.trimStart : 0);
        const cEnd = cell.trimEnd ?? cell.sourceDuration ?? (cellIdx === 0 ? orig.trimEnd : undefined);
        if (cEnd !== undefined && cEnd > cStart + 0.2) {
          const usable = cEnd - cStart;
          const nextStart = Number((cStart + (firstDur % usable)).toFixed(2));
          return {
            ...cell,
            trimStart: Math.min(nextStart, Number((cEnd - 0.2).toFixed(2))),
            trimEnd: cEnd,
          };
        }
        return { ...cell, trimStart: Number((cStart + firstDur).toFixed(2)) };
      };

      const firstPart: ClipItem = {
        ...structuredClone(orig),
        duration: firstDur,
        trimEnd: orig.type === 'video' ? Number((orig.trimStart + firstDur).toFixed(2)) : firstDur,
        transitionOut: 'none',
        collageCells: orig.collageCells?.map((cell, i) => splitCellForFirst(cell, i)),
      };

      const secondStart =
        orig.type === 'video' ? Number((orig.trimStart + firstDur).toFixed(2)) : 0;
      const secondPart: ClipItem = {
        ...structuredClone(orig),
        id: generateId('clip'),
        name: `${orig.name} (2)`,
        duration: secondDur,
        trimStart: secondStart,
        trimEnd: orig.type === 'video' ? orig.trimEnd : secondDur,
        collageCells: orig.collageCells?.map((cell, i) => splitCellForSecond(cell, i)),
      };

      const next = [...prev.clips];
      next.splice(idx, 1, firstPart, secondPart);
      setSelection({ kind: 'clip', clipId: secondPart.id });
      return { ...prev, clips: next };
    });
    onNotify('已在播放頭位置將片段一分為二');
  };

  const handleApplyBackgroundToAll = (preset: BackgroundPreset) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => ({ ...c, backgroundPreset: preset })),
    }));
    onNotify('已將預設背景套用至全部片段');
  };

  const handleApplyCollagePaddingToAll = (padding: number) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => ({ ...c, collagePadding: padding })),
    }));
    onNotify(`已將四邊留白（${padding}px）套用到所有頁面`);
  };

  const handleUpdateClip = (clipId: string, updater: (clip: ClipItem) => ClipItem) => {
    setProject((prev) => {
      const fallbackDurs: Record<string, number> = {};
      for (const item of prev.clips) {
        if (item.type === 'video' && item.sourceDuration && item.sourceDuration > 0) {
          fallbackDurs[item.assetId] = item.sourceDuration;
        }
        if (item.collageCells) {
          for (const cell of item.collageCells) {
            if (cell?.assetId && cell.sourceDuration && cell.sourceDuration > 0) {
              fallbackDurs[cell.assetId] = cell.sourceDuration;
            }
          }
        }
      }
      return {
        ...prev,
        clips: prev.clips.map((c) => {
          if (c.id !== clipId) return c;
          const updated = updater(c);
          if (
            updated.collageLayout &&
            updated.collageLayout !== 'single' &&
            updated.collageAutoDuration
          ) {
            const longest = computeLongestCollageVideoDuration(updated, fallbackDurs);
            if (longest !== null && Math.abs(updated.duration - longest) > 0.01) {
              return {
                ...updated,
                duration: longest,
                trimEnd: updated.type === 'image' ? longest : updated.trimEnd,
              };
            }
          }
          return updated;
        }),
      };
    });
  };

  const handleDuplicateClip = (clipId: string) => {
    setProject((prev) => {
      const idx = prev.clips.findIndex((c) => c.id === clipId);
      if (idx < 0) return prev;
      const clone: ClipItem = {
        ...structuredClone(prev.clips[idx]),
        id: generateId('clip'),
        name: `${prev.clips[idx].name} (副本)`,
      };
      const next = [...prev.clips];
      next.splice(idx + 1, 0, clone);
      setSelection({ kind: 'clip', clipId: clone.id });
      return { ...prev, clips: next };
    });
  };

  const handleMoveClip = (clipId: string, delta: -1 | 1) => {
    setProject((prev) => {
      const idx = prev.clips.findIndex((c) => c.id === clipId);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= prev.clips.length) return prev;
      const next = [...prev.clips];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, clips: next };
    });
  };

  const handleDeleteClip = (clipId: string) => {
    setIsPlaying(false);
    setProject((prev) => {
      const next = prev.clips.filter((c) => c.id !== clipId);
      return { ...prev, clips: next };
    });
    setSelection(null);
  };

  const handleReorderClips = (fromIndex: number, toIndex: number) => {
    setProject((prev) => {
      const next = [...prev.clips];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { ...prev, clips: next };
    });
  };

  const handleResizeClip = (clipId: string, newDuration: number, trimStartDelta?: number) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => {
        if (c.id !== clipId) return c;
        const isCollage = Boolean(c.collageLayout && c.collageLayout !== 'single');
        if (!isCollage && c.type === 'video') {
          const srcDur = c.sourceDuration ?? c.duration;
          const nextStart =
            trimStartDelta !== undefined
              ? clamp(c.trimStart + trimStartDelta, 0, srcDur - 0.5)
              : c.trimStart;
          const nextEnd = clamp(nextStart + newDuration, nextStart + 0.5, srcDur);
          return {
            ...c,
            trimStart: Number(nextStart.toFixed(2)),
            trimEnd: Number(nextEnd.toFixed(2)),
            duration: Number((nextEnd - nextStart).toFixed(2)),
          };
        }
        return {
          ...c,
          duration: newDuration,
          trimEnd: c.type === 'image' ? newDuration : c.trimEnd,
          collageAutoDuration: isCollage ? false : c.collageAutoDuration,
        };
      }),
    }));
  };

  const handleApplyTransitionToAll = (type: TransitionType, duration: number) => {
    setProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c, idx) =>
        idx < prev.clips.length - 1
          ? { ...c, transitionOut: type, transitionDuration: duration }
          : c
      ),
    }));
    onNotify('已套用轉場到所有片段之間');
  };

  const handleAuditionBuiltin = async (trackId: BuiltinTrackId) => {
    const ctrl = audioCtrlRef.current!;
    if (auditioningId === trackId) {
      ctrl.stopAudition();
      setAuditioningId(null);
      return;
    }
    setIsPlaying(false);
    setAuditioningId(trackId);
    const buf = await renderBuiltinTrackBuffer(trackId);
    ctrl.playAudition(buf, () => setAuditioningId(null));
  };

  const handleApplyBuiltinTrack = (trackId: BuiltinTrackId) => {
    audioCtrlRef.current?.stopAudition();
    setAuditioningId(null);
    const meta = BUILTIN_TRACKS.find((t) => t.id === trackId)!;
    const track: AudioTrackConfig = {
      id: generateId('audio'),
      sourceType: 'builtin',
      builtinId: trackId,
      name: meta.name,
      duration: meta.duration,
      startOffset: 0,
      trimStart: 0,
      trimEnd: meta.duration,
      loop: true,
      volume: 0.72,
      fadeIn: 1.0,
      fadeOut: 2.0,
      duckOnVideoAudio: true,
    };
    setProject((prev) => ({ ...prev, audioTrack: track }));
    setSelection({ kind: 'audio' });
    onNotify(`已套用配樂：${meta.name}`);
  };

  const handleUploadAudio = async (file: File) => {
    try {
      const duration = await extractAudioDuration(file);
      const assetId = generateId('asset');
      await saveAsset({
        id: assetId,
        projectId: project.id,
        type: 'audio',
        name: file.name,
        mimeType: file.type || 'audio/mpeg',
        blob: file,
        duration,
        size: file.size,
        createdAt: Date.now(),
      });

      const track: AudioTrackConfig = {
        id: generateId('audio'),
        sourceType: 'upload',
        assetId,
        name: file.name.replace(/\.[^.]+$/, ''),
        duration,
        startOffset: 0,
        trimStart: 0,
        trimEnd: duration,
        loop: true,
        volume: 0.78,
        fadeIn: 1.0,
        fadeOut: 2.0,
        duckOnVideoAudio: true,
      };
      setProject((prev) => ({ ...prev, audioTrack: track }));
      setSelection({ kind: 'audio' });
      onNotify(`已載入背景音樂：${track.name}`);
    } catch {
      onNotify('無法讀取該音訊檔案，請確認格式為 MP3 / M4A / WAV');
    }
  };

  const handleSeek = (t: number) => {
    const clamped = clamp(t, 0, Math.max(0, layout.totalDuration));
    setCurrentTime(clamped);
    if (isPlaying) {
      // Restart playback cleanly from new playhead position
      setIsPlaying(false);
      requestAnimationFrame(() => setIsPlaying(true));
    }
  };

  const handleBack = async () => {
    setIsPlaying(false);
    audioCtrlRef.current?.stopAudition();
    await saveProject({ ...project, updatedAt: Date.now() });
    onBackToHub();
  };

  return (
    <div className="studio-shell">
      <input
        ref={quickUploadInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleUploadMedia(e.target.files);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={insertUploadInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => {
          const idx = pendingInsertIndexRef.current;
          pendingInsertIndexRef.current = undefined;
          if (e.target.files && e.target.files.length > 0) {
            void handleUploadMedia(e.target.files, idx);
          }
          e.target.value = '';
        }}
      />

      {/* Top Navigation Bar */}
      <header className="studio-topbar">
        <div className="topbar-left">
          <button id="btn-back-hub" className="btn btn-ghost btn-sm" onClick={() => void handleBack()}>
            <ArrowLeft size={15} />
            專案庫
          </button>

          <input
            id="input-project-name"
            className="project-name-input"
            value={project.name}
            onChange={(e) => setProject((prev) => ({ ...prev, name: e.target.value }))}
            aria-label="專案名稱"
          />

          <span className={`save-status ${saveState}`}>
            {saveState === 'saved' ? (
              <>
                <Check size={13} />
                已自動儲存
              </>
            ) : (
              <>
                <Loader2 size={13} />
                儲存中...
              </>
            )}
          </span>
        </div>

        <div className="topbar-center">
          <div className="segmented" role="group" aria-label="畫面比例">
            {(['9:16', '16:9', '1:1'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                id={`btn-ratio-${ratio.replace(':', '-')}`}
                className={project.aspectRatio === ratio ? 'active' : ''}
                onClick={() => setProject((prev) => ({ ...prev, aspectRatio: ratio }))}
              >
                {ratio === '9:16' ? '9:16 直度' : ratio === '16:9' ? '16:9 橫度' : '1:1 正方'}
              </button>
            ))}
          </div>
        </div>

        <div className="topbar-right">
          <button
            id="btn-open-export"
            className="btn btn-primary"
            disabled={project.clips.length === 0}
            onClick={() => {
              setIsPlaying(false);
              setShowExport(true);
            }}
          >
            <Download size={15} />
            匯出 MP4
          </button>
        </div>
      </header>

      {/* Main 3-Column Workspace */}
      <main className="studio-workspace">
        <MediaSidebar
          clips={project.clips}
          thumbUrls={thumbUrls}
          selectedClipId={selection?.kind === 'clip' ? selection.clipId : null}
          multiSelectMode={multiSelectMode}
          selectedClipIds={selectedClipIds}
          audioTrack={project.audioTrack}
          auditioningId={auditioningId}
          importing={importing}
          onUploadMedia={(files) => void handleUploadMedia(files)}
          onInsertMediaAt={triggerInsertMediaAt}
          onSelectClip={(clipId) => {
            setSelection({ kind: 'clip', clipId });
            const slot = layout.slots.find((s) => s.clip.id === clipId);
            if (slot) handleSeek(slot.start + Math.min(0.6, slot.duration * 0.25));
          }}
          onToggleMultiSelectMode={handleToggleMultiSelectMode}
          onToggleClipSelection={handleToggleClipSelection}
          onSelectAllClips={handleSelectAllClips}
          onClearMultiSelection={handleClearMultiSelection}
          onBatchDeleteClips={() => handleBatchDeleteClips()}
          onReorderClips={handleReorderClips}
          onSortByDate={handleSortByDate}
          onToggleAllDateBadges={handleToggleAllDateBadges}
          onToggleAllLocationBadges={handleToggleAllLocationBadges}
          onAuditionBuiltin={(id) => void handleAuditionBuiltin(id)}
          onApplyBuiltinTrack={handleApplyBuiltinTrack}
          onUploadAudio={(file) => void handleUploadAudio(file)}
        />

        <PreviewStage
          canvasRef={canvasRef}
          aspectRatio={project.aspectRatio}
          hasClips={project.clips.length > 0}
          isPlaying={isPlaying}
          currentTime={currentTime}
          totalDuration={layout.totalDuration}
          previewMuted={previewMuted}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={handleSeek}
          onToggleMute={() => setPreviewMuted((m) => !m)}
          onQuickUpload={() => quickUploadInputRef.current?.click()}
        />

        <InspectorPanel
          selection={selection}
          clips={project.clips}
          thumbUrls={thumbUrls}
          audioTrack={project.audioTrack}
          globalFilter={project.globalFilter}
          onUpdateClip={handleUpdateClip}
          onDuplicateClip={handleDuplicateClip}
          onMoveClip={handleMoveClip}
          onDeleteClip={handleDeleteClip}
          onReplaceClipMediaFromFile={(clipId, file) =>
            void handleReplaceClipMediaFromFile(clipId, file)
          }
          onReplaceClipMediaFromExisting={(clipId, assetId) =>
            void handleReplaceClipMediaFromExisting(clipId, assetId)
          }
          onInsertMediaAt={triggerInsertMediaAt}
          onPreviewClipProgress={handlePreviewClipProgress}
          onUploadCollageMedia={handleUploadCollageMedia}
          onApplyBackgroundToAll={handleApplyBackgroundToAll}
          onApplyCollagePaddingToAll={handleApplyCollagePaddingToAll}
          onApplyTransitionToAll={handleApplyTransitionToAll}
          onUpdateAudio={(updater) =>
            setProject((prev) =>
              prev.audioTrack ? { ...prev, audioTrack: updater(prev.audioTrack) } : prev
            )
          }
          onRemoveAudio={() => {
            setProject((prev) => ({ ...prev, audioTrack: null }));
            setSelection(null);
            onNotify('已移除背景音樂');
          }}
          onChangeGlobalFilter={(filter: ColorFilter) =>
            setProject((prev) => ({ ...prev, globalFilter: filter }))
          }
          onNotify={onNotify}
        />
      </main>

      {/* Bottom Free Timeline */}
      <Timeline
        layout={layout}
        thumbUrls={thumbUrls}
        audioTrack={project.audioTrack}
        waveformPeaks={waveformPeaks}
        currentTime={currentTime}
        selection={selection}
        multiSelectMode={multiSelectMode}
        selectedClipIds={selectedClipIds}
        onSeek={handleSeek}
        onSelect={setSelection}
        onToggleMultiSelectMode={handleToggleMultiSelectMode}
        onToggleClipSelection={handleToggleClipSelection}
        onSelectAllClips={handleSelectAllClips}
        onBatchDeleteClips={() => handleBatchDeleteClips()}
        onReorderClips={handleReorderClips}
        onResizeClip={handleResizeClip}
        onQuickAddMedia={() => quickUploadInputRef.current?.click()}
        onInsertMediaAt={triggerInsertMediaAt}
        onSplitAtPlayhead={handleSplitAtPlayhead}
      />

      {showExport && (
        <ExportModal project={project} onClose={() => setShowExport(false)} />
      )}
    </div>
  );
};
