export type AspectRatio = '9:16' | '16:9' | '1:1';
export type FitMode = 'cover' | 'blur' | 'frame';
export type KenBurnsType =
  | 'auto'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'custom'
  | 'none';

export interface KenBurnsCustomConfig {
  startScale: number; // 1.0 .. 1.8
  startX: number; // -100 .. +100 (% of available pan range)
  startY: number; // -100 .. +100 (% of available pan range)
  endScale: number; // 1.0 .. 1.8
  endX: number; // -100 .. +100
  endY: number; // -100 .. +100
}

export type TransitionType = 'none' | 'fade' | 'black' | 'slide-left' | 'zoom' | 'blur';

export type CaptionGridPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'middle-center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

// Legacy aliases ('top' | 'center' | 'bottom') remain accepted for backward compatibility
export type CaptionPosition = CaptionGridPosition | 'top' | 'center' | 'bottom';

export type CaptionAnimation = 'none' | 'fade' | 'slide-up' | 'typewriter';
export type CaptionFont = 'sans' | 'serif' | 'rounded' | 'handwriting';
export type CaptionBgStyle = 'pill' | 'shadow' | 'box' | 'none';
export type ColorFilter = 'none' | 'warm' | 'fresh' | 'vintage' | 'bw';

export type BuiltinTrackId =
  | 'happy-ukulele'
  | 'weekend-pop'
  | 'sunny-travel'
  | 'city-breeze'
  | 'morning-sparkle'
  | 'picnic-whistle'
  | 'warm-piano'
  | 'acoustic-breeze'
  | 'nostalgic-lofi'
  | 'gentle-strings';

export interface GpsCoords {
  lat: number;
  lng: number;
}

export interface CaptionConfig {
  text: string;
  font: CaptionFont;
  fontSize: number; // 24..72 on 1080 reference
  color: string;
  bgStyle: CaptionBgStyle;
  position: CaptionPosition;
  offsetX?: number; // -35 .. +35 (% of canvas width)
  offsetY?: number; // -35 .. +35 (% of canvas height)
  animation: CaptionAnimation;
  showDateBadge: boolean;
  showLocationBadge?: boolean;
}

export interface ClipItem {
  id: string;
  assetId: string;
  type: 'image' | 'video';
  name: string;
  duration: number; // active duration in seconds (for video: trimEnd - trimStart)
  sourceDuration?: number; // original video duration
  trimStart: number;
  trimEnd: number;
  fitMode: FitMode;
  kenBurns: KenBurnsType;
  kenBurnsCustom?: KenBurnsCustomConfig;
  filter: ColorFilter;
  muted: boolean;
  volume: number; // 0..1
  transitionOut: TransitionType;
  transitionDuration: number; // 0.3..1.5s
  caption: CaptionConfig;
  takenAt?: number;
  gps?: GpsCoords;
  locationName?: string;
  width: number;
  height: number;
}

export interface AudioTrackConfig {
  id: string;
  sourceType: 'builtin' | 'upload';
  builtinId?: BuiltinTrackId;
  assetId?: string;
  name: string;
  duration: number;
  startOffset: number; // timeline start in seconds
  trimStart: number; // offset inside audio source
  trimEnd: number; // end inside audio source
  loop: boolean;
  volume: number; // 0..1
  fadeIn: number; // 0..5s
  fadeOut: number; // 0..5s
  duckOnVideoAudio: boolean;
}

export interface ProjectData {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  clips: ClipItem[];
  audioTrack: AudioTrackConfig | null;
  globalFilter: ColorFilter;
  coverThumbUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AssetRecord {
  id: string;
  projectId: string;
  type: 'image' | 'video' | 'audio';
  name: string;
  mimeType: string;
  blob: Blob;
  thumbBlob?: Blob;
  width?: number;
  height?: number;
  duration?: number;
  takenAt?: number;
  gps?: GpsCoords;
  locationName?: string;
  size: number;
  createdAt: number;
}

export interface ClipTimelineSlot {
  clip: ClipItem;
  index: number;
  start: number;
  end: number;
  duration: number;
  effectiveTransitionOut: number;
}

export interface TimelineLayout {
  slots: ClipTimelineSlot[];
  totalDuration: number;
}

export type SelectionTarget =
  | { kind: 'clip'; clipId: string }
  | { kind: 'transition'; clipId: string }
  | { kind: 'audio' }
  | null;

export interface ExportOptions {
  resolution: '720p' | '1080p';
  fps: 30;
  useFilePicker: boolean;
}

export interface ExportProgress {
  phase: 'preparing' | 'audio' | 'video' | 'muxing' | 'done' | 'error' | 'cancelled';
  percent: number;
  currentFrame: number;
  totalFrames: number;
  elapsedSec: number;
  etaSec: number;
  message: string;
  error?: string;
}

export const DEFAULT_KEN_BURNS_CUSTOM: KenBurnsCustomConfig = {
  startScale: 1.08,
  startX: -40,
  startY: 0,
  endScale: 1.24,
  endX: 40,
  endY: 0,
};

export const DEFAULT_CAPTION: CaptionConfig = {
  text: '',
  font: 'sans',
  fontSize: 42,
  color: '#FFFFFF',
  bgStyle: 'pill',
  position: 'bottom-center',
  offsetX: 0,
  offsetY: 0,
  animation: 'fade',
  showDateBadge: false,
  showLocationBadge: false,
};

export function normalizeCaptionPosition(pos: CaptionPosition): CaptionGridPosition {
  if (pos === 'top') return 'top-center';
  if (pos === 'center') return 'middle-center';
  if (pos === 'bottom') return 'bottom-center';
  return pos;
}

export const FONT_FAMILY_MAP: Record<CaptionFont, string> = {
  sans: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
  serif: '"Noto Serif TC", "Songti TC", serif',
  rounded: '"Zen Maru Gothic", "Noto Sans TC", sans-serif',
  handwriting: '"LXGW WenKai TC", "Kaiti TC", cursive',
};

export const FILTER_CSS_MAP: Record<ColorFilter, string> = {
  none: 'none',
  warm: 'sepia(0.18) saturate(1.18) brightness(1.03) contrast(1.02)',
  fresh: 'brightness(1.05) contrast(0.96) saturate(1.14) hue-rotate(-4deg)',
  vintage: 'sepia(0.32) contrast(1.08) brightness(0.97) saturate(0.88)',
  bw: 'grayscale(1) contrast(1.12) brightness(1.02)',
};
