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

export type CollageLayout =
  | 'single'
  | 'split-v'
  | 'split-h'
  | 'split-3v'
  | 'split-3h'
  | 'grid-1-2'
  | 'grid-2x2'
  | 'grid-3x3';

export type CollageBgMode = 'preset' | 'blur';

export type CropAspectPreset = 'original' | '16:9' | '4:3' | '1:1' | '3:4' | '9:16';

export interface MediaCropConfig {
  aspect: CropAspectPreset; // Target proportion ('original' = full original aspect ratio)
  zoom: number; // 1.0 .. 2.5 (1 = largest crop of chosen ratio; >1 zooms into a smaller sub-region)
  x: number; // -100 .. +100 (horizontal focal/crop position)
  y: number; // -100 .. +100 (vertical focal/crop position)
}

export interface CollageCell {
  assetId: string;
  mediaType?: 'image' | 'video';
  name?: string;
  kenBurns: KenBurnsType;
  kenBurnsCustom?: KenBurnsCustomConfig;
  fitMode?: 'cover' | 'blur' | 'frame' | 'contain';
  backgroundPreset?: BackgroundPreset;
  crop?: MediaCropConfig;
  sourceDuration?: number;
  trimStart?: number;
  trimEnd?: number;
  muted?: boolean;
  volume?: number;
}

export type BackgroundPreset =
  // Transparent
  | 'transparent'
  // Themed patterned scene backgrounds (8)
  | 'birthday-cake'
  | 'sunny-beach'
  | 'snowfall'
  | 'sakura-bloom'
  | 'starry-night'
  | 'autumn-leaves'
  | 'floral-wedding'
  | 'coffee-cafe'
  // Minimalist & paper texture backgrounds (10)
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

export type CaptionPosition = CaptionGridPosition | 'top' | 'center' | 'bottom';

export type CaptionAnimation = 'none' | 'fade' | 'slide-up' | 'typewriter';
export type CaptionFont = 'sans' | 'serif' | 'rounded' | 'handwriting';
export type CaptionTextAlign = 'left' | 'center' | 'right';

export type CaptionBgStyle =
  | 'pill'
  | 'box'
  | 'shadow'
  | 'none'
  | 'polaroid-tape'
  | 'neon-glow'
  | 'gold-ribbon'
  | 'brush-stroke'
  | 'film-subtitle'
  | 'speech-bubble'
  | 'stamp-badge'
  | 'gradient-pill';

export type CaptionOrnament =
  | 'none'
  | 'sparkles'
  | 'hearts'
  | 'laurel'
  | 'quotes'
  | 'underline'
  | 'stars';

export type ColorFilter = 'none' | 'warm' | 'fresh' | 'vintage' | 'bw';

export type BuiltinTrackId =
  | 'happy-ukulele'
  | 'weekend-pop'
  | 'sunny-travel'
  | 'city-breeze'
  | 'morning-sparkle'
  | 'picnic-whistle'
  | 'tropical-beach'
  | 'birthday-party'
  | 'road-trip'
  | 'cafe-bossa'
  | 'spring-blossom'
  | 'neon-groove'
  | 'warm-piano'
  | 'acoustic-breeze'
  | 'nostalgic-lofi'
  | 'gentle-strings'
  | 'music-box'
  | 'rainy-window'
  | 'autumn-letter'
  | 'sunset-cinema';

export interface GpsCoords {
  lat: number;
  lng: number;
}

export interface CaptionConfig {
  text: string;
  font: CaptionFont;
  textAlign?: CaptionTextAlign;
  fontSize: number; // 16..120 on 1080 reference
  color: string;
  bgStyle: CaptionBgStyle;
  ornament?: CaptionOrnament;
  ornamentColor?: string;
  position: CaptionPosition;
  offsetX?: number; // -35 .. +35 (% of canvas width)
  offsetY?: number; // -35 .. +35 (% of canvas height)
  animation: CaptionAnimation;
  showDateBadge: boolean;
  showLocationBadge?: boolean;
}

export interface ExtraCaptionItem {
  id: string;
  text: string;
  font: CaptionFont;
  textAlign?: CaptionTextAlign;
  fontSize: number;
  color: string;
  bgStyle: CaptionBgStyle;
  ornament?: CaptionOrnament;
  ornamentColor?: string;
  position: CaptionPosition;
  offsetX?: number;
  offsetY?: number;
  animation: CaptionAnimation;
}

