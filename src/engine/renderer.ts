import type {
  ClipItem,
  ColorFilter,
  KenBurnsType,
} from '../types';
import {
  DEFAULT_KEN_BURNS_CUSTOM,
  FILTER_CSS_MAP,
  FONT_FAMILY_MAP,
  normalizeCaptionPosition,
} from '../types';
import type { ActiveFrameState } from '../utils/timeline';
import { clamp, formatDateShort } from '../utils/format';

export type DrawableMedia = HTMLImageElement | HTMLVideoElement | ImageBitmap | HTMLCanvasElement;

function getDrawableSize(src: DrawableMedia): { sw: number; sh: number } {
  if (src instanceof HTMLVideoElement) {
    return { sw: src.videoWidth || 1280, sh: src.videoHeight || 720 };
  }
  if (src instanceof HTMLImageElement) {
    return { sw: src.naturalWidth || src.width || 1280, sh: src.naturalHeight || src.height || 720 };
  }
  return { sw: src.width || 1280, sh: src.height || 720 };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function resolveKenBurns(kb: KenBurnsType, clipIndex: number): Exclude<KenBurnsType, 'auto'> {
  if (kb !== 'auto') return kb;
  const cycle: Array<Exclude<KenBurnsType, 'auto' | 'custom' | 'none'>> = [
    'zoom-in',
    'pan-right',
    'zoom-out',
    'pan-left',
  ];
  return cycle[clipIndex % cycle.length];
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const ch of Array.from(para)) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws a crisp vector map-pin icon so location badges render cleanly across all OSes and MP4 export.
 */
function drawMapPinIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  const r = size * 0.36;
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.12, r, Math.PI * 0.85, Math.PI * 2.15, false);
  ctx.lineTo(cx, cy + size * 0.48);
  ctx.closePath();
  ctx.fill();

  // Inner cutout dot
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.12, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

interface KenBurnsTransform {
  scale: number;
  // Normalized focus coordinates (-1..+1): -1 focuses far left/top of image, +1 focuses far right/bottom
  focusX: number;
  focusY: number;
  isCustom: boolean;
}

function computeKenBurnsTransform(
  clip: ClipItem,
  clipIndex: number,
  progress: number
): KenBurnsTransform {
  const kbType =
    clip.type === 'video' && clip.kenBurns === 'auto'
      ? 'none'
      : resolveKenBurns(clip.kenBurns, clipIndex);

  if (kbType === 'custom') {
    const cfg = clip.kenBurnsCustom ?? DEFAULT_KEN_BURNS_CUSTOM;
    const ep = easeInOutSine(clamp(progress, 0, 1));
    const scale = cfg.startScale + (cfg.endScale - cfg.startScale) * ep;
    const focusX = (cfg.startX + (cfg.endX - cfg.startX) * ep) / 100;
    const focusY = (cfg.startY + (cfg.endY - cfg.startY) * ep) / 100;
    return {
      scale: clamp(scale, 1, 2.0),
      focusX: clamp(focusX, -1, 1),
      focusY: clamp(focusY, -1, 1),
      isCustom: true,
    };
  }

  if (kbType === 'zoom-in') {
    return { scale: 1.0 + 0.11 * progress, focusX: 0, focusY: 0, isCustom: false };
  }
  if (kbType === 'zoom-out') {
    return { scale: 1.11 - 0.11 * progress, focusX: 0, focusY: 0, isCustom: false };
  }
  if (kbType === 'pan-left') {
    return { scale: 1.12, focusX: 0.7 - 1.4 * progress, focusY: 0, isCustom: false };
  }
  if (kbType === 'pan-right') {
    return { scale: 1.12, focusX: -0.7 + 1.4 * progress, focusY: 0, isCustom: false };
  }
  return { scale: 1, focusX: 0, focusY: 0, isCustom: false };
}

/**
 * Computes image draw rect inside a target box (boxX, boxY, boxW, boxH) with Ken Burns scale & focus
 * safely clamped so no unintended black gaps appear at image edges.
 */
