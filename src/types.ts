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

export type CollageLayout = 'single' | 'split-v' | 'split-h' | 'grid-2x2' | 'grid-3x3';

export interface CollageCell {
  assetId: string;
  name?: string;
  kenBurns: KenBurnsType;
  kenBurnsCustom?: KenBurnsCustomConfig;
  fitMode?: 'cover' | 'contain';
}

export type BackgroundPreset =
  | 'warm-paper'
  | 'pure-white'
  | 'soft-charcoal'
  | 'sunset-glow'
  | 'sky-breeze'
  | 'mint-sage'
  | 'lavender-mist'
  | 'kraft-journal'
  | 'film-strip'
  | 'linen-dots';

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
  backgroundPreset?: BackgroundPreset;
  // Multi-photo collage settings (optional; defaults to 'single')
  collageLayout?: CollageLayout;
  collageCells?: Array<CollageCell | null>;
  collageGap?: number; // 0..24 px on 1080 reference
  collageRadius?: number; // 0..28 px on 1080 reference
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
  startOffset: number;
  trimStart: number;
  trimEnd: number;
  loop: boolean;
  volume: number;
  fadeIn: number;
  fadeOut: number;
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

export function getCollageCellCount(layout?: CollageLayout): number {
  switch (layout) {
    case 'split-v':
    case 'split-h':
      return 2;
    case 'grid-2x2':
      return 4;
    case 'grid-3x3':
      return 9;
    default:
      return 1;
  }
}

export function getClipAssetIds(clip: ClipItem): string[] {
  const ids = new Set<string>();
  if (clip.assetId) ids.add(clip.assetId);
  if (clip.collageLayout && clip.collageLayout !== 'single' && clip.collageCells) {
    const count = getCollageCellCount(clip.collageLayout);
    for (let i = 0; i < count; i++) {
      const cell = clip.collageCells[i];
      if (cell?.assetId) ids.add(cell.assetId);
    }
  }
  return Array.from(ids);
}

export function normalizeCaptionPosition(pos: CaptionPosition): CaptionGridPosition {
  if (pos === 'top') return 'top-center';
  if (pos === 'center') return 'middle-center';
  if (pos === 'bottom') return 'bottom-center';
  return pos;
}

export interface BackgroundPresetMeta {
  id: BackgroundPreset;
  label: string;
  swatchCss: string;
  isDark: boolean;
}

export const BACKGROUND_PRESETS: BackgroundPresetMeta[] = [
  {
    id: 'warm-paper',
    label: '米白相紙',
    swatchCss: 'linear-gradient(135deg, #F9F6F0 0%, #EFE9DC 100%)',
    isDark: false,
  },
  {
    id: 'pure-white',
    label: '極簡純白',
    swatchCss: '#FFFFFF',
    isDark: false,
  },
  {
    id: 'soft-charcoal',
    label: '深邃炭黑',
    swatchCss: 'linear-gradient(135deg, #222630 0%, #0F1117 100%)',
    isDark: true,
  },
  {
    id: 'sunset-glow',
    label: '落日暖橘',
    swatchCss: 'linear-gradient(135deg, #FDE4CC 0%, #F7BFA9 55%, #ECA1A7 100%)',
    isDark: false,
  },
  {
    id: 'sky-breeze',
    label: '晴空微藍',
    swatchCss: 'linear-gradient(135deg, #E0F2FE 0%, #DBEAFE 55%, #E0E7FF 100%)',
    isDark: false,
  },
  {
    id: 'mint-sage',
    label: '森系薄荷',
    swatchCss: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 55%, #DDF4F7 100%)',
    isDark: false,
  },
  {
    id: 'lavender-mist',
    label: '柔霧薰衣草',
    swatchCss: 'linear-gradient(135deg, #F3E8FF 0%, #FCE7F3 55%, #FFF1F2 100%)',
    isDark: false,
  },
  {
    id: 'kraft-journal',
    label: '牛皮手帳',
    swatchCss: 'linear-gradient(135deg, #E3CFAF 0%, #CEB38B 100%)',
    isDark: false,
  },
  {
    id: 'film-strip',
    label: '復古菲林',
    swatchCss: 'repeating-linear-gradient(90deg, #17191E 0 12px, #2B2F3A 12px 16px)',
    isDark: true,
  },
  {
    id: 'linen-dots',
    label: '波點相簿',
    swatchCss: 'radial-gradient(#D4C8B8 1.4px, #FAF7F2 1.4px) 0 0 / 8px 8px',
    isDark: false,
  },
];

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
