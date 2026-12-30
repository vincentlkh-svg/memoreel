import type {
  ClipItem,
  CollageLayout,
  ColorFilter,
  KenBurnsCustomConfig,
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
import { drawPresetBackground, isDarkBackground } from './backgrounds';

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

function resolveKenBurns(kb: KenBurnsType, seedIndex: number): Exclude<KenBurnsType, 'auto'> {
  if (kb !== 'auto') return kb;
  const cycle: Array<Exclude<KenBurnsType, 'auto' | 'custom' | 'none'>> = [
    'zoom-in',
    'pan-right',
    'zoom-out',
    'pan-left',
  ];
  return cycle[seedIndex % cycle.length];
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
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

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

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.12, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

interface KenBurnsTransform {
  scale: number;
  focusX: number;
  focusY: number;
}

function computeKenBurnsFromSpec(
  kb: KenBurnsType,
  customCfg: KenBurnsCustomConfig | undefined,
  seedIndex: number,
  progress: number,
  isVideo = false
): KenBurnsTransform {
  const kbType = isVideo && kb === 'auto' ? 'none' : resolveKenBurns(kb, seedIndex);

  if (kbType === 'custom') {
    const cfg = customCfg ?? DEFAULT_KEN_BURNS_CUSTOM;
    const ep = easeInOutSine(clamp(progress, 0, 1));
    const scale = cfg.startScale + (cfg.endScale - cfg.startScale) * ep;
    const focusX = (cfg.startX + (cfg.endX - cfg.startX) * ep) / 100;
    const focusY = (cfg.startY + (cfg.endY - cfg.startY) * ep) / 100;
    return {
      scale: clamp(scale, 1, 2.0),
      focusX: clamp(focusX, -1, 1),
      focusY: clamp(focusY, -1, 1),
    };
  }

  if (kbType === 'zoom-in') {
    return { scale: 1.0 + 0.12 * progress, focusX: 0, focusY: 0 };
  }
  if (kbType === 'zoom-out') {
    return { scale: 1.12 - 0.12 * progress, focusX: 0, focusY: 0 };
  }
  if (kbType === 'pan-left') {
    return { scale: 1.14, focusX: 0.72 - 1.44 * progress, focusY: 0 };
  }
  if (kbType === 'pan-right') {
    return { scale: 1.14, focusX: -0.72 + 1.44 * progress, focusY: 0 };
  }
  return { scale: 1, focusX: 0, focusY: 0 };
}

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
  const dx = boxX + (boxW - drawW) / 2 - kb.focusX * maxShiftX;
  const dy = boxY + (boxH - drawH) / 2 - kb.focusY * maxShiftY;
  return { dx, dy, drawW, drawH };
}

function drawBlurredBackdrop(
  ctx: CanvasRenderingContext2D,
  media: DrawableMedia | null,
  filterCss: string,
  width: number,
  height: number
) {
  ctx.fillStyle = '#0F1115';
  ctx.fillRect(0, 0, width, height);
  if (!media) return;
  const { sw, sh } = getDrawableSize(media);
  const coverScale = Math.max(width / sw, height / sh);
  ctx.save();
  const blurPx = Math.max(16, Math.round(Math.min(width, height) * 0.032));
  ctx.filter = `${filterCss === 'none' ? '' : filterCss + ' '}blur(${blurPx}px) brightness(0.72) saturate(1.12)`.trim();
  const bgW = sw * coverScale * 1.14;
  const bgH = sh * coverScale * 1.14;
  ctx.drawImage(media, (width - bgW) / 2, (height - bgH) / 2, bgW, bgH);
  ctx.restore();
}

interface CellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function computeCollageRects(
  layout: CollageLayout,
  x: number,
  y: number,
  gridW: number,
  gridH: number,
  gap: number,
  isPortrait: boolean
): CellRect[] {
  if (layout === 'grid-1-2') {
    if (isPortrait) {
      // Portrait 9:16: 1 big photo on top, 2 side-by-side below
      const topH = (gridH - gap) * 0.54;
      const botH = gridH - gap - topH;
      const halfW = (gridW - gap) / 2;
      return [
        { x, y, w: gridW, h: topH },
        { x, y: y + topH + gap, w: halfW, h: botH },
        { x: x + halfW + gap, y: y + topH + gap, w: halfW, h: botH },
      ];
    } else {
      // Landscape / Square: 1 big photo on left, 2 stacked on right
      const leftW = (gridW - gap) * 0.56;
      const rightW = gridW - gap - leftW;
      const halfH = (gridH - gap) / 2;
      return [
        { x, y, w: leftW, h: gridH },
        { x: x + leftW + gap, y, w: rightW, h: halfH },
        { x: x + leftW + gap, y: y + halfH + gap, w: rightW, h: halfH },
      ];
    }
  }

  let cols = 2;
  let rows = 1;
  if (layout === 'split-h') {
    cols = 1;
    rows = 2;
  } else if (layout === 'split-3v') {
    cols = 3;
    rows = 1;
  } else if (layout === 'split-3h') {
    cols = 1;
    rows = 3;
  } else if (layout === 'grid-2x2') {
    cols = 2;
    rows = 2;
  } else if (layout === 'grid-3x3') {
    cols = 3;
    rows = 3;
  }

  const cellW = (gridW - gap * (cols - 1)) / cols;
  const cellH = (gridH - gap * (rows - 1)) / rows;
  const rects: CellRect[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rects.push({
        x: x + c * (cellW + gap),
        y: y + r * (cellH + gap),
        w: cellW,
        h: cellH,
      });
    }
  }
  return rects;
}