function computeDrawRect(
  sw: number,
  sh: number,
  baseScale: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  kb: KenBurnsTransform
) {
  const drawW = sw * baseScale * kb.scale;
  const drawH = sh * baseScale * kb.scale;
  const maxShiftX = Math.max(0, (drawW - boxW) / 2);
  const maxShiftY = Math.max(0, (drawH - boxH) / 2);
  // Negative focusX means user wants to look toward the LEFT side of photo -> shift image RIGHT (+maxShiftX)
  const dx = boxX + (boxW - drawW) / 2 - kb.focusX * maxShiftX;
  const dy = boxY + (boxH - drawH) / 2 - kb.focusY * maxShiftY;
  return { dx, dy, drawW, drawH };
}

export function drawSingleClipToCanvas(
  ctx: CanvasRenderingContext2D,
  media: DrawableMedia | null,
  clip: ClipItem,
  clipIndex: number,
  globalFilter: ColorFilter,
  localTime: number,
  progress: number,
  width: number,
  height: number,
  captionAlphaMul = 1
) {
  ctx.save();
  ctx.fillStyle = clip.fitMode === 'frame' ? '#F6F4EF' : '#0F1115';
  ctx.fillRect(0, 0, width, height);

  if (media) {
    const { sw, sh } = getDrawableSize(media);
    const activeFilter = clip.filter !== 'none' ? clip.filter : globalFilter;
    const filterCss = FILTER_CSS_MAP[activeFilter] ?? 'none';

    const kb = computeKenBurnsTransform(clip, clipIndex, progress);
    const coverScale = Math.max(width / sw, height / sh);
    const containScale = Math.min(width / sw, height / sh);

    if (clip.fitMode === 'cover') {
      ctx.save();
      ctx.filter = filterCss;
      const { dx, dy, drawW, drawH } = computeDrawRect(sw, sh, coverScale, 0, 0, width, height, kb);
      ctx.drawImage(media, dx, dy, drawW, drawH);
      ctx.restore();
    } else if (clip.fitMode === 'blur') {
      ctx.save();
      const blurPx = Math.max(14, Math.round(Math.min(width, height) * 0.032));
      ctx.filter = `${filterCss === 'none' ? '' : filterCss + ' '}blur(${blurPx}px) brightness(0.72) saturate(1.1)`.trim();
      const bgW = sw * coverScale * 1.12;
      const bgH = sh * coverScale * 1.12;
      ctx.drawImage(media, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH);
      ctx.restore();

      const fgW = sw * containScale;
      const fgH = sh * containScale;
      const fgX = (width - fgW) / 2;
      const fgY = (height - fgH) / 2;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = Math.round(Math.min(width, height) * 0.03);
      ctx.shadowOffsetY = Math.round(Math.min(width, height) * 0.01);
      ctx.fillStyle = '#000000';
      ctx.fillRect(fgX, fgY, fgW, fgH);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(fgX, fgY, fgW, fgH);
      ctx.clip();
      ctx.filter = filterCss;
      const { dx, dy, drawW, drawH } = computeDrawRect(sw, sh, containScale, fgX, fgY, fgW, fgH, kb);
      ctx.drawImage(media, dx, dy, drawW, drawH);
      ctx.restore();
    } else {
      const pad = Math.round(Math.min(width, height) * 0.065);
      const availW = width - pad * 2;
      const availH = height - pad * 2;
      const frameScale = Math.min(availW / sw, availH / sh);
      const fgW = sw * frameScale;
      const fgH = sh * frameScale;
      const fgX = (width - fgW) / 2;
      const fgY = (height - fgH) / 2;
      const radius = Math.round(Math.min(width, height) * 0.014);

      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = Math.round(Math.min(width, height) * 0.035);
      ctx.shadowOffsetY = Math.round(Math.min(width, height) * 0.012);
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, fgX - 6, fgY - 6, fgW + 12, fgH + 12, radius + 3);
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, fgX, fgY, fgW, fgH, radius);
      ctx.clip();
      ctx.filter = filterCss;
      const { dx, dy, drawW, drawH } = computeDrawRect(sw, sh, frameScale, fgX, fgY, fgW, fgH, kb);
      ctx.drawImage(media, dx, dy, drawW, drawH);
      ctx.restore();
    }
  }

  // Draw optional EXIF Date & Location Badges at top-left
  const refUnit = Math.min(width, height) / 1080;
  const dateLabel =
    clip.caption.showDateBadge && clip.takenAt ? formatDateShort(clip.takenAt) : '';
  const locLabel =
    clip.caption.showLocationBadge && clip.locationName?.trim()
      ? clip.locationName.trim()
      : '';

  if (dateLabel || locLabel) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, captionAlphaMul));
    const badgeFontSize = Math.max(13, Math.round(27 * refUnit));
    ctx.font = `600 ${badgeFontSize}px "Inter", "Noto Sans TC", sans-serif`;
    const padX = Math.round(18 * refUnit);
    const padY = Math.round(10 * refUnit);
    const gap = Math.round(12 * refUnit);
    const startX = Math.round(40 * refUnit);
    let cursorX = startX;
    let cursorY = Math.round(40 * refUnit);
    const bh = badgeFontSize + padY * 2;

    if (dateLabel) {
      const tw = ctx.measureText(dateLabel).width;
      const bw = tw + padX * 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.54)';
      drawRoundedRect(ctx, cursorX, cursorY, bw, bh, bh / 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(dateLabel, cursorX + padX, cursorY + bh / 2 + 1);
      cursorX += bw + gap;
    }

    if (locLabel) {
      const iconSize = Math.round(badgeFontSize * 0.88);
      const iconGap = Math.round(8 * refUnit);
      const tw = ctx.measureText(locLabel).width;
      const bw = tw + padX * 2 + iconSize + iconGap;

      // Wrap to second row cleanly on narrow portrait screens if needed
      if (cursorX + bw > width - startX && cursorX > startX) {
        cursorX = startX;
        cursorY += bh + Math.round(10 * refUnit);
      }

      ctx.fillStyle = 'rgba(15, 23, 42, 0.54)';
      drawRoundedRect(ctx, cursorX, cursorY, bw, bh, bh / 2);
      ctx.fill();

      drawMapPinIcon(
        ctx,
        cursorX + padX + iconSize * 0.45,
        cursorY + bh / 2,
        iconSize,
        '#93C5FD'
      );

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(locLabel, cursorX + padX + iconSize + iconGap, cursorY + bh / 2 + 1);
    }

    ctx.restore();
  }

  // Draw Caption text with 9-grid layout, fine-tune X/Y offsets, and animation
  const rawText = clip.caption.text.trim();
  if (rawText) {
    ctx.save();
    const anim = clip.caption.animation;
    const enterDur = Math.min(0.55, clip.duration * 0.25);
    const exitDur = Math.min(0.4, clip.duration * 0.2);

    let alpha = 1;
    let animOffsetY = 0;
    let displayText = rawText;

    if (anim === 'fade') {
      if (localTime < enterDur) alpha = easeOutCubic(localTime / enterDur);
      else if (localTime > clip.duration - exitDur) {
        alpha = easeOutCubic(Math.max(0, (clip.duration - localTime) / exitDur));
      }
    } else if (anim === 'slide-up') {
      if (localTime < enterDur) {
        const p = easeOutCubic(localTime / enterDur);
        alpha = p;
        animOffsetY = (1 - p) * 32 * refUnit;
      } else if (localTime > clip.duration - exitDur) {
        const p = easeOutCubic(Math.max(0, (clip.duration - localTime) / exitDur));
        alpha = p;
        animOffsetY = -(1 - p) * 14 * refUnit;
      }
    } else if (anim === 'typewriter') {
      const typeDur = Math.min(2.2, Math.max(0.6, clip.duration * 0.55));
      const chars = Array.from(rawText);
      const count = Math.max(
        1,
        Math.min(chars.length, Math.ceil((localTime / typeDur) * chars.length))
      );
      displayText = chars.slice(0, count).join('');
      if (localTime > clip.duration - exitDur) {
        alpha = easeOutCubic(Math.max(0, (clip.duration - localTime) / exitDur));
      }
    }

    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * captionAlphaMul));
    const fontSize = Math.max(16, Math.round(clip.caption.fontSize * refUnit));
    const fontFamily = FONT_FAMILY_MAP[clip.caption.font] ?? FONT_FAMILY_MAP.sans;
    ctx.font = `600 ${fontSize}px ${fontFamily}`;
    ctx.textBaseline = 'middle';

    const gridPos = normalizeCaptionPosition(clip.caption.position);
    const [row, col] = gridPos.split('-') as ['top' | 'middle' | 'bottom', 'left' | 'center' | 'right'];

    const marginX = Math.round(width * 0.065);
    const maxTextWidth = col === 'center' ? width * 0.74 : width * 0.72;
    const lines = wrapTextLines(ctx, displayText, maxTextWidth);
    const lineHeight = fontSize * 1.4;
    const blockHeight = lines.length * lineHeight;

    let maxLineWidth = 0;
    for (const line of lines) {
      maxLineWidth = Math.max(maxLineWidth, ctx.measureText(line).width);
    }

    const padX = Math.round(28 * refUnit);
    const padY = Math.round(16 * refUnit);
    const bgW = Math.min(width * 0.9, maxLineWidth + padX * 2);
    const bgH = blockHeight + padY * 2;

    // 9-grid base anchor
    let baseCenterY = height * 0.84;
    if (row === 'top') baseCenterY = height * 0.16;
    else if (row === 'middle') baseCenterY = height * 0.5;

    let baseBgX = (width - bgW) / 2;
    if (col === 'left') baseBgX = marginX;
    else if (col === 'right') baseBgX = width - marginX - bgW;

    // Apply user fine-tune offsets (% of canvas width / height)
    const userDx = ((clip.caption.offsetX ?? 0) / 100) * width;
    const userDy = ((clip.caption.offsetY ?? 0) / 100) * height;

    const bgX = clamp(baseBgX + userDx, Math.round(12 * refUnit), Math.max(12, width - bgW - 12 * refUnit));
    const centerY = clamp(
      baseCenterY + userDy + animOffsetY,
      bgH / 2 + 12 * refUnit,
      height - bgH / 2 - 12 * refUnit
    );
    const bgY = centerY - bgH / 2;

    if (clip.caption.bgStyle === 'pill') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, Math.round(22 * refUnit));
      ctx.fill();
    } else if (clip.caption.bgStyle === 'box') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, Math.round(14 * refUnit));
      ctx.fill();
    }

    if (clip.caption.bgStyle === 'shadow') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = Math.round(14 * refUnit);
      ctx.shadowOffsetY = Math.round(3 * refUnit);
    }

    ctx.fillStyle =
      clip.caption.bgStyle === 'box' && clip.caption.color.toUpperCase() === '#FFFFFF'
        ? '#111827'
        : clip.caption.color;

    let textAnchorX = bgX + bgW / 2;
    if (col === 'left') {
      ctx.textAlign = 'left';
      textAnchorX = bgX + padX;
    } else if (col === 'right') {
      ctx.textAlign = 'right';
      textAnchorX = bgX + bgW - padX;
    } else {
      ctx.textAlign = 'center';
      textAnchorX = bgX + bgW / 2;
    }

    const startY = centerY - blockHeight / 2 + lineHeight / 2;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], textAnchorX, startY + i * lineHeight);
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Reusable scratch canvas holder so transitions allocate zero canvases per frame.
 */
