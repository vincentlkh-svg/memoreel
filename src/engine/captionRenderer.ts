import type { CaptionOrnament, ExtraCaptionItem } from '../types';
import { FONT_FAMILY_MAP, normalizeCaptionPosition } from '../types';
import { clamp } from '../utils/format';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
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

function drawSparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    const b = a + Math.PI / 4;
    ctx.lineTo(Math.cos(b) * r * 0.28, Math.sin(b) * r * 0.28);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s * 0.65, -s * 0.15, -s * 0.55, -s * 0.72, 0, -s * 0.32);
  ctx.bezierCurveTo(s * 0.55, -s * 0.72, s * 0.65, -s * 0.15, 0, s * 0.35);
  ctx.fill();
  ctx.restore();
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
    else ctx.lineTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLaurelSprig(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  flipX: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flipX, 1);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.2, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.6);
  ctx.quadraticCurveTo(-s * 0.42, 0, 0, -s * 0.62);
  ctx.stroke();

  const pts = [
    [-0.22, 0.32, -0.7],
    [-0.28, 0.02, -0.35],
    [-0.2, -0.28, 0.15],
  ];
  for (const [px, py, rot] of pts) {
    ctx.save();
    ctx.translate(px * s, py * s);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.16, s * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawCaptionOrnament(
  ctx: CanvasRenderingContext2D,
  ornament: CaptionOrnament,
  bgX: number,
  bgY: number,
  bgW: number,
  bgH: number,
  refUnit: number,
  accentColor: string,
  customColor?: string
) {
  if (ornament === 'none') return;
  const cy = bgY + bgH / 2;
  const override = customColor?.trim() || undefined;

  switch (ornament) {
    case 'sparkles': {
      const col = override ?? (accentColor === '#111827' ? '#D97706' : '#FDE047');
      drawSparkle(ctx, bgX - 18 * refUnit, cy - 10 * refUnit, 14 * refUnit, col);
      drawSparkle(ctx, bgX - 6 * refUnit, cy + 12 * refUnit, 8 * refUnit, col);
      drawSparkle(ctx, bgX + bgW + 18 * refUnit, cy + 6 * refUnit, 14 * refUnit, col);
      drawSparkle(ctx, bgX + bgW + 8 * refUnit, cy - 14 * refUnit, 8 * refUnit, col);
      break;
    }
    case 'hearts': {
      const col = override ?? '#FB7185';
      drawHeart(ctx, bgX - 18 * refUnit, cy - 2 * refUnit, 18 * refUnit, col);
      drawHeart(ctx, bgX + bgW + 18 * refUnit, cy - 2 * refUnit, 18 * refUnit, col);
      ctx.save();
      if (override) ctx.globalAlpha *= 0.72;
      drawHeart(ctx, bgX + bgW + 2 * refUnit, bgY - 6 * refUnit, 11 * refUnit, override ?? '#FDA4AF');
      ctx.restore();
      break;
    }
    case 'laurel': {
      const col = override ?? (accentColor === '#111827' ? '#059669' : '#A7F3D0');
      const s = Math.min(46 * refUnit, bgH * 0.72);
      drawLaurelSprig(ctx, bgX - 10 * refUnit, cy, s, 1, col);
      drawLaurelSprig(ctx, bgX + bgW + 10 * refUnit, cy, s, -1, col);
      break;
    }
    case 'quotes': {
      ctx.save();
      const qSize = Math.max(24, Math.round(54 * refUnit));
      ctx.font = `700 ${qSize}px Georgia, "Noto Serif TC", serif`;
      ctx.fillStyle =
        override ?? (accentColor === '#111827' ? 'rgba(17,24,39,0.5)' : 'rgba(255,255,255,0.78)');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('❝', bgX - 12 * refUnit, bgY + 12 * refUnit);
      ctx.fillText('❞', bgX + bgW + 12 * refUnit, bgY + bgH - 6 * refUnit);
      ctx.restore();
      break;
    }
    case 'underline': {
      ctx.save();
      ctx.strokeStyle = override ?? (accentColor === '#111827' ? '#E06B4F' : '#FDE047');
      ctx.lineWidth = Math.max(2, 4 * refUnit);
      ctx.lineCap = 'round';
      const y = bgY + bgH + 8 * refUnit;
      const startX = bgX + bgW * 0.12;
      const endX = bgX + bgW * 0.88;
      const step = Math.max(12, 22 * refUnit);
      ctx.beginPath();
      let up = true;
      ctx.moveTo(startX, y);
      for (let x = startX; x < endX; x += step) {
        const nx = Math.min(endX, x + step);
        const midX = (x + nx) / 2;
        ctx.quadraticCurveTo(midX, y + (up ? -6 : 6) * refUnit, nx, y);
        up = !up;
      }
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'stars': {
      const col = override ?? (accentColor === '#111827' ? '#F59E0B' : '#FDE047');
      drawFivePointStar(ctx, bgX - 18 * refUnit, cy, 12 * refUnit, col);
      drawFivePointStar(ctx, bgX + bgW + 18 * refUnit, cy, 12 * refUnit, col);
      drawFivePointStar(ctx, bgX + bgW * 0.5, bgY - 12 * refUnit, 9 * refUnit, col);
      break;
    }
  }
}

/**
 * Draws a single caption item (supporting all 12 artistic background styles, 6 vector ornaments,
 * 9-grid layout, X/Y fine-tune offsets, and fade/slide-up/typewriter animations).
 */
export function drawCaptionItem(
  ctx: CanvasRenderingContext2D,
  caption: ExtraCaptionItem,
  clipDuration: number,
  localTime: number,
  width: number,
  height: number,
  captionAlphaMul = 1
) {
  const rawText = caption.text.trim();
  if (!rawText) return;

  const refUnit = Math.min(width, height) / 1080;
  ctx.save();

  const anim = caption.animation;
  const enterDur = Math.min(0.55, clipDuration * 0.25);
  const exitDur = Math.min(0.4, clipDuration * 0.2);

  let alpha = 1;
  let animOffsetY = 0;
  let displayText = rawText;

  if (anim === 'fade') {
    if (localTime < enterDur) alpha = easeOutCubic(localTime / enterDur);
    else if (localTime > clipDuration - exitDur) {
      alpha = easeOutCubic(Math.max(0, (clipDuration - localTime) / exitDur));
    }
  } else if (anim === 'slide-up') {
    if (localTime < enterDur) {
      const p = easeOutCubic(localTime / enterDur);
      alpha = p;
      animOffsetY = (1 - p) * 32 * refUnit;
    } else if (localTime > clipDuration - exitDur) {
      const p = easeOutCubic(Math.max(0, (clipDuration - localTime) / exitDur));
      alpha = p;
      animOffsetY = -(1 - p) * 14 * refUnit;
    }
  } else if (anim === 'typewriter') {
    const typeDur = Math.min(2.2, Math.max(0.6, clipDuration * 0.55));
    const chars = Array.from(rawText);
    const count = Math.max(
      1,
      Math.min(chars.length, Math.ceil((localTime / typeDur) * chars.length))
    );
    displayText = chars.slice(0, count).join('');
    if (localTime > clipDuration - exitDur) {
      alpha = easeOutCubic(Math.max(0, (clipDuration - localTime) / exitDur));
    }
  }

  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * captionAlphaMul));
  const clampedFontSize = clamp(caption.fontSize || 42, 16, 120);
  const fontSize = Math.max(8, Math.round(clampedFontSize * refUnit));
  const fontFamily = FONT_FAMILY_MAP[caption.font] ?? FONT_FAMILY_MAP.sans;
  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  const gridPos = normalizeCaptionPosition(caption.position);
  const [row, col] = gridPos.split('-') as [
    'top' | 'middle' | 'bottom',
    'left' | 'center' | 'right',
  ];

  const marginX = Math.round(width * 0.06);
  const maxTextWidth = col === 'center' ? width * 0.82 : width * 0.76;
  const lines = wrapTextLines(ctx, displayText, maxTextWidth);
  const lineHeight = fontSize * 1.4;
  const blockHeight = lines.length * lineHeight;

  let maxLineWidth = 0;
  for (const line of lines) {
    maxLineWidth = Math.max(maxLineWidth, ctx.measureText(line).width);
  }

  const isWideArt =
    caption.bgStyle === 'polaroid-tape' ||
    caption.bgStyle === 'stamp-badge' ||
    caption.bgStyle === 'gold-ribbon' ||
    caption.bgStyle === 'speech-bubble';
  const padScale = Math.sqrt(clamp(clampedFontSize / 42, 0.55, 2.4));
  const padX = Math.round((isWideArt ? 36 : 28) * refUnit * padScale);
  const padY = Math.round((isWideArt ? 22 : 16) * refUnit * padScale);
  const bgW = Math.min(width * 0.9, maxLineWidth + padX * 2);
  const bgH = blockHeight + padY * 2;

  let baseCenterY = height * 0.84;
  if (row === 'top') baseCenterY = height * 0.16;
  else if (row === 'middle') baseCenterY = height * 0.5;

  let baseBgX = (width - bgW) / 2;
  if (col === 'left') baseBgX = marginX;
  else if (col === 'right') baseBgX = width - marginX - bgW;

  const userDx = ((caption.offsetX ?? 0) / 100) * width;
  const userDy = ((caption.offsetY ?? 0) / 100) * height;

  const bgX = clamp(
    baseBgX + userDx,
    Math.round(16 * refUnit),
    Math.max(16, width - bgW - 16 * refUnit)
  );
  const centerY = clamp(
    baseCenterY + userDy + animOffsetY,
    bgH / 2 + 16 * refUnit,
    height - bgH / 2 - 16 * refUnit
  );
  const bgY = centerY - bgH / 2;

  // Light-backed artistic styles automatically swap pure white text to deep ink for crisp legibility
  const isLightBacked =
    caption.bgStyle === 'box' ||
    caption.bgStyle === 'polaroid-tape' ||
    caption.bgStyle === 'speech-bubble' ||
    caption.bgStyle === 'stamp-badge';

  const resolvedTextColor =
    isLightBacked && caption.color.toUpperCase() === '#FFFFFF' ? '#1E293B' : caption.color;

  // Slight playful rotation for polaroid-tape note
  if (caption.bgStyle === 'polaroid-tape') {
    ctx.translate(bgX + bgW / 2, bgY + bgH / 2);
    ctx.rotate(-0.022);
    ctx.translate(-(bgX + bgW / 2), -(bgY + bgH / 2));
  }

  // Draw Artistic Background Container
  switch (caption.bgStyle) {
    case 'pill': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, Math.round(22 * refUnit));
      ctx.fill();
      break;
    }
    case 'box': {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, Math.round(14 * refUnit));
      ctx.fill();
      break;
    }
    case 'polaroid-tape': {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
      ctx.shadowBlur = 18 * refUnit;
      ctx.shadowOffsetY = 6 * refUnit;
      ctx.fillStyle = '#FFFDF7';
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, 6 * refUnit);
      ctx.fill();
      ctx.restore();

      // Translucent pastel washi-tape strips at top corners
      ctx.save();
      const tapeW = Math.min(72 * refUnit, bgW * 0.26);
      const tapeH = 18 * refUnit;
      ctx.fillStyle = 'rgba(251, 191, 36, 0.58)';
      ctx.save();
      ctx.translate(bgX + 18 * refUnit, bgY + 2 * refUnit);
      ctx.rotate(-0.32);
      ctx.fillRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
      ctx.restore();

      ctx.fillStyle = 'rgba(244, 114, 182, 0.48)';
      ctx.save();
      ctx.translate(bgX + bgW - 18 * refUnit, bgY + 2 * refUnit);
      ctx.rotate(0.28);
      ctx.fillRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
      ctx.restore();
      ctx.restore();
      break;
    }
    case 'neon-glow': {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 28, 0.55)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = Math.max(2, 3 * refUnit);
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 20 * refUnit;
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, Math.round(24 * refUnit));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'gold-ribbon': {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 20, 30, 0.68)';
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, 8 * refUnit);
      ctx.fill();

      // Double champagne-gold hairline frame
      ctx.strokeStyle = '#E5C17B';
      ctx.lineWidth = Math.max(1.5, 2.5 * refUnit);
      drawRoundedRect(ctx, bgX + 4 * refUnit, bgY + 4 * refUnit, bgW - 8 * refUnit, bgH - 8 * refUnit, 5 * refUnit);
      ctx.stroke();

      // Corner diamond accents
      const d = 5 * refUnit;
      ctx.fillStyle = '#F3D89B';
      for (const [dx, dy] of [
        [bgX + 4 * refUnit, bgY + 4 * refUnit],
        [bgX + bgW - 4 * refUnit, bgY + 4 * refUnit],
        [bgX + 4 * refUnit, bgY + bgH - 4 * refUnit],
        [bgX + bgW - 4 * refUnit, bgY + bgH - 4 * refUnit],
      ]) {
        ctx.beginPath();
        ctx.moveTo(dx, dy - d);
        ctx.lineTo(dx + d, dy);
        ctx.lineTo(dx, dy + d);
        ctx.lineTo(dx - d, dy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'brush-stroke': {
      ctx.save();
      const grad = ctx.createLinearGradient(bgX, bgY, bgX + bgW, bgY + bgH);
      grad.addColorStop(0, 'rgba(224, 107, 79, 0.84)');
      grad.addColorStop(0.55, 'rgba(244, 132, 114, 0.82)');
      grad.addColorStop(1, 'rgba(245, 158, 11, 0.78)');
      ctx.fillStyle = grad;

      // Organic tapered brush sweep
      ctx.beginPath();
      ctx.moveTo(bgX - 8 * refUnit, bgY + bgH * 0.22);
      ctx.quadraticCurveTo(bgX + bgW * 0.5, bgY - 8 * refUnit, bgX + bgW + 10 * refUnit, bgY + bgH * 0.14);
      ctx.lineTo(bgX + bgW + 4 * refUnit, bgY + bgH * 0.84);
      ctx.quadraticCurveTo(bgX + bgW * 0.48, bgY + bgH + 8 * refUnit, bgX - 12 * refUnit, bgY + bgH * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'film-subtitle': {
      ctx.save();
      const ruleW = Math.min(bgW * 0.7, width * 0.5);
      const ruleX = bgX + (bgW - ruleW) / 2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = Math.max(1.2, 2 * refUnit);
      ctx.beginPath();
      ctx.moveTo(ruleX, bgY + 4 * refUnit);
      ctx.lineTo(ruleX + ruleW, bgY + 4 * refUnit);
      ctx.moveTo(ruleX, bgY + bgH - 4 * refUnit);
      ctx.lineTo(ruleX + ruleW, bgY + bgH - 4 * refUnit);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'speech-bubble': {
      ctx.save();
      const r = Math.round(24 * refUnit);
      const tailX = bgX + bgW * 0.24;
      const tailH = 16 * refUnit;
      ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
      ctx.shadowBlur = 12 * refUnit;
      ctx.shadowOffsetY = 4 * refUnit;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = Math.max(2, 3.2 * refUnit);

      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, r);
      ctx.fill();
      ctx.stroke();

      // Clean comic tail
      ctx.shadowColor = 'transparent';
      ctx.beginPath();
      ctx.moveTo(tailX, bgY + bgH - 2 * refUnit);
      ctx.lineTo(tailX - 10 * refUnit, bgY + bgH + tailH);
      ctx.lineTo(tailX + 14 * refUnit, bgY + bgH - 2 * refUnit);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tailX, bgY + bgH);
      ctx.lineTo(tailX - 10 * refUnit, bgY + bgH + tailH);
      ctx.lineTo(tailX + 14 * refUnit, bgY + bgH);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'stamp-badge': {
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
      ctx.shadowBlur = 14 * refUnit;
      ctx.shadowOffsetY = 4 * refUnit;
      ctx.fillStyle = '#FDFBF5';
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, 6 * refUnit);
      ctx.fill();
      ctx.restore();

      // Inner vintage travel stamp dashed border
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.55)';
      ctx.lineWidth = Math.max(1.5, 2.4 * refUnit);
      ctx.setLineDash([7 * refUnit, 5 * refUnit]);
      drawRoundedRect(
        ctx,
        bgX + 7 * refUnit,
        bgY + 7 * refUnit,
        bgW - 14 * refUnit,
        bgH - 14 * refUnit,
        4 * refUnit
      );
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'gradient-pill': {
      ctx.save();
      const grad = ctx.createLinearGradient(bgX, bgY, bgX + bgW, bgY + bgH);
      grad.addColorStop(0, 'rgba(37, 99, 235, 0.88)');
      grad.addColorStop(0.55, 'rgba(99, 102, 241, 0.86)');
      grad.addColorStop(1, 'rgba(236, 72, 153, 0.84)');
      ctx.shadowColor = 'rgba(37, 99, 235, 0.28)';
      ctx.shadowBlur = 16 * refUnit;
      ctx.shadowOffsetY = 4 * refUnit;
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, bgX, bgY, bgW, bgH, bgH / 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    default:
      break;
  }

  // Draw optional vector ornament around caption
  if (caption.ornament && caption.ornament !== 'none') {
    drawCaptionOrnament(
      ctx,
      caption.ornament,
      bgX,
      bgY,
      bgW,
      bgH,
      refUnit,
      resolvedTextColor,
      caption.ornamentColor
    );
  }

  // Text shadow for cinema/neon styles
  if (caption.bgStyle === 'shadow' || caption.bgStyle === 'film-subtitle') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = Math.round(14 * refUnit);
    ctx.shadowOffsetY = Math.round(3 * refUnit);
  } else if (caption.bgStyle === 'neon-glow') {
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = Math.round(14 * refUnit);
  }

  ctx.fillStyle = resolvedTextColor;

  const resolvedAlign = caption.textAlign ?? col;
  let textAnchorX = bgX + bgW / 2;
  if (resolvedAlign === 'left') {
    ctx.textAlign = 'left';
    textAnchorX = bgX + padX;
  } else if (resolvedAlign === 'right') {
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