function drawCollageClip(
  ctx: CanvasRenderingContext2D,
  resolveDrawable: (assetId: string) => DrawableMedia | null,
  clip: ClipItem,
  clipIndex: number,
  filterCss: string,
  localTime: number,
  progress: number,
  width: number,
  height: number
) {
  const useBlurBg = clip.collageBgMode === 'blur';
  const preset = clip.backgroundPreset ?? 'warm-paper';

  if (useBlurBg) {
    const primaryAssetId = clip.collageCells?.[0]?.assetId || clip.assetId;
    drawBlurredBackdrop(ctx, resolveDrawable(primaryAssetId), filterCss, width, height);
  } else {
    drawPresetBackground(ctx, preset, width, height, localTime);
  }

  const refUnit = Math.min(width, height) / 1080;
  const layout = clip.collageLayout ?? 'split-v';
  const gap = Math.round((clip.collageGap ?? 14) * refUnit);
  const radius = Math.round((clip.collageRadius ?? 14) * refUnit);
  const isFilm = !useBlurBg && preset === 'film-strip';
  const isPortrait = height > width;

  const outerPadX =
    isFilm && isPortrait
      ? Math.max(gap, Math.round(56 * refUnit))
      : Math.max(gap, Math.round(22 * refUnit));
  const outerPadY =
    isFilm && !isPortrait
      ? Math.max(gap, Math.round(56 * refUnit))
      : Math.max(gap, Math.round(22 * refUnit));

  const gridW = width - outerPadX * 2;
  const gridH = height - outerPadY * 2;
  const rects = computeCollageRects(layout, outerPadX, outerPadY, gridW, gridH, gap, isPortrait);

  const darkBg = useBlurBg || isDarkBackground(preset);

  for (let i = 0; i < rects.length; i++) {
    const { x: cx, y: cy, w: cellW, h: cellH } = rects[i];

    const cellSpec =
      clip.collageCells?.[i] ??
      (i === 0
        ? {
            assetId: clip.assetId,
            kenBurns: clip.kenBurns,
            kenBurnsCustom: clip.kenBurnsCustom,
            fitMode: 'cover' as const,
          }
        : null);

    const media = cellSpec?.assetId ? resolveDrawable(cellSpec.assetId) : null;

    if (media && cellSpec) {
      ctx.save();
      ctx.shadowColor = darkBg ? 'rgba(0, 0, 0, 0.42)' : 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = Math.round(20 * refUnit);
      ctx.shadowOffsetY = Math.round(5 * refUnit);
      ctx.fillStyle = darkBg ? '#1F242D' : '#FFFFFF';
      drawRoundedRect(ctx, cx, cy, cellW, cellH, radius);
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, cx, cy, cellW, cellH, radius);
      ctx.clip();

      const { sw, sh } = getDrawableSize(media);
      const kb = computeKenBurnsFromSpec(
        cellSpec.kenBurns ?? 'auto',
        cellSpec.kenBurnsCustom,
        clipIndex * 9 + i,
        progress,
        false
      );

      const cellFit = cellSpec.fitMode ?? 'cover';

      if (cellFit === 'blur') {
        // Draw cell's own photo as soft blurred backdrop inside this sub-cell
        ctx.save();
        const cellCoverScale = Math.max(cellW / sw, cellH / sh);
        const cellBlurPx = Math.max(10, Math.round(Math.min(cellW, cellH) * 0.04));
        ctx.filter = `${filterCss === 'none' ? '' : filterCss + ' '}blur(${cellBlurPx}px) brightness(0.74) saturate(1.12)`.trim();
        const bgW = sw * cellCoverScale * 1.15;
        const bgH = sh * cellCoverScale * 1.15;
        ctx.drawImage(media, cx + (cellW - bgW) / 2, cy + (cellH - bgH) / 2, bgW, bgH);
        ctx.restore();

        // Crisp complete foreground photo inside sub-cell
        const containScale = Math.min(cellW / sw, cellH / sh);
        const fgW = sw * containScale;
        const fgH = sh * containScale;
        const fgX = cx + (cellW - fgW) / 2;
        const fgY = cy + (cellH - fgH) / 2;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
        ctx.shadowBlur = Math.round(Math.min(cellW, cellH) * 0.04);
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
      } else if (cellFit === 'frame' || cellFit === 'contain') {
        // Draw per-cell chosen preset background (any of the 18 scenes/textures!) inside this sub-cell
        const cellPreset = cellSpec.backgroundPreset ?? clip.backgroundPreset ?? 'warm-paper';
        ctx.save();
        ctx.translate(cx, cy);
        drawPresetBackground(ctx, cellPreset, cellW, cellH, localTime);
        ctx.restore();

        const cellDark = isDarkBackground(cellPreset);
        const innerPad = Math.round(Math.min(cellW, cellH) * 0.075);
        const availW = Math.max(10, cellW - innerPad * 2);
        const availH = Math.max(10, cellH - innerPad * 2);
        const frameScale = Math.min(availW / sw, availH / sh);
        const fgW = sw * frameScale;
        const fgH = sh * frameScale;
        const fgX = cx + (cellW - fgW) / 2;
        const fgY = cy + (cellH - fgH) / 2;
        const innerR = Math.round(Math.min(cellW, cellH) * 0.025);
        const mat = Math.max(2, Math.round(Math.min(cellW, cellH) * 0.014));

        ctx.save();
        ctx.shadowColor = cellDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(15, 23, 42, 0.14)';
        ctx.shadowBlur = Math.round(Math.min(cellW, cellH) * 0.05);
        ctx.fillStyle = cellDark ? 'rgba(255, 255, 255, 0.92)' : '#FFFFFF';
        drawRoundedRect(ctx, fgX - mat, fgY - mat, fgW + mat * 2, fgH + mat * 2, innerR + 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        drawRoundedRect(ctx, fgX, fgY, fgW, fgH, innerR);
        ctx.clip();
        ctx.filter = filterCss;
        const { dx, dy, drawW, drawH } = computeDrawRect(sw, sh, frameScale, fgX, fgY, fgW, fgH, kb);
        ctx.drawImage(media, dx, dy, drawW, drawH);
        ctx.restore();
      } else {
        ctx.filter = filterCss;
        const coverScale = Math.max(cellW / sw, cellH / sh);
        const { dx, dy, drawW, drawH } = computeDrawRect(sw, sh, coverScale, cx, cy, cellW, cellH, kb);
        ctx.drawImage(media, dx, dy, drawW, drawH);
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = darkBg ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.05)';
      ctx.strokeStyle = darkBg ? 'rgba(255, 255, 255, 0.24)' : 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = Math.max(1.5, 2.5 * refUnit);
      ctx.setLineDash([Math.round(10 * refUnit), Math.round(8 * refUnit)]);
      drawRoundedRect(ctx, cx, cy, cellW, cellH, radius);
      ctx.fill();
      ctx.stroke();

      ctx.setLineDash([]);
      const fontSize = Math.max(14, Math.round(30 * refUnit));
      ctx.font = `600 ${fontSize}px "Inter", "Noto Sans TC", sans-serif`;
      ctx.fillStyle = darkBg ? 'rgba(255, 255, 255, 0.55)' : 'rgba(15, 23, 42, 0.38)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+ 格 ${i + 1}`, cx + cellW / 2, cy + cellH / 2);
      ctx.restore();
    }
  }
}

