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
    player: {
      collisionRadius: 22,
      wallMargin: 8,
      bottomOffsetRatio: 0.16,
      bottomOffsetMin: 74,
      maxSpeed: 390,
      acceleration: 2600,
      deceleration: 2100,
      hoverAmplitude: 2.6,
      hoverFrequency: 3.1,
      maxTiltRadians: 0.24,
      maxTrailParticles: 34,
      trailSpawnInterval: 0.022,
      showHitbox: false,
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
   * Tracks keyboard movement input (WASD and Arrow keys) with safe focus resets.
   */
  class InputController {
    constructor() {
      this.keys = new Set();
      this.isEnabled = false;

      this.handleKeyDown = this.handleKeyDown.bind(this);
      this.handleKeyUp = this.handleKeyUp.bind(this);
      this.handleBlur = this.handleBlur.bind(this);
    }

    init() {
      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);
      window.addEventListener('blur', this.handleBlur);
    }

    setEnabled(enabled) {
      this.isEnabled = enabled;
      if (!enabled) {
        this.keys.clear();
      }
    }

    isMovementCode(code) {
      return (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD'
      );
    }

    handleKeyDown(event) {
      if (!this.isEnabled) return;
      if (this.isMovementCode(event.code)) {
        event.preventDefault();
        this.keys.add(event.code);
      }
    }

    handleKeyUp(event) {
      if (this.keys.has(event.code)) {
        this.keys.delete(event.code);
      }
    }

    handleBlur() {
      this.keys.clear();
    }

    getMovementVector() {
      if (!this.isEnabled) {
        return { x: 0, y: 0 };
      }

      let x = 0;
      let y = 0;

      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
      if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) y -= 1;
      if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;

      const length = Math.hypot(x, y);
      if (length > 1) {
        x /= length;
        y /= length;
      }

      return { x, y };
    }

    destroy() {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('blur', this.handleBlur);
      this.keys.clear();
    }
  }

  /**
   * Futuristic robotic player character with smooth movement, arena clamping
   * (including chamfered corners), idle/move animations, and accurate circle collision.
   */
  class Player {
    constructor() {
      this.x = 0;
      this.y = 0;
      this.vx = 0;
      this.vy = 0;
      this.radius = CONFIG.player.collisionRadius;

      this.facingX = 0;
      this.facingY = -1;
      this.tilt = 0;
      this.pitch = 0;
      this.speedRatio = 0;
      this.animTime = 0;
      this.ringAngle = 0;
      this.moveBlend = 0;

      this.primaryRgb = [...ACCENT_THEMES.cyan.primary];
      this.secondaryRgb = [...ACCENT_THEMES.cyan.secondary];
      this.targetTheme = ACCENT_THEMES.cyan;

      this.trail = [];
      this.trailTimer = 0;
      this.isInitialized = false;
    }

    setTheme(accentKey) {
      this.targetTheme = ACCENT_THEMES[accentKey] || ACCENT_THEMES.cyan;
    }

    spawnAtDefault(metrics) {
      if (!metrics) return;
      const bottomOffset = Math.max(
        CONFIG.player.bottomOffsetMin,
        metrics.frameHeight * CONFIG.player.bottomOffsetRatio
      );
      this.x = metrics.centerX;
      this.y = metrics.frameY + metrics.frameHeight - bottomOffset;
      this.vx = 0;
      this.vy = 0;
      this.tilt = 0;
      this.pitch = 0;
      this.speedRatio = 0;
      this.moveBlend = 0;
      this.trail.length = 0;
      this.clampToArena(metrics);
      this.isInitialized = true;
    }

    clampToArena(metrics) {
      if (!metrics) return;

      const pad = this.radius + CONFIG.player.wallMargin;
      const minX = metrics.frameX + pad;
      const maxX = metrics.frameX + metrics.frameWidth - pad;
      const minY = metrics.frameY + pad;
      const maxY = metrics.frameY + metrics.frameHeight - pad;

      // Handle degenerate very small viewports cleanly.
      if (minX >= maxX) {
        this.x = metrics.centerX;
        this.vx = 0;
      } else if (this.x < minX) {
        this.x = minX;
        if (this.vx < 0) this.vx = 0;
      } else if (this.x > maxX) {
        this.x = maxX;
        if (this.vx > 0) this.vx = 0;
      }

      if (minY >= maxY) {
        this.y = metrics.centerY;
        this.vy = 0;
      } else if (this.y < minY) {
        this.y = minY;
        if (this.vy < 0) this.vy = 0;
      } else if (this.y > maxY) {
        this.y = maxY;
        if (this.vy > 0) this.vy = 0;
      }

      // Enforce accurate clamping against the four 45-degree chamfered corners.
      const chamfer = Math.min(
        CONFIG.arena.chamferSize,
        metrics.frameWidth * 0.25,
        metrics.frameHeight * 0.25
      );
      const offsetLimit = chamfer + pad * Math.SQRT2;
      const right = metrics.frameX + metrics.frameWidth;
      const bottom = metrics.frameY + metrics.frameHeight;

      const corners = [
        { ox: this.x - metrics.frameX, oy: this.y - metrics.frameY, nx: 1, ny: 1 }, // top-left
        { ox: right - this.x, oy: this.y - metrics.frameY, nx: -1, ny: 1 }, // top-right
        { ox: right - this.x, oy: bottom - this.y, nx: -1, ny: -1 }, // bottom-right
        { ox: this.x - metrics.frameX, oy: bottom - this.y, nx: 1, ny: -1 }, // bottom-left
      ];

      for (let i = 0; i < corners.length; i += 1) {
        const corner = corners[i];
        const sum = corner.ox + corner.oy;
        if (sum < offsetLimit) {
          const push = (offsetLimit - sum) * 0.5;
          this.x += corner.nx * push;
          this.y += corner.ny * push;

          // Remove only the velocity component directed into the diagonal corner wall.
          const invSqrt2 = Math.SQRT1_2;
          const unx = corner.nx * invSqrt2;
          const uny = corner.ny * invSqrt2;
          const vn = this.vx * unx + this.vy * uny;
          if (vn < 0) {
            this.vx -= vn * unx;
            this.vy -= vn * uny;
          }
        }
      }
    }

    update(dt, inputVector, metrics) {
      const cfg = CONFIG.player;
      this.animTime += dt;

      const colorLerp = Math.min(1, dt * 6);
      lerpColor(this.primaryRgb, this.targetTheme.primary, colorLerp);
      lerpColor(this.secondaryRgb, this.targetTheme.secondary, colorLerp);

      const hasInput = Math.abs(inputVector.x) > 0.001 || Math.abs(inputVector.y) > 0.001;

      // Smooth acceleration toward target velocity and crisp deceleration on release.
      if (hasInput) {
        const targetVx = inputVector.x * cfg.maxSpeed;
        const targetVy = inputVector.y * cfg.maxSpeed;
        const maxDelta = cfg.acceleration * dt;

        const dvx = targetVx - this.vx;
        const dvy = targetVy - this.vy;
        const dvLen = Math.hypot(dvx, dvy);

        if (dvLen <= maxDelta || dvLen === 0) {
          this.vx = targetVx;
          this.vy = targetVy;
        } else {
          this.vx += (dvx / dvLen) * maxDelta;
          this.vy += (dvy / dvLen) * maxDelta;
        }

        // Clamp top speed cleanly.
        const currentSpeed = Math.hypot(this.vx, this.vy);
        if (currentSpeed > cfg.maxSpeed) {
          this.vx = (this.vx / currentSpeed) * cfg.maxSpeed;
          this.vy = (this.vy / currentSpeed) * cfg.maxSpeed;
        }
      } else {
        const currentSpeed = Math.hypot(this.vx, this.vy);
        const drop = cfg.deceleration * dt;
        if (currentSpeed <= drop || currentSpeed === 0) {
          this.vx = 0;
          this.vy = 0;
        } else {
          const factor = (currentSpeed - drop) / currentSpeed;
          this.vx *= factor;
          this.vy *= factor;
        }
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.clampToArena(metrics);

      const speed = Math.hypot(this.vx, this.vy);
      this.speedRatio = Math.min(1, speed / cfg.maxSpeed);
      this.moveBlend = lerp(this.moveBlend, this.speedRatio, Math.min(1, dt * 10));

      if (speed > 20) {
        this.facingX = lerp(this.facingX, this.vx / speed, Math.min(1, dt * 12));
        this.facingY = lerp(this.facingY, this.vy / speed, Math.min(1, dt * 12));
      }

      // Dynamic banking tilt and pitch driven by lateral/vertical velocity.
      const targetTilt = (this.vx / cfg.maxSpeed) * cfg.maxTiltRadians;
      const targetPitch = (this.vy / cfg.maxSpeed) * 0.1;
      this.tilt = lerp(this.tilt, targetTilt, Math.min(1, dt * 12));
      this.pitch = lerp(this.pitch, targetPitch, Math.min(1, dt * 12));

      // Ring spins gently while idle and faster during movement.
      this.ringAngle += dt * (0.65 + this.moveBlend * 2.2);

      this.updateTrail(dt, speed);
    }

    updateTrail(dt, speed) {
      const cfg = CONFIG.player;
      for (let i = this.trail.length - 1; i >= 0; i -= 1) {
        const p = this.trail[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) {
          this.trail.splice(i, 1);
        }
      }

      if (speed > 45) {
        this.trailTimer += dt;
        while (this.trailTimer >= cfg.trailSpawnInterval) {
          this.trailTimer -= cfg.trailSpawnInterval;
          if (this.trail.length >= cfg.maxTrailParticles) {
            this.trail.shift();
          }

          // Spawn twin thruster exhaust particles aligned opposite to travel.
          const nx = this.vx / speed;
          const ny = this.vy / speed;
          const perpX = -ny;
          const perpY = nx;
          const side = Math.random() > 0.5 ? 1 : -1;
          const spread = (Math.random() - 0.5) * 4;

          this.trail.push({
            x: this.x - nx * 16 + perpX * (side * 8 + spread),
            y: this.y - ny * 16 + perpY * (side * 8 + spread),
            vx: -nx * (35 + Math.random() * 45) + (Math.random() - 0.5) * 18,
            vy: -ny * (35 + Math.random() * 45) + (Math.random() - 0.5) * 18,
            life: 0.24 + Math.random() * 0.16,
            maxLife: 0.4,
            size: 2.2 + Math.random() * 2.4,
            useSecondary: Math.random() > 0.55,
          });
        }
      } else {
        this.trailTimer = 0;
      }
    }

    /**
     * Returns the exact circular collision volume in logical canvas coordinates.
     */
    getCollider() {
      return {
        type: 'circle',
        x: this.x,
        y: this.y,
        radius: this.radius,
      };
    }

    /**
     * Accurate circle-to-circle collision check (squared distance, no sqrt).
     */
    intersectsCircle(cx, cy, cr) {
      const dx = this.x - cx;
      const dy = this.y - cy;
      const combined = this.radius + cr;
      return dx * dx + dy * dy <= combined * combined;
    }

    /**
     * Accurate circle-to-axis-aligned-rectangle collision check.
     */
    intersectsRect(rx, ry, rw, rh) {
      const closestX = Math.max(rx, Math.min(this.x, rx + rw));
      const closestY = Math.max(ry, Math.min(this.y, ry + rh));
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      return dx * dx + dy * dy <= this.radius * this.radius;
    }

    /**
     * Exact Euclidean distance from the player collider center to a point.
     */
    distanceTo(px, py) {
      return Math.hypot(this.x - px, this.y - py);
    }

    render(ctx) {
      if (!this.isInitialized) return;

      const cfg = CONFIG.player;
      const idleWeight = 1 - this.moveBlend * 0.65;
      const hoverOffset =
        Math.sin(this.animTime * cfg.hoverFrequency) * cfg.hoverAmplitude * idleWeight;
      const corePulse = 0.78 + 0.22 * Math.sin(this.animTime * (3.4 + this.moveBlend * 4.5));

      const drawX = this.x;
      const drawY = this.y + hoverOffset;

      // 1. Movement thruster wake trail (drawn behind the robot).
      this.drawTrail(ctx);

      // 2. Soft floating ground/energy shadow anchored to collider center.
      ctx.save();
      const shadowScale = 1 - hoverOffset * 0.02 + this.moveBlend * 0.06;
      const shadowGrad = ctx.createRadialGradient(
        this.x,
        this.y + 10,
        2,
        this.x,
        this.y + 10,
        this.radius * 1.35 * shadowScale
      );
      shadowGrad.addColorStop(0, rgba(this.primaryRgb, 0.24));
      shadowGrad.addColorStop(0.55, rgba(this.primaryRgb, 0.08));
      shadowGrad.addColorStop(1, rgba(this.primaryRgb, 0));
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(
        this.x,
        this.y + 10,
        this.radius * 1.15 * shadowScale,
        this.radius * 0.7 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      // 3. Subtle rotating absorption containment ring (aligned accurately with collider).
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.ringAngle);
      ctx.strokeStyle = rgba(this.primaryRgb, 0.26 + this.moveBlend * 0.24);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i += 1) {
        const start = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 7, start, start + 0.75);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Robotic chassis sprite with smooth banking tilt and pitch squash.
      ctx.save();
      ctx.translate(drawX, drawY);
      ctx.rotate(this.tilt);
      ctx.scale(1 - Math.abs(this.pitch) * 0.28, 1 + this.pitch * 0.45);

      this.drawThrusters(ctx, corePulse);
      this.drawArmorWings(ctx);
      this.drawTorso(ctx, corePulse);
      this.drawHeadVisor(ctx, corePulse);

      ctx.restore();

      // 5. Optional debug hitbox visualization (controlled by CONFIG.player.showHitbox).
      if (cfg.showHitbox) {
        ctx.save();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawTrail(ctx) {
      if (this.trail.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.trail.length; i += 1) {
        const p = this.trail[i];
        const ratio = Math.max(0, p.life / p.maxLife);
        const color = p.useSecondary ? this.secondaryRgb : this.primaryRgb;

        ctx.fillStyle = rgba(color, ratio * 0.38);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * ratio * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawThrusters(ctx, corePulse) {
      const flicker = 0.85 + 0.3 * Math.sin(this.animTime * 28);
      const flameLength = (8 + this.moveBlend * 15) * flicker;
      const flameWidth = 4.2 + this.moveBlend * 1.8;

      const pods = [-10, 10];
      for (let i = 0; i < pods.length; i += 1) {
        const px = pods[i];
        const lateralBoost = (px < 0 && this.vx > 20) || (px > 0 && this.vx < -20) ? 1.28 : 0.92;
        const len = flameLength * lateralBoost;

        // Thruster exhaust plume.
        const plumeGrad = ctx.createLinearGradient(px, 14, px, 14 + len);
        plumeGrad.addColorStop(0, rgba([240, 249, 255], 0.92 * corePulse));
        plumeGrad.addColorStop(0.35, rgba(this.primaryRgb, 0.82));
        plumeGrad.addColorStop(1, rgba(this.secondaryRgb, 0));

        ctx.fillStyle = plumeGrad;
        ctx.beginPath();
        ctx.moveTo(px - flameWidth, 14);
        ctx.lineTo(px + flameWidth, 14);
        ctx.lineTo(px, 14 + len);
        ctx.closePath();
        ctx.fill();

        // Thruster nozzle housing.
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = rgba(this.primaryRgb, 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(px - 4.5, 10, 9, 6, 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    drawArmorWings(ctx) {
      const wingBreath = Math.sin(this.animTime * 3.1) * 0.9 + this.moveBlend * 1.6;

      const drawSide = (sign) => {
        ctx.save();
        ctx.scale(sign, 1);

        const grad = ctx.createLinearGradient(6, -12, 24, 10);
        grad.addColorStop(0, '#334155');
        grad.addColorStop(0.55, '#1e293b');
        grad.addColorStop(1, '#0f172a');

        // Swept robotic shoulder/wing stabilizer.
        ctx.fillStyle = grad;
        ctx.strokeStyle = rgba(this.primaryRgb, 0.68);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(8, -10);
        ctx.lineTo(20 + wingBreath, -2);
        ctx.lineTo(22 + wingBreath, 9);
        ctx.lineTo(13, 13);
        ctx.lineTo(7, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing trim strip on the outer wing edge.
        ctx.strokeStyle = rgba(this.primaryRgb, 0.85);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(16 + wingBreath, -2);
        ctx.lineTo(19.5 + wingBreath, 7);
        ctx.stroke();

        ctx.restore();
      };

      drawSide(-1);
      drawSide(1);
    }

    drawTorso(ctx, corePulse) {
      // Main armored hexagonal robot torso.
      const bodyGrad = ctx.createLinearGradient(-13, -18, 13, 16);
      bodyGrad.addColorStop(0, '#475569');
      bodyGrad.addColorStop(0.32, '#1e293b');
      bodyGrad.addColorStop(0.75, '#0f172a');
      bodyGrad.addColorStop(1, '#020617');

      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = rgba(this.primaryRgb, 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(12, -13);
      ctx.lineTo(14, 5);
      ctx.lineTo(8, 15);
      ctx.lineTo(-8, 15);
      ctx.lineTo(-14, 5);
      ctx.lineTo(-12, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle metallic panel line.
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.lineTo(-5, 9);
      ctx.lineTo(5, 9);
      ctx.lineTo(10, 4);
      ctx.stroke();

      // Central absorption energy core.
      ctx.save();
      ctx.shadowColor = rgba(this.primaryRgb, 0.9);
      ctx.shadowBlur = 12 * corePulse + this.moveBlend * 6;

      ctx.fillStyle = '#07111f';
      ctx.beginPath();
      ctx.arc(0, 1, 6.2, 0, Math.PI * 2);
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(0, 1, 0.5, 0, 1, 5.8);
      coreGrad.addColorStop(0, '#f0f9ff');
      coreGrad.addColorStop(0.45, rgba(this.primaryRgb, 0.95));
      coreGrad.addColorStop(1, rgba(this.secondaryRgb, 0.2));
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 1, 5.2 * (0.9 + corePulse * 0.12), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawHeadVisor(ctx, corePulse) {
      // Forward armored helmet dome.
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -18.5);
      ctx.lineTo(7.5, -13);
      ctx.lineTo(6.5, -7.5);
      ctx.lineTo(-6.5, -7.5);
      ctx.lineTo(-7.5, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing futuristic visor bar.
      ctx.save();
      ctx.shadowColor = rgba(this.primaryRgb, 0.95);
      ctx.shadowBlur = 8;
      ctx.strokeStyle = rgba([224, 242, 254], 0.92 * corePulse);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -12.2);
      ctx.quadraticCurveTo(0, -14.8, 5, -12.2);
      ctx.stroke();
      ctx.restore();

      // Twin micro-antenna stabilizer fins.
      ctx.strokeStyle = rgba(this.secondaryRgb, 0.8);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.lineTo(-10, -21);
      ctx.moveTo(6, -15);
      ctx.lineTo(10, -21);
      ctx.stroke();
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

      if (this.callbacks && typeof this.callbacks.onReturnToMenu === 'function') {
        this.callbacks.onReturnToMenu();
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
      this.input = new InputController();
      this.player = new Player();

      this.state = {
        width: 0,
        height: 0,
        dpr: 1,
        mode: 'menu',
        metrics: null,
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
          this.player.setTheme(level.accent);
        },
        onStart: (level) => {
          this.state.selectedLevel = level;
          this.state.mode = 'playing';
          this.player.setTheme(level.accent);
          this.player.spawnAtDefault(this.state.metrics);
          this.input.setEnabled(true);
        },
        onReturnToMenu: () => {
          this.state.mode = 'menu';
          this.input.setEnabled(false);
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

      this.input.init();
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
      this.state.metrics = metrics;
      this.arena.resize(metrics, dpr);

      if (this.player.isInitialized) {
        this.player.clampToArena(metrics);
      }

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
        this.input.handleBlur();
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

      if (this.state.mode === 'playing') {
        const moveVector = this.input.getMovementVector();
        this.player.update(dt, moveVector, this.state.metrics);
      }
    }

    render() {
      this.ctx.clearRect(0, 0, this.state.width, this.state.height);
      this.arena.render(this.ctx, this.state.elapsedTime);

      if (this.state.mode === 'playing') {
        this.player.render(this.ctx);
      }
    }

    destroy() {
      this.stop();
      this.input.destroy();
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