export class FrameCompositor {
  private bufA: HTMLCanvasElement;
  private ctxA: CanvasRenderingContext2D;
  private bufB: HTMLCanvasElement;
  private ctxB: CanvasRenderingContext2D;

  constructor() {
    this.bufA = document.createElement('canvas');
    this.ctxA = this.bufA.getContext('2d')!;
    this.bufB = document.createElement('canvas');
    this.ctxB = this.bufB.getContext('2d')!;
  }

  private ensureSize(width: number, height: number) {
    if (this.bufA.width !== width || this.bufA.height !== height) {
      this.bufA.width = width;
      this.bufA.height = height;
    }
    if (this.bufB.width !== width || this.bufB.height !== height) {
      this.bufB.width = width;
      this.bufB.height = height;
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    frameState: ActiveFrameState,
    resolveDrawable: (assetId: string) => DrawableMedia | null,
    globalFilter: ColorFilter,
    width: number,
    height: number
  ) {
    if (!frameState.primary) {
      ctx.fillStyle = '#F3F4F6';
      ctx.fillRect(0, 0, width, height);
      return;
    }

    const { primary, incoming, transition } = frameState;

    if (!incoming || !transition || transition.type === 'none') {
      drawSingleClipToCanvas(
        ctx,
        resolveDrawable(primary.slot.clip.assetId),
        primary.slot.clip,
        primary.slot.index,
        globalFilter,
        primary.localTime,
        primary.progress,
        width,
        height,
        1
      );
      return;
    }

    const p = transition.progress;
    const outCaptionMul = Math.max(0, 1 - p * 2.4);
    const inCaptionMul = Math.max(0, Math.min(1, (p - 0.55) / 0.45));

    this.ensureSize(width, height);
    drawSingleClipToCanvas(
      this.ctxA,
      resolveDrawable(primary.slot.clip.assetId),
      primary.slot.clip,
      primary.slot.index,
      globalFilter,
      primary.localTime,
      primary.progress,
      width,
      height,
      outCaptionMul
    );
    drawSingleClipToCanvas(
      this.ctxB,
      resolveDrawable(incoming.slot.clip.assetId),
      incoming.slot.clip,
      incoming.slot.index,
      globalFilter,
      incoming.localTime,
      incoming.progress,
      width,
      height,
      inCaptionMul
    );

    const ep = easeInOutQuad(p);

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    switch (transition.type) {
      case 'fade': {
        ctx.drawImage(this.bufA, 0, 0);
        ctx.globalAlpha = ep;
        ctx.drawImage(this.bufB, 0, 0);
        break;
      }
      case 'black': {
        ctx.fillStyle = '#0A0B0D';
        ctx.fillRect(0, 0, width, height);
        if (p < 0.5) {
          ctx.globalAlpha = 1 - p * 2;
          ctx.drawImage(this.bufA, 0, 0);
        } else {
          ctx.globalAlpha = (p - 0.5) * 2;
          ctx.drawImage(this.bufB, 0, 0);
        }
        break;
      }
      case 'slide-left': {
        const shift = Math.round(ep * width);
        ctx.drawImage(this.bufA, -shift, 0);
        ctx.drawImage(this.bufB, width - shift, 0);
        break;
      }
      case 'zoom': {
        const scaleA = 1 + ep * 0.16;
        ctx.save();
        ctx.globalAlpha = 1 - ep;
        ctx.translate(width / 2, height / 2);
        ctx.scale(scaleA, scaleA);
        ctx.drawImage(this.bufA, -width / 2, -height / 2);
        ctx.restore();

        const scaleB = 0.92 + ep * 0.08;
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.translate(width / 2, height / 2);
        ctx.scale(scaleB, scaleB);
        ctx.drawImage(this.bufB, -width / 2, -height / 2);
        ctx.restore();
        break;
      }
      case 'blur': {
        const blurMax = Math.max(10, Math.round(Math.min(width, height) * 0.025));
        const blurAmt = Math.sin(p * Math.PI) * blurMax;
        ctx.save();
        ctx.filter = `blur(${blurAmt.toFixed(1)}px)`;
        ctx.drawImage(this.bufA, 0, 0);
        ctx.globalAlpha = ep;
        ctx.drawImage(this.bufB, 0, 0);
        ctx.restore();
        break;
      }
      default: {
        ctx.drawImage(this.bufB, 0, 0);
      }
    }

    ctx.restore();
  }
}