export function drawSingleClipToCanvas(
  ctx: CanvasRenderingContext2D,
  resolveDrawable: (assetId: string) => DrawableMedia | null,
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
  const activeFilter = clip.filter !== 'none' ? clip.filter : globalFilter;
  const filterCss = FILTER_CSS_MAP[activeFilter] ?? 'none';

  if (clip.collageLayout && clip.collageLayout !== 'single') {
    drawCollageClip(
      ctx,
      resolveDrawable,
      clip,
      clipIndex,
      filterCss,
      localTime,
      progress,
      width,
      height
    );
  } else {
    const media = resolveDrawable(clip.assetId);
    const preset = clip.backgroundPreset ?? 'warm-paper';

    if (clip.fitMode === 'frame') {
      drawPresetBackground(ctx, preset, width, height, localTime);
    } else {
      ctx.fillStyle = '#0F1115';
      ctx.fillRect(0, 0, width, height);
    }

    if (media) {
      const { sw, sh } = getDrawableSize(media);
      const kb = computeKenBurnsFromSpec(
        clip.kenBurns,
        clip.kenBurnsCustom,
        clipIndex,
        progress,
        clip.type === 'video'
      );
      const coverScale = Math.max(width / sw, height / sh);
      const containScale = Math.min(width / sw, height / sh);

      if (clip.fitMode === 'cover') {
        ctx.save();
        ctx.filter = filterCss;
        const { dx, dy, drawW, drawH } = computeDrawRect(sw, sh, coverScale, 0, 0, width, height, kb);
        ctx.drawImage(media, dx, dy, drawW, drawH);
        ctx.restore();
      } else if (clip.fitMode === 'blur') {
        drawBlurredBackdrop(ctx, media, filterCss, width, height);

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
        // Preset background + gallery mat frame (extra margin so themed artwork shines around photo)
        const refUnit = Math.min(width, height) / 1080;
        const isFilm = preset === 'film-strip';
        const isPortrait = height > width;
        const padX =
          isFilm && isPortrait
            ? Math.round(74 * refUnit)
            : Math.round(Math.min(width, height) * 0.085);
        const padY =
          isFilm && !isPortrait
            ? Math.round(74 * refUnit)
            : Math.round(Math.min(width, height) * 0.085);
        const availW = width - padX * 2;
        const availH = height - padY * 2;
        const frameScale = Math.min(availW / sw, availH / sh);
        const fgW = sw * frameScale;
        const fgH = sh * frameScale;
        const fgX = (width - fgW) / 2;
        const fgY = (height - fgH) / 2;
        const radius = Math.round(Math.min(width, height) * 0.016);
        const darkBg = isDarkBackground(preset);
        const matBorder = Math.max(4, Math.round(8 * refUnit));

        ctx.save();
        ctx.shadowColor = darkBg ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.14)';
        ctx.shadowBlur = Math.round(Math.min(width, height) * 0.036);
        ctx.shadowOffsetY = Math.round(Math.min(width, height) * 0.012);
        ctx.fillStyle = darkBg ? 'rgba(255, 255, 255, 0.92)' : '#FFFFFF';
        drawRoundedRect(
          ctx,
          fgX - matBorder,
          fgY - matBorder,
          fgW + matBorder * 2,
          fgH + matBorder * 2,
          radius + 3
        );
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

    let baseCenterY = height * 0.84;
    if (row === 'top') baseCenterY = height * 0.16;
    else if (row === 'middle') baseCenterY = height * 0.5;

    let baseBgX = (width - bgW) / 2;
    if (col === 'left') baseBgX = marginX;
    else if (col === 'right') baseBgX = width - marginX - bgW;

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
        resolveDrawable,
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
      resolveDrawable,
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
      resolveDrawable,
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