export interface ClipItem {
  id: string;
  assetId: string;
  type: 'image' | 'video';
  name: string;
  duration: number;
  sourceDuration?: number;
  trimStart: number;
  trimEnd: number;
  fitMode: FitMode;
  backgroundPreset?: BackgroundPreset;
  crop?: MediaCropConfig;
  // Multi-photo collage settings
  collageLayout?: CollageLayout;
  collageBgMode?: CollageBgMode;
  collageCells?: Array<CollageCell | null>;
  collagePadding?: number; // outer frame margin on all 4 sides (0..140 on 1080 ref, default 48)
  collageGap?: number;
  collageRadius?: number;
  collageAutoDuration?: boolean; // when true, auto-sync collage clip duration to longest video cell
  kenBurns: KenBurnsType;
  kenBurnsCustom?: KenBurnsCustomConfig;
  filter: ColorFilter;
  muted: boolean;
  volume: number;
  transitionOut: TransitionType;
  transitionDuration: number;
  caption: CaptionConfig;
  extraCaptions?: ExtraCaptionItem[];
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
  textAlign: 'center',
  fontSize: 42,
  color: '#FFFFFF',
  bgStyle: 'pill',
  ornament: 'none',
  ornamentColor: undefined,
  position: 'bottom-center',
  offsetX: 0,
  offsetY: 0,
  animation: 'fade',
  showDateBadge: false,
  showLocationBadge: false,
};

export function getClipCaptions(clip: ClipItem): Array<ExtraCaptionItem> {
  const list: ExtraCaptionItem[] = [
    {
      id: 'primary',
      text: clip.caption.text,
      font: clip.caption.font,
      textAlign: clip.caption.textAlign,
      fontSize: clip.caption.fontSize,
      color: clip.caption.color,
      bgStyle: clip.caption.bgStyle,
      ornament: clip.caption.ornament ?? 'none',
      ornamentColor: clip.caption.ornamentColor,
      position: clip.caption.position,
      offsetX: clip.caption.offsetX ?? 0,
      offsetY: clip.caption.offsetY ?? 0,
      animation: clip.caption.animation,
    },
  ];
  if (clip.extraCaptions && clip.extraCaptions.length > 0) {
    list.push(...clip.extraCaptions);
  }
  return list;
}

export function getActiveCaptionCount(clip: ClipItem): number {
  return getClipCaptions(clip).filter((c) => c.text.trim().length > 0).length;
}

