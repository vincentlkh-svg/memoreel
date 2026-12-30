import { getAsset } from '../db/storage';

export type LoadedMediaSource =
  | { kind: 'image'; image: HTMLImageElement; url: string }
  | { kind: 'video'; video: HTMLVideoElement; url: string };

/**
 * Sliding-window LRU media cache designed for 5-10 minute browser timelines.
 * Keeps only a small window of decoded images/video elements in RAM and
 * revokes Object URLs when evicted so long projects stay smooth.
 */
export class MediaSourceCache {
  private cache = new Map<string, LoadedMediaSource>();
  private loading = new Map<string, Promise<LoadedMediaSource | null>>();
  private thumbUrls = new Map<string, string>();
  private maxActiveItems = 24;

  async getThumbUrl(assetId: string): Promise<string | null> {
    if (this.thumbUrls.has(assetId)) {
      return this.thumbUrls.get(assetId)!;
    }
    const record = await getAsset(assetId);
    if (!record) return null;
    const blob = record.thumbBlob ?? (record.type === 'image' ? record.blob : undefined);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    this.thumbUrls.set(assetId, url);
    return url;
  }

  getSync(assetId: string): LoadedMediaSource | null {
    const item = this.cache.get(assetId);
    if (!item) return null;
    // Refresh LRU order
    this.cache.delete(assetId);
    this.cache.set(assetId, item);
    return item;
  }

  async ensureLoaded(assetId: string): Promise<LoadedMediaSource | null> {
    const cached = this.getSync(assetId);
    if (cached) return cached;

    if (this.loading.has(assetId)) {
      return this.loading.get(assetId)!;
    }

    const promise = this.loadFromDb(assetId).finally(() => {
      this.loading.delete(assetId);
    });
    this.loading.set(assetId, promise);
    return promise;
  }

  private async loadFromDb(assetId: string): Promise<LoadedMediaSource | null> {
    const record = await getAsset(assetId);
    if (!record) return null;

    if (record.type === 'image') {
      const url = URL.createObjectURL(record.blob);
      try {
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image decode failed'));
          el.src = url;
        });
        const entry: LoadedMediaSource = { kind: 'image', image, url };
        this.put(assetId, entry);
        return entry;
      } catch {
        URL.revokeObjectURL(url);
        return null;
      }
    }

    if (record.type === 'video') {
      const url = URL.createObjectURL(record.blob);
      const video = document.createElement('video');
      video.playsInline = true;
      video.preload = 'auto';
      video.muted = true;
      try {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(resolve, 4000);
          video.onloadeddata = () => {
            clearTimeout(timeout);
            resolve();
          };
          video.onerror = () => {
            clearTimeout(timeout);
            reject(new Error('Video decode failed'));
          };
          video.src = url;
        });
        const entry: LoadedMediaSource = { kind: 'video', video, url };
        this.put(assetId, entry);
        return entry;
      } catch {
        video.removeAttribute('src');
        URL.revokeObjectURL(url);
        return null;
      }
    }

    return null;
  }

  private put(assetId: string, entry: LoadedMediaSource) {
    this.cache.set(assetId, entry);
    while (this.cache.size > this.maxActiveItems) {
      const oldestKey = this.cache.keys().next().value as string | undefined;
      if (!oldestKey) break;
      this.evict(oldestKey);
    }
  }

  private evict(assetId: string) {
    const entry = this.cache.get(assetId);
    if (!entry) return;
    if (entry.kind === 'video') {
      entry.video.pause();
      entry.video.removeAttribute('src');
      entry.video.load();
    }
    URL.revokeObjectURL(entry.url);
    this.cache.delete(assetId);
  }

  /** Preload active clip plus immediate neighbors for gapless playback */
  prefetchWindow(assetIds: string[]) {
    for (const id of assetIds) {
      if (id && !this.cache.has(id) && !this.loading.has(id)) {
        void this.ensureLoaded(id);
      }
    }
  }

  pauseAllVideos() {
    for (const entry of this.cache.values()) {
      if (entry.kind === 'video' && !entry.video.paused) {
        entry.video.pause();
      }
    }
  }

  dispose() {
    for (const id of Array.from(this.cache.keys())) {
      this.evict(id);
    }
    for (const url of this.thumbUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.thumbUrls.clear();
  }
}
