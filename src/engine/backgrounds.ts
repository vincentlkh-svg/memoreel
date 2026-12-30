import type { BackgroundPreset } from '../types';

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

// Deterministic pseudo-random helper so exported video frames never flicker
function seeded(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function isDarkBackground(preset?: BackgroundPreset): boolean {
  return (
    preset === 'soft-charcoal' ||
    preset === 'film-strip' ||
    preset === 'snowfall' ||
    preset === 'starry-night'
  );
}

function drawMiniBirthdayCake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  t: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Plate
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.48, s * 0.68, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bottom sponge layer
  ctx.fillStyle = '#F9A8D4';
  drawRoundedRect(ctx, -s * 0.5, s * 0.04, s, s * 0.42, s * 0.08);
  ctx.fill();

  // Top sponge layer
  ctx.fillStyle = '#FDE68A';
  drawRoundedRect(ctx, -s * 0.36, -s * 0.28, s * 0.72, s * 0.34, s * 0.08);
  ctx.fill();

  // Cream icing drips
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, -s * 0.38, -s * 0.31, s * 0.76, s * 0.12, s * 0.06);
  ctx.fill();
  for (let d = -2; d <= 2; d++) {
    ctx.beginPath();
    ctx.arc(d * s * 0.14, -s * 0.18, s * 0.065, 0, Math.PI * 2);
    ctx.fill();
  }

  // Strawberries on lower ledge
  ctx.fillStyle = '#FB7185';
  for (const sx of [-0.36, 0.36]) {
    ctx.beginPath();
    ctx.arc(sx * s, s * 0.02, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }

  // Candles (3)
  const candleColors = ['#60A5FA', '#F472B6', '#34D399'];
  [-0.18, 0, 0.18].forEach((ox, idx) => {
    ctx.fillStyle = candleColors[idx];
    drawRoundedRect(ctx, ox * s - s * 0.032, -s * 0.56, s * 0.064, s * 0.26, s * 0.02);
    ctx.fill();

    // Gently flickering warm flame
    const flicker = Math.sin(t * 7 + idx * 2.1) * s * 0.014;
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(ox * s + flicker, -s * 0.64, s * 0.04, s * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(ox * s + flicker, -s * 0.63, s * 0.02, s * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  angle: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
  ctx.lineWidth = Math.max(1.2, r * 0.11);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    // Tiny crystal branches
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.22, -r * 0.76);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.22, -r * 0.76);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSakuraBlossom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  angle: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.fillStyle = i % 2 === 0 ? '#FDA4AF' : '#FBCFE8';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.45, -r * 0.35, -r * 0.38, -r * 0.95, 0, -r);
    ctx.bezierCurveTo(r * 0.38, -r * 0.95, r * 0.45, -r * 0.35, 0, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAutumnLeaf(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  angle: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.28, -r * 0.38);
  ctx.lineTo(r * 0.85, -r * 0.45);
  ctx.lineTo(r * 0.45, 0);
  ctx.lineTo(r * 0.65, r * 0.48);
  ctx.lineTo(0, r * 0.24);
  ctx.lineTo(-r * 0.65, r * 0.48);
  ctx.lineTo(-r * 0.45, 0);
  ctx.lineTo(-r * 0.85, -r * 0.45);
  ctx.lineTo(-r * 0.28, -r * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMiniCoffeeCup(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  angle: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = 'rgba(120, 82, 54, 0.28)';
  ctx.fillStyle = 'rgba(161, 114, 78, 0.14)';
  ctx.lineWidth = Math.max(1.5, s * 0.08);
  ctx.lineCap = 'round';

  // Cup body
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * 0.18);
  ctx.lineTo(s * 0.42, -s * 0.18);
  ctx.quadraticCurveTo(s * 0.38, s * 0.44, 0, s * 0.44);
  ctx.quadraticCurveTo(-s * 0.38, s * 0.44, -s * 0.42, -s * 0.18);
  ctx.fill();
  ctx.stroke();

  // Handle
  ctx.beginPath();
  ctx.arc(s * 0.45, s * 0.08, s * 0.17, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  // Saucer
  ctx.beginPath();
  ctx.moveTo(-s * 0.55, s * 0.52);
  ctx.lineTo(s * 0.55, s * 0.52);
  ctx.stroke();

  // Steam wisps
  for (const ox of [-0.14, 0.12]) {
    ctx.beginPath();
    ctx.moveTo(ox * s, -s * 0.3);
    ctx.quadraticCurveTo((ox - 0.08) * s, -s * 0.46, ox * s, -s * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = `rgba(254, 249, 195, ${alpha.toFixed(2)})`;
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

/**
 * Renders any of the 18 curated Canvas preset backgrounds (8 patterned scene themes + 10 minimal textures).
 * `localTime` gently animates snow, sakura petals, candle flames, ocean waves, and twinkling stars.
 */
export function drawPresetBackground(
  ctx: CanvasRenderingContext2D,
  preset: BackgroundPreset,
  width: number,
  height: number,
  localTime = 0
) {
  ctx.save();
  const refUnit = Math.min(width, height) / 1080;

  switch (preset) {
    case 'transparent': {
      // Leave alpha channel untouched (or clear when drawing root canvas)
      break;
    }
    /* ==================== 8 PATTERNED SCENE BACKGROUNDS ==================== */
    case 'birthday-cake': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#FFF5F7');
      g.addColorStop(0.55, '#FFE8D9');
      g.addColorStop(1, '#FFE0EC');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      // Festive top bunting flags
      const flagColors = ['#F472B6', '#FBBF24', '#60A5FA', '#34D399', '#A78BFA'];
      const flagCount = Math.max(8, Math.round(width / (115 * refUnit)));
      const flagW = width / flagCount;
      const flagH = Math.round(48 * refUnit);
      for (let i = 0; i < flagCount; i++) {
        ctx.fillStyle = flagColors[i % flagColors.length];
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(i * flagW, 0);
        ctx.lineTo((i + 1) * flagW, 0);
        ctx.lineTo((i + 0.5) * flagW, flagH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating pastel confetti dots & ribbons
      const confColors = ['#F472B6', '#F59E0B', '#60A5FA', '#34D399', '#C084FC'];
      for (let i = 0; i < 34; i++) {
        const x = seeded(i * 3 + 1) * width;
        const baseY = seeded(i * 3 + 2) * height;
        const y = (baseY + localTime * (14 + seeded(i) * 18) * refUnit) % (height + 40 * refUnit) - 20 * refUnit;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(seeded(i * 5) * Math.PI + localTime * 0.4);
        ctx.fillStyle = confColors[i % confColors.length];
        ctx.globalAlpha = 0.42;
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, (6 + seeded(i + 9) * 7) * refUnit, 0, Math.PI * 2);
          ctx.fill();
        } else {
          drawRoundedRect(ctx, -10 * refUnit, -4 * refUnit, 20 * refUnit, 8 * refUnit, 3 * refUnit);
          ctx.fill();
        }
        ctx.restore();
      }

      // Charming birthday cake motifs positioned cleanly near bottom corners & edges
      const cakeSize = Math.round(92 * refUnit);
      drawMiniBirthdayCake(ctx, width * 0.11, height * 0.88, cakeSize, localTime);
      drawMiniBirthdayCake(ctx, width * 0.89, height * 0.88, cakeSize, localTime + 1.4);
      drawMiniBirthdayCake(ctx, width * 0.89, height * 0.15, cakeSize * 0.72, localTime + 2.3);
      break;
    }

    case 'sunny-beach': {
      // Bright tropical sky -> sea -> golden beach sand
      const skyH = height * 0.56;
      const seaH = height * 0.24;

      const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
      skyGrad.addColorStop(0, '#7DD3FC');
      skyGrad.addColorStop(0.6, '#BAE6FD');
      skyGrad.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, skyH + 10);

      // Radiant sun + soft glow in top-right
      const sunX = width * 0.85;
      const sunY = height * 0.14;
      const sunR = Math.round(58 * refUnit);
      const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 2.8);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      glow.addColorStop(0.45, 'rgba(253, 224, 71, 0.35)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy clouds gently drifting
      const drawCloud = (cx: number, cy: number, s: number) => {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.5, 0, Math.PI * 2);
        ctx.arc(cx + s * 0.45, cy - s * 0.12, s * 0.58, 0, Math.PI * 2);
        ctx.arc(cx + s * 0.96, cy, s * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      const drift = (localTime * 12 * refUnit) % (width + 260 * refUnit);
      drawCloud(((width * 0.16 + drift) % (width + 200 * refUnit)) - 100 * refUnit, height * 0.15, 52 * refUnit);
      drawCloud(((width * 0.52 + drift * 0.6) % (width + 200 * refUnit)) - 100 * refUnit, height * 0.22, 40 * refUnit);

      // Turquoise ocean with animated gentle wave crests
      const seaGrad = ctx.createLinearGradient(0, skyH, 0, skyH + seaH);
      seaGrad.addColorStop(0, '#0EA5E9');
      seaGrad.addColorStop(0.65, '#38BDF8');
      seaGrad.addColorStop(1, '#67E8F9');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, skyH, width, seaH + 24 * refUnit);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = Math.max(2, 4 * refUnit);
      for (let w = 0; w < 3; w++) {
        ctx.beginPath();
        const wy = skyH + (w + 0.6) * (seaH / 3.2);
        for (let x = 0; x <= width; x += 24) {
          const y = wy + Math.sin(x * 0.014 + localTime * 2.1 + w * 2) * 7 * refUnit;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Warm golden sandy shore with wave curve
      const sandTop = skyH + seaH;
      const sandGrad = ctx.createLinearGradient(0, sandTop, 0, height);
      sandGrad.addColorStop(0, '#FEF3C7');
      sandGrad.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sandGrad;
      ctx.beginPath();
      ctx.moveTo(0, sandTop);
      for (let x = 0; x <= width; x += 30) {
        const y = sandTop + Math.sin(x * 0.008 + localTime * 1.4) * 12 * refUnit;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Subtle decorative palm frond silhouette in bottom-left corner
      ctx.save();
      ctx.translate(width * 0.04, height * 0.96);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
      for (let f = 0; f < 5; f++) {
        ctx.save();
        ctx.rotate(-1.25 + f * 0.34);
        ctx.beginPath();
        ctx.ellipse(90 * refUnit, 0, 95 * refUnit, 18 * refUnit, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 'snowfall': {
      const g = ctx.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, '#0D213D');
      g.addColorStop(0.55, '#1D3E68');
      g.addColorStop(1, '#3E6B9B');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      // Soft snowy hills at bottom
      ctx.fillStyle = 'rgba(241, 245, 249, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.88);
      ctx.quadraticCurveTo(width * 0.28, height * 0.78, width * 0.58, height * 0.87);
      ctx.quadraticCurveTo(width * 0.82, height * 0.93, width, height * 0.84);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Soft snow bokeh dots gently falling
      for (let i = 0; i < 42; i++) {
        const speed = (22 + seeded(i + 2) * 32) * refUnit;
        const sway = Math.sin(localTime * 1.1 + i) * 14 * refUnit;
        const x = (seeded(i * 4 + 1) * width + sway + width) % width;
        const y = (seeded(i * 4 + 2) * height + localTime * speed) % (height + 30 * refUnit) - 15 * refUnit;
        const r = (3 + seeded(i * 4 + 3) * 8) * refUnit;
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.22 + seeded(i) * 0.45).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp 6-pointed geometric snowflakes
      for (let i = 0; i < 16; i++) {
        const speed = (16 + seeded(i + 40) * 24) * refUnit;
        const sway = Math.sin(localTime * 0.9 + i * 1.7) * 18 * refUnit;
        const x = (seeded(i * 7 + 3) * width + sway + width) % width;
        const y = (seeded(i * 7 + 5) * height + localTime * speed) % (height + 80 * refUnit) - 40 * refUnit;
        const r = (16 + seeded(i + 15) * 22) * refUnit;
        drawSnowflake(ctx, x, y, r, localTime * 0.35 + i, 0.42 + seeded(i) * 0.32);
      }
      break;
    }

    case 'sakura-bloom': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#FFF5F7');
      g.addColorStop(0.55, '#FFE4EE');
      g.addColorStop(1, '#FCDCEB');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      // Soft blossoms anchored near corners
      drawSakuraBlossom(ctx, width * 0.08, height * 0.1, 44 * refUnit, 0.2, 0.65);
      drawSakuraBlossom(ctx, width * 0.16, height * 0.17, 28 * refUnit, 1.1, 0.55);
      drawSakuraBlossom(ctx, width * 0.92, height * 0.88, 48 * refUnit, 0.6, 0.65);
      drawSakuraBlossom(ctx, width * 0.84, height * 0.82, 30 * refUnit, 2.0, 0.5);

      // Drifting sakura petals
      for (let i = 0; i < 28; i++) {
        const speedX = (18 + seeded(i + 3) * 20) * refUnit;
        const speedY = (20 + seeded(i + 7) * 24) * refUnit;
        const x = (seeded(i * 5 + 1) * width + localTime * speedX) % (width + 60 * refUnit) - 30 * refUnit;
        const y = (seeded(i * 5 + 2) * height + localTime * speedY) % (height + 60 * refUnit) - 30 * refUnit;
        const r = (9 + seeded(i + 11) * 11) * refUnit;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(localTime * 0.7 + i);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 113, 133, 0.38)' : 'rgba(244, 114, 182, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'starry-night': {
      const g = ctx.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, '#091024');
      g.addColorStop(0.55, '#162242');
      g.addColorStop(1, '#2B3E66');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      // Soft aurora ribbon
      const aur = ctx.createLinearGradient(0, height * 0.15, width, height * 0.45);
      aur.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
      aur.addColorStop(0.5, 'rgba(129, 140, 248, 0.16)');
      aur.addColorStop(1, 'rgba(52, 211, 153, 0.08)');
      ctx.fillStyle = aur;
      ctx.beginPath();
      ctx.ellipse(width * 0.5, height * 0.3, width * 0.65, height * 0.18, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Crescent moon at top-right
      const mx = width * 0.86;
      const my = height * 0.14;
      const mr = 42 * refUnit;
      ctx.save();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111B36';
      ctx.beginPath();
      ctx.arc(mx + mr * 0.42, my - mr * 0.18, mr * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Twinkling tiny stars + 4-point stars
      for (let i = 0; i < 60; i++) {
        const x = seeded(i * 3 + 1) * width;
        const y = seeded(i * 3 + 2) * height * 0.86;
        const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(localTime * 2.5 + i * 1.9));
        if (i < 14) {
          drawFourPointStar(ctx, x, y, (8 + seeded(i + 8) * 10) * refUnit, twinkle);
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${(twinkle * 0.75).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(x, y, (1.5 + seeded(i + 20) * 2.5) * refUnit, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'autumn-leaves': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#FFF8E7');
      g.addColorStop(0.55, '#FDE8C8');
      g.addColorStop(1, '#F8D4B4');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const leafColors = ['#D97706', '#EA580C', '#DC2626', '#B45309', '#E07A5F'];
      for (let i = 0; i < 22; i++) {
        const speedY = (14 + seeded(i + 4) * 16) * refUnit;
        const sway = Math.sin(localTime * 1.1 + i * 2) * 16 * refUnit;
        const x = (seeded(i * 6 + 1) * width + sway + width) % width;
        const y = (seeded(i * 6 + 2) * height + localTime * speedY) % (height + 80 * refUnit) - 40 * refUnit;
        const r = (18 + seeded(i + 12) * 20) * refUnit;
        drawAutumnLeaf(
          ctx,
          x,
          y,
          r,
          seeded(i * 3) * Math.PI * 2 + localTime * 0.3,
          leafColors[i % leafColors.length],
          0.32 + seeded(i) * 0.25
        );
      }
      break;
    }

    case 'floral-wedding': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#FEFDFB');
      g.addColorStop(0.5, '#FBF1F4');
      g.addColorStop(1, '#F5ECE2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      // Subtle gold hairline border frame
      const m = Math.round(28 * refUnit);
      ctx.strokeStyle = 'rgba(202, 168, 120, 0.42)';
      ctx.lineWidth = Math.max(1.5, 2.5 * refUnit);
      drawRoundedRect(ctx, m, m, width - m * 2, height - m * 2, 16 * refUnit);
      ctx.stroke();

      // Delicate corner botanical leaves & pearl flowers
      const drawCornerSprig = (cx: number, cy: number, rot: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.strokeStyle = 'rgba(134, 166, 134, 0.55)';
        ctx.lineWidth = 3 * refUnit;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(60 * refUnit, 15 * refUnit, 125 * refUnit, 4 * refUnit);
        ctx.stroke();

        ctx.fillStyle = 'rgba(134, 166, 134, 0.42)';
        for (let l = 1; l <= 4; l++) {
          ctx.beginPath();
          ctx.ellipse(l * 26 * refUnit, -10 * refUnit, 16 * refUnit, 7 * refUnit, -0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(l * 26 * refUnit, 14 * refUnit, 16 * refUnit, 7 * refUnit, 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        drawSakuraBlossom(ctx, 22 * refUnit, 6 * refUnit, 22 * refUnit, 0.3, 0.72);
        drawSakuraBlossom(ctx, 56 * refUnit, -6 * refUnit, 16 * refUnit, 1.2, 0.65);
        ctx.restore();
      };

      drawCornerSprig(m + 8 * refUnit, m + 18 * refUnit, 0.35);
      drawCornerSprig(width - m - 8 * refUnit, height - m - 18 * refUnit, Math.PI + 0.35);
      break;
    }

    case 'coffee-cafe': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#F7EFE6');
      g.addColorStop(1, '#E8D5C1');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      // Tasteful tiled minimalist coffee cups & coffee beans
      const step = Math.round(170 * refUnit);
      let idx = 0;
      for (let y = step * 0.45; y < height + step * 0.3; y += step) {
        const rowShift = (Math.floor(y / step) % 2) * (step * 0.5);
        for (let x = rowShift + step * 0.4; x < width + step * 0.3; x += step) {
          if (idx % 2 === 0) {
            drawMiniCoffeeCup(ctx, x, y, 42 * refUnit, (seeded(idx) - 0.5) * 0.35);
          } else {
            // Minimalist coffee bean
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(seeded(idx) * Math.PI);
            ctx.fillStyle = 'rgba(133, 91, 60, 0.16)';
            ctx.beginPath();
            ctx.ellipse(0, 0, 16 * refUnit, 11 * refUnit, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(133, 91, 60, 0.32)';
            ctx.lineWidth = 2 * refUnit;
            ctx.beginPath();
            ctx.moveTo(-12 * refUnit, 0);
            ctx.quadraticCurveTo(0, -4 * refUnit, 12 * refUnit, 0);
            ctx.stroke();
            ctx.restore();
          }
          idx++;
        }
      }
      break;
    }

    /* ==================== 10 MINIMALIST & TEXTURE BACKGROUNDS ==================== */
    case 'pure-white': {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'soft-charcoal': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#232732');
      g.addColorStop(1, '#0F1117');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'sunset-glow': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#FDE7D0');
      g.addColorStop(0.55, '#F7BFA9');
      g.addColorStop(1, '#E89DA5');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'sky-breeze': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#E0F2FE');
      g.addColorStop(0.55, '#DBEAFE');
      g.addColorStop(1, '#E0E7FF');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'mint-sage': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#ECFDF5');
      g.addColorStop(0.55, '#D1FAE5');
      g.addColorStop(1, '#DDF4F7');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'lavender-mist': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#F3E8FF');
      g.addColorStop(0.55, '#FCE7F3');
      g.addColorStop(1, '#FFF1F2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'kraft-journal': {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#E5D1B2');
      g.addColorStop(1, '#CFAF84');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const rad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.25,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.78
      );
      rad.addColorStop(0, 'rgba(255,255,255,0.06)');
      rad.addColorStop(1, 'rgba(92,62,32,0.18)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'film-strip': {
      ctx.fillStyle = '#14161B';
      ctx.fillRect(0, 0, width, height);

      const isPortrait = height > width;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      if (isPortrait) {
        const holeW = Math.round(24 * refUnit);
        const holeH = Math.round(38 * refUnit);
        const step = Math.round(64 * refUnit);
        const margin = Math.round(16 * refUnit);
        const r = Math.round(5 * refUnit);
        for (let y = Math.round(20 * refUnit); y < height - holeH; y += step) {
          drawRoundedRect(ctx, margin, y, holeW, holeH, r);
          ctx.fill();
          drawRoundedRect(ctx, width - margin - holeW, y, holeW, holeH, r);
          ctx.fill();
        }
      } else {
        const holeW = Math.round(38 * refUnit);
        const holeH = Math.round(24 * refUnit);
        const step = Math.round(64 * refUnit);
        const margin = Math.round(16 * refUnit);
        const r = Math.round(5 * refUnit);
        for (let x = Math.round(20 * refUnit); x < width - holeW; x += step) {
          drawRoundedRect(ctx, x, margin, holeW, holeH, r);
          ctx.fill();
          drawRoundedRect(ctx, x, height - margin - holeH, holeW, holeH, r);
          ctx.fill();
        }
      }
      break;
    }
    case 'linen-dots': {
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, width, height);

      const spacing = Math.max(18, Math.round(44 * refUnit));
      const dotR = Math.max(1.4, 3.2 * refUnit);
      ctx.fillStyle = 'rgba(176, 158, 134, 0.34)';
      for (let y = spacing / 2; y < height; y += spacing) {
        for (let x = spacing / 2; x < width; x += spacing) {
          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'warm-paper':
    default: {
      const g = ctx.createLinearGradient(0, 0, width, height);
      g.addColorStop(0, '#FAF7F1');
      g.addColorStop(1, '#EFE9DC');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      break;
    }
  }

  ctx.restore();
}