export function getCollageCellCount(layout?: CollageLayout): number {
  switch (layout) {
    case 'split-v':
    case 'split-h':
      return 2;
    case 'split-3v':
    case 'split-3h':
    case 'grid-1-2':
      return 3;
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

export type ClipDisplayKind = 'collage' | 'video' | 'image';

/**
 * Any clip with an active split/collage layout is consistently classified as a
 * collage clip ('collage'), regardless of whether it originated from a photo or
 * a video. Removing the split ('single') reverts it to 'video' or 'image'.
 */
export function getClipDisplayKind(clip: ClipItem): ClipDisplayKind {
  if (clip.collageLayout && clip.collageLayout !== 'single') return 'collage';
  return clip.type === 'video' ? 'video' : 'image';
}

export function getClipDisplayLabel(clip: ClipItem): string {
  const kind = getClipDisplayKind(clip);
  if (kind === 'collage') return '拼貼片段';
  if (kind === 'video') return '影片片段';
  return '相片片段';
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
  category: 'scene' | 'minimal';
  icon?: string;
  swatchCss: string;
  isDark: boolean;
}

export const BACKGROUND_PRESETS: BackgroundPresetMeta[] = [
  // Transparent background first in minimal (and clearly visible in all)
  {
    id: 'transparent',
    label: '全透明',
    category: 'minimal',
    swatchCss:
      'conic-gradient(#cbd5e1 90deg, #ffffff 90deg 180deg, #cbd5e1 180deg 270deg, #ffffff 270deg) 0 0 / 10px 10px',
    isDark: false,
  },
  // Themed patterned scenes (8)
  {
    id: 'birthday-cake',
    label: '生日蛋糕',
    category: 'scene',
    icon: '🎂',
    swatchCss: 'linear-gradient(135deg, #FFF0F3 0%, #FFE0CC 60%, #FFD1DC 100%)',
    isDark: false,
  },
  {
    id: 'sunny-beach',
    label: '陽光海灘',
    category: 'scene',
    icon: '🏖️',
    swatchCss: 'linear-gradient(180deg, #BAE6FD 0%, #38BDF8 55%, #FDE68A 100%)',
    isDark: false,
  },
  {
    id: 'snowfall',
    label: '冬日飄雪',
    category: 'scene',
    icon: '❄️',
    swatchCss: 'linear-gradient(180deg, #0F2544 0%, #1E4068 65%, #60A5FA 100%)',
    isDark: true,
  },
  {
    id: 'sakura-bloom',
    label: '春日櫻花',
    category: 'scene',
    icon: '🌸',
    swatchCss: 'linear-gradient(135deg, #FFF1F5 0%, #FFD6E7 55%, #FBCFE8 100%)',
    isDark: false,
  },
  {
    id: 'starry-night',
    label: '星空夜語',
    category: 'scene',
    icon: '✨',
    swatchCss: 'linear-gradient(180deg, #0B132B 0%, #1C2541 60%, #3A506B 100%)',
    isDark: true,
  },
  {
    id: 'autumn-leaves',
    label: '秋日楓葉',
    category: 'scene',
    icon: '🍁',
    swatchCss: 'linear-gradient(135deg, #FEF3C7 0%, #FCD39D 55%, #F5A97F 100%)',
    isDark: false,
  },
  {
    id: 'floral-wedding',
    label: '浪漫花語',
    category: 'scene',
    icon: '💐',
    swatchCss: 'linear-gradient(135deg, #FDFBF7 0%, #F8E8EE 55%, #EFE6DC 100%)',
    isDark: false,
  },
  {
    id: 'coffee-cafe',
    label: '咖啡慢時光',
    category: 'scene',
    icon: '☕',
    swatchCss: 'linear-gradient(135deg, #F6EDE4 0%, #E7D4C0 100%)',
    isDark: false,
  },

  // Minimalist & classic textures (10)
  {
    id: 'warm-paper',
    label: '米白相紙',
    category: 'minimal',
    swatchCss: 'linear-gradient(135deg, #F9F6F0 0%, #EFE9DC 100%)',
    isDark: false,
  },
  {
    id: 'pure-white',
    label: '極簡純白',
    category: 'minimal',
    swatchCss: '#FFFFFF',
    isDark: false,
  },
  {
    id: 'soft-charcoal',
    label: '深邃炭黑',
    category: 'minimal',
    swatchCss: 'linear-gradient(135deg, #222630 0%, #0F1117 100%)',
    isDark: true,
  },
  {
    id: 'sunset-glow',
    label: '落日暖橘',
    category: 'minimal',
    swatchCss: 'linear-gradient(135deg, #FDE4CC 0%, #F7BFA9 55%, #ECA1A7 100%)',
    isDark: false,
  },
  {
    id: 'sky-breeze',
    label: '晴空微藍',
    category: 'minimal',
    swatchCss: 'linear-gradient(135deg, #E0F2FE 0%, #DBEAFE 55%, #E0E7FF 100%)',
    isDark: false,
  },
  {
    id: 'mint-sage',
    label: '森系薄荷',
    category: 'minimal',
    swatchCss: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 55%, #DDF4F7 100%)',
    isDark: false,
  },
  {
    id: 'lavender-mist',
    label: '柔霧薰衣草',
    category: 'minimal',
    swatchCss: 'linear-gradient(135deg, #F3E8FF 0%, #FCE7F3 55%, #FFF1F2 100%)',
    isDark: false,
  },
  {
    id: 'kraft-journal',
    label: '牛皮手帳',
    category: 'minimal',
    swatchCss: 'linear-gradient(135deg, #E3CFAF 0%, #CEB38B 100%)',
    isDark: false,
  },
  {
    id: 'film-strip',
    label: '復古菲林',
    category: 'minimal',
    swatchCss: 'repeating-linear-gradient(90deg, #17191E 0 12px, #2B2F3A 12px 16px)',
    isDark: true,
  },
  {
    id: 'linen-dots',
    label: '波點相簿',
    category: 'minimal',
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

export const DEFAULT_MEDIA_CROP: MediaCropConfig = {
  aspect: 'original',
  zoom: 1,
  x: 0,
  y: 0,
};

export const CROP_ASPECT_OPTIONS: Array<{ value: CropAspectPreset; label: string }> = [
  { value: 'original', label: '全張原比例' },
  { value: '16:9', label: '16:9 橫度' },
  { value: '4:3', label: '4:3 經典' },
  { value: '1:1', label: '1:1 正方' },
  { value: '3:4', label: '3:4 人像' },
  { value: '9:16', label: '9:16 直度' },
];

export function getCropAspectRatio(preset: CropAspectPreset, sw: number, sh: number): number {
  switch (preset) {
    case '16:9':
      return 16 / 9;
    case '4:3':
      return 4 / 3;
    case '1:1':
      return 1;
    case '3:4':
      return 3 / 4;
    case '9:16':
      return 9 / 16;
    case 'original':
    default:
      return sw / Math.max(1, sh);
  }
}

export function isCustomCropActive(crop?: MediaCropConfig): boolean {
  if (!crop) return false;
  return (
    crop.aspect !== 'original' ||
    Math.abs((crop.zoom ?? 1) - 1) > 0.01 ||
    Math.abs(crop.x ?? 0) > 0.5 ||
    Math.abs(crop.y ?? 0) > 0.5
  );
}

export function computeSourceCropRect(
  rawW: number,
  rawH: number,
  crop?: MediaCropConfig
): { sx: number; sy: number; sw: number; sh: number } {
  const safeW = Math.max(1, rawW);
  const safeH = Math.max(1, rawH);
  if (!crop) {
    return { sx: 0, sy: 0, sw: safeW, sh: safeH };
  }
  const targetRatio = getCropAspectRatio(crop.aspect, safeW, safeH);
  const srcRatio = safeW / safeH;

  let baseW = safeW;
  let baseH = safeH;
  if (srcRatio > targetRatio) {
    baseW = safeH * targetRatio;
    baseH = safeH;
  } else {
    baseW = safeW;
    baseH = safeW / targetRatio;
  }

  const zoom = Math.max(1, Math.min(2.5, crop.zoom || 1));
  const sw = Math.max(1, Math.min(safeW, baseW / zoom));
  const sh = Math.max(1, Math.min(safeH, baseH / zoom));

  const maxOffsetX = Math.max(0, safeW - sw);
  const maxOffsetY = Math.max(0, safeH - sh);
  const normX = (Math.max(-100, Math.min(100, crop.x ?? 0)) + 100) / 200;
  const normY = (Math.max(-100, Math.min(100, crop.y ?? 0)) + 100) / 200;

  return {
    sx: normX * maxOffsetX,
    sy: normY * maxOffsetY,
    sw,
    sh,
  };
}

export const DEFAULT_COLLAGE_PADDING = 48;

/**
 * Computes the longest trimmed duration (in seconds) among all active video
 * sub-cells inside a collage clip. Returns null if the collage contains no videos.
 */
export function computeLongestCollageVideoDuration(
  clip: ClipItem,
  fallbackDurations?: Record<string, number>
): number | null {
  if (!clip.collageLayout || clip.collageLayout === 'single') return null;
  const count = getCollageCellCount(clip.collageLayout);
  const cells = clip.collageCells;
  if (!cells) {
    if (clip.type === 'video') {
      const srcDur = clip.sourceDuration ?? clip.duration;
      const start = Math.max(0, Math.min(clip.trimStart, Math.max(0, srcDur - 0.5)));
      const end = Math.min(srcDur, Math.max(start + 0.5, clip.trimEnd));
      return Math.max(0.5, Number((end - start).toFixed(2)));
    }
    return null;
  }

  let longest: number | null = null;
  for (let i = 0; i < Math.min(count, cells.length); i++) {
    const cell = cells[i];
    if (!cell?.assetId) continue;
    const isPrimary = i === 0 && cell.assetId === clip.assetId && clip.type === 'video';
    const isVid = cell.mediaType === 'video' || isPrimary;
    if (!isVid) continue;

    const srcDur =
      cell.sourceDuration ??
      (isPrimary ? clip.sourceDuration ?? clip.duration : undefined) ??
      fallbackDurations?.[cell.assetId];
    if (!srcDur || srcDur <= 0) continue;

    const rawStart = cell.trimStart ?? (isPrimary ? clip.trimStart : 0);
    const effStart = Math.max(0, Math.min(rawStart, Math.max(0, srcDur - 0.5)));
    const rawEnd = cell.trimEnd ?? (isPrimary ? clip.trimEnd : srcDur);
    const effEnd = Math.min(srcDur, Math.max(effStart + 0.5, rawEnd));
    const trimmedLen = Math.max(0.5, Number((effEnd - effStart).toFixed(2)));
    if (longest === null || trimmedLen > longest) {
      longest = trimmedLen;
    }
  }
  return longest;
}


