(() => {
  'use strict';

  /**
   * Accent themes keyed by level data-accent attribute.
   */
  const ACCENT_THEMES = {
    cyan: {
      primary: [34, 211, 238],
      secondary: [56, 189, 248],
    },
    blue: {
      primary: [56, 189, 248],
      secondary: [99, 102, 241],
    },
    violet: {
      primary: [168, 85, 247],
      secondary: [34, 211, 238],
    },
    magenta: {
      primary: [244, 63, 142],
      secondary: [168, 85, 247],
    },
  };

  /**
   * Sector definitions displayed on the main menu.
   */
  const LEVELS = {
    1: { id: 1, code: '01', name: 'INITIATION', accent: 'cyan' },
    2: { id: 2, code: '02', name: 'VELOCITY', accent: 'blue' },
    3: { id: 3, code: '03', name: 'OVERLOAD', accent: 'violet' },
    4: { id: 4, code: '04', name: 'SINGULARITY', accent: 'magenta' },
  };

  /**
   * Central configuration for the arena theme, effects, and loop timing.
   */
  const CONFIG = {
    canvasId: 'game-canvas',
    maxDpr: 2,
    maxDeltaTime: 0.05,
    arena: {
      framePaddingRatio: 0.032,
      framePaddingMin: 14,
      framePaddingMax: 40,
      gridSpacing: 48,
      majorGridEvery: 4,
      cornerLength: 28,
      chamferSize: 16,
    },
    effects: {
      ambientParticleCount: 48,
      convergingStreakCount: 16,
      parallaxStrength: 18,
    },
    palette: {
      bgCenter: '#0d1830',
      bgMid: '#070d1b',
      bgEdge: '#02050b',
      gridMinor: 'rgba(56, 189, 248, 0.05)',
      gridMajor: 'rgba(56, 189, 248, 0.11)',
      gridNode: 'rgba(103, 232, 249, 0.22)',
      axisLine: 'rgba(56, 189, 248, 0.07)',
      ringTick: 'rgba(125, 211, 252, 0.26)',
      frameBorder: 'rgba(56, 189, 248, 0.24)',
      vignetteEdge: 'rgba(1, 3, 8, 0.78)',
    },
  };

  function rgba(rgb, alpha) {
    return `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${alpha.toFixed(4)})`;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(current, target, t) {
    current[0] = lerp(current[0], target[0], t);
    current[1] = lerp(current[1], target[1], t);
    current[2] = lerp(current[2], target[2], t);
  }

  /**
   * Computes logical canvas and arena frame metrics from the viewport size.
   */
  function computeMetrics(width, height) {
    const minSide = Math.min(width, height);
    const padding = Math.min(
      CONFIG.arena.framePaddingMax,
      Math.max(CONFIG.arena.framePaddingMin, Math.round(minSide * CONFIG.arena.framePaddingRatio))
    );

    const frameX = padding;
    const frameY = padding;
    const frameWidth = Math.max(0, width - padding * 2);
    const frameHeight = Math.max(0, height - padding * 2);
    const centerX = width * 0.5;
    const centerY = height * 0.5;
    const arenaRadius = Math.max(0, Math.min(frameWidth, frameHeight) * 0.42);

    return {
      width,
      height,
      centerX,
      centerY,
      padding,
      frameX,
      frameY,
      frameWidth,
      frameHeight,
      arenaRadius,
    };
  }

  /**
   * Traces a chamfered rectangle path for the futuristic arena perimeter.
   */
  function traceChamferedRect(ctx, x, y, width, height, chamfer) {
    const c = Math.min(chamfer, width * 0.25, height * 0.25);
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + width - c, y);
    ctx.lineTo(x + width, y + c);
    ctx.lineTo(x + width, y + height - c);
    ctx.lineTo(x + width - c, y + height);
    ctx.lineTo(x + c, y + height);
    ctx.lineTo(x, y + height - c);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  }

  /**
   * Manages the futuristic neon arena background and ambient effects.
   * Static grid/frame geometry is baked to an offscreen canvas on resize.
   */
  class ArenaRenderer {
    constructor() {
      this.buffer = document.createElement('canvas');
      this.bufferCtx = this.buffer.getContext('2d');
      this.metrics = null;

      this.primaryRgb = [...ACCENT_THEMES.cyan.primary];
      this.secondaryRgb = [...ACCENT_THEMES.cyan.secondary];
      this.targetTheme = ACCENT_THEMES.cyan;

      this.pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
      this.reducedMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;

      this.particles = [];
      this.streaks = [];
      this.initEffects();
    }

    initEffects() {
      this.particles = [];
      for (let i = 0; i < CONFIG.effects.ambientParticleCount; i += 1) {
        this.particles.push({
          u: Math.random(),
          v: Math.random(),
          size: 0.9 + Math.random() * 2.1,
          speedY: -(0.006 + Math.random() * 0.016),
          driftX: (Math.random() - 0.5) * 0.008,
          phase: Math.random() * Math.PI * 2,
          depth: 0.35 + Math.random() * 0.85,
          useSecondary: Math.random() > 0.58,
        });
      }

      this.streaks = [];
      for (let i = 0; i < CONFIG.effects.convergingStreakCount; i += 1) {
        this.streaks.push(this.createStreak(Math.random()));
      }
    }

    createStreak(initialProgress = 0) {
      return {
        angle: Math.random() * Math.PI * 2,
        progress: initialProgress,
        speed: 0.1 + Math.random() * 0.14,
        length: 18 + Math.random() * 34,
        size: 1.5 + Math.random() * 1.8,
        curve: (Math.random() - 0.5) * 0.55,
        useSecondary: Math.random() > 0.5,
      };
    }

    setTheme(accentKey) {
      this.targetTheme = ACCENT_THEMES[accentKey] || ACCENT_THEMES.cyan;
    }

    setPointerNormalized(nx, ny) {
      this.pointer.x = Math.max(-1, Math.min(1, nx));
      this.pointer.y = Math.max(-1, Math.min(1, ny));
    }

    resize(metrics, dpr) {
      this.metrics = metrics;

      this.buffer.width = Math.max(1, Math.round(metrics.width * dpr));
      this.buffer.height = Math.max(1, Math.round(metrics.height * dpr));
      this.bufferCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.bakeStaticBackground(this.bufferCtx, metrics);
    }

    bakeStaticBackground(ctx, m) {
      ctx.clearRect(0, 0, m.width, m.height);

      this.drawBaseGradient(ctx, m);
      this.drawGrid(ctx, m);
      this.drawCenterGuides(ctx, m);
      this.drawFrame(ctx, m);
      this.drawVignette(ctx, m);
    }

    drawBaseGradient(ctx, m) {
      const outerRadius = Math.hypot(m.width, m.height) * 0.6;
      const bg = ctx.createRadialGradient(
        m.centerX,
        m.centerY,
        Math.max(1, m.arenaRadius * 0.08),
        m.centerX,
        m.centerY,
        Math.max(2, outerRadius)
      );
      bg.addColorStop(0, CONFIG.palette.bgCenter);
      bg.addColorStop(0.45, CONFIG.palette.bgMid);
      bg.addColorStop(1, CONFIG.palette.bgEdge);

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, m.width, m.height);
    }

    drawGrid(ctx, m) {
      const spacing = CONFIG.arena.gridSpacing;
      const majorEvery = CONFIG.arena.majorGridEvery;
      const offsetX = m.centerX % spacing;
      const offsetY = m.centerY % spacing;

      ctx.save();
      ctx.lineWidth = 1;

      ctx.beginPath();
      for (let x = offsetX; x <= m.width; x += spacing) {
        const index = Math.round((x - m.centerX) / spacing);
        if (index % majorEvery === 0) continue;
        const px = Math.floor(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, m.height);
      }
      for (let y = offsetY; y <= m.height; y += spacing) {
        const index = Math.round((y - m.centerY) / spacing);
        if (index % majorEvery === 0) continue;
        const py = Math.floor(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(m.width, py);
      }
      ctx.strokeStyle = CONFIG.palette.gridMinor;
      ctx.stroke();

      const majorSpacing = spacing * majorEvery;
      const majorOffsetX = m.centerX % majorSpacing;
      const majorOffsetY = m.centerY % majorSpacing;

      ctx.beginPath();
      for (let x = majorOffsetX; x <= m.width; x += majorSpacing) {
        const px = Math.floor(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, m.height);
      }
      for (let y = majorOffsetY; y <= m.height; y += majorSpacing) {
        const py = Math.floor(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(m.width, py);
      }
      ctx.strokeStyle = CONFIG.palette.gridMajor;
      ctx.stroke();

      // Crosshair markers at major grid intersections.
      ctx.beginPath();
      const arm = 3.5;
      for (let x = majorOffsetX; x <= m.width; x += majorSpacing) {
        const px = Math.floor(x) + 0.5;
        for (let y = majorOffsetY; y <= m.height; y += majorSpacing) {
          const py = Math.floor(y) + 0.5;
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
        }
      }
      ctx.strokeStyle = CONFIG.palette.gridNode;
      ctx.stroke();

      ctx.restore();
    }

    drawCenterGuides(ctx, m) {
      if (m.arenaRadius <= 12) return;

      ctx.save();

      ctx.strokeStyle = CONFIG.palette.axisLine;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 12]);
      ctx.beginPath();
      ctx.moveTo(m.frameX, m.centerY);
      ctx.lineTo(m.frameX + m.frameWidth, m.centerY);
      ctx.moveTo(m.centerX, m.frameY);
      ctx.lineTo(m.centerX, m.frameY + m.frameHeight);
      ctx.stroke();
      ctx.setLineDash([]);

      // Compass ticks around the outer arena ring.
      const tickCount = 48;
      ctx.strokeStyle = CONFIG.palette.ringTick;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < tickCount; i += 1) {
        const angle = (i / tickCount) * Math.PI * 2;
        const isMajor = i % 12 === 0;
        const isMid = i % 6 === 0;
        const innerR = m.arenaRadius - (isMajor ? 12 : isMid ? 7 : 4);
        const outerR = m.arenaRadius + (isMajor ? 12 : isMid ? 5 : 2);
        ctx.moveTo(m.centerX + Math.cos(angle) * innerR, m.centerY + Math.sin(angle) * innerR);
        ctx.lineTo(m.centerX + Math.cos(angle) * outerR, m.centerY + Math.sin(angle) * outerR);
      }
      ctx.stroke();

      ctx.restore();
    }

    drawFrame(ctx, m) {
      if (m.frameWidth <= 20 || m.frameHeight <= 20) return;

      const { chamferSize } = CONFIG.arena;
      const x = m.frameX;
      const y = m.frameY;
      const w = m.frameWidth;
      const h = m.frameHeight;

      ctx.save();

      traceChamferedRect(ctx, x, y, w, h, chamferSize);
      ctx.strokeStyle = CONFIG.palette.frameBorder;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      if (w > 40 && h > 40) {
        traceChamferedRect(ctx, x + 6, y + 6, w - 12, h - 12, Math.max(8, chamferSize - 4));
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
    }

    drawVignette(ctx, m) {
      const outerRadius = Math.hypot(m.width, m.height) * 0.58;
      const vignette = ctx.createRadialGradient(
        m.centerX,
        m.centerY,
        Math.max(1, m.arenaRadius * 0.45),
        m.centerX,
        m.centerY,
        Math.max(2, outerRadius)
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, CONFIG.palette.vignetteEdge);

      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, m.width, m.height);
    }

    update(dt) {
      const speedScale = this.reducedMotion ? 0.25 : 1;
      const colorLerp = Math.min(1, dt * 4.5);

      lerpColor(this.primaryRgb, this.targetTheme.primary, colorLerp);
      lerpColor(this.secondaryRgb, this.targetTheme.secondary, colorLerp);

      const pointerLerp = Math.min(1, dt * 4);
      this.pointer.smoothX = lerp(this.pointer.smoothX, this.pointer.x, pointerLerp);
      this.pointer.smoothY = lerp(this.pointer.smoothY, this.pointer.y, pointerLerp);

      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        p.u += p.driftX * dt * speedScale;
        p.v += p.speedY * dt * speedScale;

        if (p.v < -0.04) p.v = 1.04;
        if (p.u < -0.04) p.u = 1.04;
        if (p.u > 1.04) p.u = -0.04;
      }

      for (let i = 0; i < this.streaks.length; i += 1) {
        const s = this.streaks[i];
        s.progress += s.speed * dt * speedScale;
        if (s.progress >= 1) {
          this.streaks[i] = this.createStreak(0);
        }
      }
    }

    render(ctx, elapsedTime) {
      const m = this.metrics;
      if (!m) return;

      const pxOffset = this.pointer.smoothX * CONFIG.effects.parallaxStrength;
      const pyOffset = this.pointer.smoothY * CONFIG.effects.parallaxStrength;

      // 1. Cached static arena layer.
      ctx.drawImage(this.buffer, 0, 0, m.width, m.height);

      // 2. Reactive dual-tone neon nebula glow anchored near center.
      this.drawNebulaGlow(ctx, m, elapsedTime, pxOffset, pyOffset);

      // 3. Drifting luminous ambient particles.
      this.drawAmbientParticles(ctx, m, elapsedTime, pxOffset, pyOffset);

      // 4. Orbital rings & rotating energy arcs.
      this.drawOrbitalRings(ctx, m, elapsedTime, pxOffset * 0.35, pyOffset * 0.35);

      // 5. Absorption-themed energy streaks converging softly toward the core.
      this.drawConvergingStreaks(ctx, m, pxOffset * 0.35, pyOffset * 0.35);

      // 6. Clipped scan sweep inside the chamfered frame.
      this.drawScanSweep(ctx, m, elapsedTime);

      // 7. Reactive glowing corner brackets matching the selected sector theme.
      this.drawCornerAccents(ctx, m, elapsedTime);
    }

    drawNebulaGlow(ctx, m, elapsedTime, ox, oy) {
      if (m.arenaRadius <= 12) return;

      const breathe = 1 + Math.sin(elapsedTime * 0.9) * 0.06;
      const cx = m.centerX + ox * 0.6;
      const cy = m.centerY + oy * 0.6;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Primary central core glow.
      const coreRadius = m.arenaRadius * 1.15 * breathe;
      const primaryGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius);
      primaryGrad.addColorStop(0, rgba(this.primaryRgb, 0.2));
      primaryGrad.addColorStop(0.38, rgba(this.primaryRgb, 0.075));
      primaryGrad.addColorStop(1, rgba(this.primaryRgb, 0));
      ctx.fillStyle = primaryGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      // Secondary drifting orbital halo for depth.
      const driftX = cx + Math.cos(elapsedTime * 0.22) * m.arenaRadius * 0.38;
      const driftY = cy + Math.sin(elapsedTime * 0.17) * m.arenaRadius * 0.22;
      const secRadius = m.arenaRadius * 0.95;
      const secondaryGrad = ctx.createRadialGradient(driftX, driftY, 0, driftX, driftY, secRadius);
      secondaryGrad.addColorStop(0, rgba(this.secondaryRgb, 0.14));
      secondaryGrad.addColorStop(0.5, rgba(this.secondaryRgb, 0.04));
      secondaryGrad.addColorStop(1, rgba(this.secondaryRgb, 0));
      ctx.fillStyle = secondaryGrad;
      ctx.beginPath();
      ctx.arc(driftX, driftY, secRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawAmbientParticles(ctx, m, elapsedTime, ox, oy) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        const x = p.u * m.width + ox * p.depth;
        const y = p.v * m.height + oy * p.depth;
        const twinkle = 0.45 + 0.55 * Math.sin(elapsedTime * 1.4 + p.phase);
        const alpha = twinkle * (0.18 + p.depth * 0.22);
        const color = p.useSecondary ? this.secondaryRgb : this.primaryRgb;

        // Soft halo.
        ctx.fillStyle = rgba(color, alpha * 0.32);
        ctx.beginPath();
        ctx.arc(x, y, p.size * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Crisp core speck.
        ctx.fillStyle = rgba(color, alpha);
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawOrbitalRings(ctx, m, elapsedTime, ox, oy) {
      if (m.arenaRadius <= 12) return;

      const cx = m.centerX + ox;
      const cy = m.centerY + oy;
      const r = m.arenaRadius;

      ctx.save();

      // Expanding gentle pulse ring.
      const pulseCycle = (elapsedTime * (this.reducedMotion ? 0.05 : 0.2)) % 1;
      const eased = 1 - Math.pow(1 - pulseCycle, 2.2);
      const pulseRadius = r * (0.18 + eased * 0.96);
      const pulseAlpha = Math.sin(pulseCycle * Math.PI) * 0.2;

      ctx.strokeStyle = rgba(this.primaryRgb, pulseAlpha);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, pulseRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Outer dashed orbital ring.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedTime * 0.045);
      ctx.strokeStyle = rgba(this.secondaryRgb, 0.2);
      ctx.lineWidth = 1.25;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Middle solid ring with bright counter-rotating arc segments.
      ctx.strokeStyle = rgba(this.primaryRgb, 0.16);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      const midRot = -elapsedTime * 0.11;
      ctx.strokeStyle = rgba(this.primaryRgb, 0.42);
      ctx.lineWidth = 2;
      ctx.shadowColor = rgba(this.primaryRgb, 0.65);
      ctx.shadowBlur = 10;
      for (let i = 0; i < 3; i += 1) {
        const start = midRot + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.72, start, start + 0.36);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // Inner fast accent arcs.
      const innerRot = elapsedTime * 0.2;
      ctx.strokeStyle = rgba(this.secondaryRgb, 0.34);
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i += 1) {
        const start = innerRot + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.34, start, start + 0.26);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawConvergingStreaks(ctx, m, ox, oy) {
      if (m.arenaRadius <= 12) return;

      const cx = m.centerX + ox;
      const cy = m.centerY + oy;
      const maxDist = Math.hypot(m.width, m.height) * 0.52;
      const minDist = m.arenaRadius * 0.12;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < this.streaks.length; i += 1) {
        const s = this.streaks[i];
        const t = s.progress;
        const dist = lerp(maxDist, minDist, Math.pow(t, 0.88));
        const angle = s.angle + s.curve * t;

        const headX = cx + Math.cos(angle) * dist;
        const headY = cy + Math.sin(angle) * dist;

        const tailDist = dist + s.length * (0.5 + 0.5 * t);
        const tailAngle = angle - s.curve * 0.04;
        const tailX = cx + Math.cos(tailAngle) * tailDist;
        const tailY = cy + Math.sin(tailAngle) * tailDist;

        const fadeIn = Math.min(1, t / 0.18);
        const fadeOut = Math.min(1, (1 - t) / 0.2);
        const alpha = fadeIn * fadeOut * 0.42;
        if (alpha <= 0.005) continue;

        const color = s.useSecondary ? this.secondaryRgb : this.primaryRgb;

        const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
        grad.addColorStop(0, rgba(color, 0));
        grad.addColorStop(1, rgba(color, alpha));

        ctx.strokeStyle = grad;
        ctx.lineWidth = s.size;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        ctx.fillStyle = rgba(color, alpha * 1.25);
        ctx.beginPath();
        ctx.arc(headX, headY, s.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawScanSweep(ctx, m, elapsedTime) {
      if (m.frameHeight <= 20) return;

      const bandHeight = Math.max(90, m.frameHeight * 0.2);
      const travel = m.frameHeight + bandHeight * 2;
      const speed = this.reducedMotion ? 16 : 58;
      const y = m.frameY - bandHeight + ((elapsedTime * speed) % travel);

      ctx.save();
      traceChamferedRect(
        ctx,
        m.frameX,
        m.frameY,
        m.frameWidth,
        m.frameHeight,
        CONFIG.arena.chamferSize
      );
      ctx.clip();

      const gradient = ctx.createLinearGradient(0, y, 0, y + bandHeight);
      gradient.addColorStop(0, rgba(this.primaryRgb, 0));
      gradient.addColorStop(0.5, rgba(this.primaryRgb, 0.055));
      gradient.addColorStop(1, rgba(this.primaryRgb, 0));

      ctx.fillStyle = gradient;
      ctx.fillRect(m.frameX, y, m.frameWidth, bandHeight);
      ctx.restore();
    }

    drawCornerAccents(ctx, m, elapsedTime) {
      if (m.frameWidth <= 20 || m.frameHeight <= 20) return;

      const { chamferSize, cornerLength } = CONFIG.arena;
      const x = m.frameX;
      const y = m.frameY;
      const w = m.frameWidth;
      const h = m.frameHeight;
      const len = Math.min(cornerLength, w * 0.14, h * 0.14);
      const c = Math.min(chamferSize, w * 0.25, h * 0.25);
      const pulse = 0.65 + 0.25 * Math.sin(elapsedTime * 1.8);

      ctx.save();
      ctx.strokeStyle = rgba(this.primaryRgb, pulse);
      ctx.shadowColor = rgba(this.primaryRgb, 0.7);
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;

      ctx.beginPath();
      // Top-left
      ctx.moveTo(x, y + c + len);
      ctx.lineTo(x, y + c);
      ctx.lineTo(x + c, y);
      ctx.lineTo(x + c + len, y);
      // Top-right
      ctx.moveTo(x + w - c - len, y);
      ctx.lineTo(x + w - c, y);
      ctx.lineTo(x + w, y + c);
      ctx.lineTo(x + w, y + c + len);
      // Bottom-right
      ctx.moveTo(x + w, y + h - c - len);
      ctx.lineTo(x + w, y + h - c);
      ctx.lineTo(x + w - c, y + h);
      ctx.lineTo(x + w - c - len, y + h);
      // Bottom-left
      ctx.moveTo(x + c + len, y + h);
      ctx.lineTo(x + c, y + h);
      ctx.lineTo(x, y + h - c);
      ctx.lineTo(x, y + h - c - len);
      ctx.stroke();

      ctx.restore();
    }
  }

  /**
   * Controls the main menu UI, level selection, instructions modal, and view state.
   */
  class MenuController {
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.selectedLevel = LEVELS[1];
      this.isModalOpen = false;
      this.isInMenu = true;

      this.container = document.querySelector('.game-container');
      this.mainMenu = document.getElementById('main-menu');
      this.arenaHud = document.getElementById('arena-hud');
      this.startBtn = document.getElementById('start-btn');
      this.instructionsBtn = document.getElementById('instructions-btn');
      this.backMenuBtn = document.getElementById('back-menu-btn');
      this.levelCards = Array.from(document.querySelectorAll('.level-card'));
      this.selectedSummary = document.getElementById('selected-summary');
      this.hudLevelLabel = document.getElementById('hud-level-label');

      this.modal = document.getElementById('instructions-modal');
      this.closeModalBtn = document.getElementById('close-instructions-btn');
      this.confirmModalBtn = document.getElementById('modal-confirm-btn');

      this.handleKeyDown = this.handleKeyDown.bind(this);
      this.handleBackdropClick = this.handleBackdropClick.bind(this);
    }

    init() {
      this.applyLevel(this.selectedLevel.id);

      this.levelCards.forEach((card) => {
        card.addEventListener('click', () => {
          const levelId = Number(card.dataset.level);
          this.applyLevel(levelId);
        });
      });

      if (this.startBtn) {
        this.startBtn.addEventListener('click', () => this.enterArenaStandby());
      }

      if (this.backMenuBtn) {
        this.backMenuBtn.addEventListener('click', () => this.returnToMenu());
      }

      if (this.instructionsBtn) {
        this.instructionsBtn.addEventListener('click', () => this.openInstructions());
      }

      if (this.closeModalBtn) {
        this.closeModalBtn.addEventListener('click', () => this.closeInstructions());
      }

      if (this.confirmModalBtn) {
        this.confirmModalBtn.addEventListener('click', () => this.closeInstructions());
      }

      if (this.modal) {
        this.modal.addEventListener('click', this.handleBackdropClick);
      }

      window.addEventListener('keydown', this.handleKeyDown);
    }

    applyLevel(levelId) {
      const level = LEVELS[levelId] || LEVELS[1];
      this.selectedLevel = level;

      if (this.container) {
        this.container.dataset.theme = level.accent;
      }

      this.levelCards.forEach((card) => {
        const isMatch = Number(card.dataset.level) === level.id;
        card.classList.toggle('is-selected', isMatch);
        card.setAttribute('aria-checked', String(isMatch));
      });

      const label = `SECTOR ${level.code} — ${level.name}`;
      if (this.selectedSummary) {
        this.selectedSummary.textContent = `READY // ${label}`;
      }
      if (this.hudLevelLabel) {
        this.hudLevelLabel.textContent = label;
      }

      if (this.callbacks && typeof this.callbacks.onLevelChange === 'function') {
        this.callbacks.onLevelChange(level);
      }
    }

    openInstructions() {
      if (!this.modal) return;
      this.isModalOpen = true;
      this.modal.classList.remove('is-hidden');
      this.modal.setAttribute('aria-hidden', 'false');
      if (this.closeModalBtn) {
        this.closeModalBtn.focus();
      }
    }

    closeInstructions() {
      if (!this.modal || !this.isModalOpen) return;
      this.isModalOpen = false;
      this.modal.classList.add('is-hidden');
      this.modal.setAttribute('aria-hidden', 'true');
      if (this.instructionsBtn) {
        this.instructionsBtn.focus();
      }
    }

    enterArenaStandby() {
      if (this.isModalOpen) this.closeInstructions();
      this.isInMenu = false;

      if (this.mainMenu) {
        this.mainMenu.classList.add('is-hidden');
        this.mainMenu.setAttribute('aria-hidden', 'true');
      }
      if (this.arenaHud) {
        this.arenaHud.classList.remove('is-hidden');
        this.arenaHud.setAttribute('aria-hidden', 'false');
      }

      if (this.callbacks && typeof this.callbacks.onStart === 'function') {
        this.callbacks.onStart(this.selectedLevel);
      }
    }

    returnToMenu() {
      this.isInMenu = true;

      if (this.arenaHud) {
        this.arenaHud.classList.add('is-hidden');
        this.arenaHud.setAttribute('aria-hidden', 'true');
      }
      if (this.mainMenu) {
        this.mainMenu.classList.remove('is-hidden');
        this.mainMenu.setAttribute('aria-hidden', 'false');
      }
      if (this.startBtn) {
        this.startBtn.focus();
      }
    }

    handleBackdropClick(event) {
      if (event.target === this.modal) {
        this.closeInstructions();
      }
    }

    handleKeyDown(event) {
      if (event.key === 'Escape') {
        if (this.isModalOpen) {
          this.closeInstructions();
        } else if (!this.isInMenu) {
          this.returnToMenu();
        }
      }
    }

    destroy() {
      window.removeEventListener('keydown', this.handleKeyDown);
      if (this.modal) {
        this.modal.removeEventListener('click', this.handleBackdropClick);
      }
    }
  }

  /**
   * Coordinates canvas sizing, timing, UI integration, and the requestAnimationFrame loop.
   */
  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.arena = new ArenaRenderer();

      this.state = {
        width: 0,
        height: 0,
        dpr: 1,
        selectedLevel: LEVELS[1],
        elapsedTime: 0,
        deltaTime: 0,
        lastTimestamp: 0,
        isRunning: false,
        rafId: null,
      };

      this.menu = new MenuController({
        onLevelChange: (level) => {
          this.state.selectedLevel = level;
          this.arena.setTheme(level.accent);
        },
        onStart: (level) => {
          this.state.selectedLevel = level;
          // Future gameplay launch hook for the selected sector.
        },
      });

      this.handleResize = this.handleResize.bind(this);
      this.handlePointerMove = this.handlePointerMove.bind(this);
      this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
      this.loop = this.loop.bind(this);
    }

    init() {
      if (!this.ctx) {
        console.error('Projectile Absorb: Could not initialize 2D canvas context.');
        return;
      }

      this.menu.init();
      this.handleResize();

      window.addEventListener('resize', this.handleResize);
      window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
      document.addEventListener('visibilitychange', this.handleVisibilityChange);

      this.start();
    }

    handleResize() {
      const parent = this.canvas.parentElement;
      const width = parent ? parent.clientWidth : window.innerWidth;
      const height = parent ? parent.clientHeight : window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);

      this.state.width = Math.max(1, width);
      this.state.height = Math.max(1, height);
      this.state.dpr = dpr;

      this.canvas.width = Math.round(this.state.width * dpr);
      this.canvas.height = Math.round(this.state.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const metrics = computeMetrics(this.state.width, this.state.height);
      this.arena.resize(metrics, dpr);

      this.render();
    }

    handlePointerMove(event) {
      if (this.state.width <= 0 || this.state.height <= 0) return;
      const nx = (event.clientX / this.state.width) * 2 - 1;
      const ny = (event.clientY / this.state.height) * 2 - 1;
      this.arena.setPointerNormalized(nx, ny);
    }

    handleVisibilityChange() {
      if (document.hidden) {
        this.state.lastTimestamp = 0;
      }
    }

    start() {
      if (this.state.isRunning) return;
      this.state.isRunning = true;
      this.state.lastTimestamp = 0;
      this.state.rafId = window.requestAnimationFrame(this.loop);
    }

    stop() {
      if (!this.state.isRunning) return;
      this.state.isRunning = false;
      if (this.state.rafId !== null) {
        window.cancelAnimationFrame(this.state.rafId);
        this.state.rafId = null;
      }
    }

    loop(timestamp) {
      if (!this.state.isRunning) return;

      if (this.state.lastTimestamp === 0) {
        this.state.lastTimestamp = timestamp;
      }

      const rawDt = (timestamp - this.state.lastTimestamp) / 1000;
      this.state.lastTimestamp = timestamp;
      this.state.deltaTime = Math.min(Math.max(rawDt, 0), CONFIG.maxDeltaTime);

      this.update(this.state.deltaTime);
      this.render();

      this.state.rafId = window.requestAnimationFrame(this.loop);
    }

    update(dt) {
      this.state.elapsedTime += dt;
      this.arena.update(dt);
      // Future gameplay systems update here.
    }

    render() {
      this.ctx.clearRect(0, 0, this.state.width, this.state.height);
      this.arena.render(this.ctx, this.state.elapsedTime);
      // Future gameplay rendering layers draw here.
    }

    destroy() {
      this.stop();
      this.menu.destroy();
      window.removeEventListener('resize', this.handleResize);
      window.removeEventListener('pointermove', this.handlePointerMove);
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
  }

  function bootstrap() {
    const canvas = document.getElementById(CONFIG.canvasId);
    if (!canvas) {
      console.error(`Projectile Absorb: Canvas element #${CONFIG.canvasId} not found.`);
      return;
    }

    const game = new Game(canvas);
    game.init();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
