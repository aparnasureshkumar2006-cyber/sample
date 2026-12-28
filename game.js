(() => {
  'use strict';

  /**
   * Central configuration for the arena theme, layout, and loop timing.
   */
  const CONFIG = {
    canvasId: 'game-canvas',
    maxDpr: 2,
    maxDeltaTime: 0.05,
    arena: {
      framePaddingRatio: 0.035,
      framePaddingMin: 16,
      framePaddingMax: 44,
      gridSpacing: 48,
      majorGridEvery: 4,
      cornerLength: 26,
      chamferSize: 16,
    },
    palette: {
      bgCenter: '#0d1628',
      bgMid: '#070c17',
      bgEdge: '#03060b',
      gridMinor: 'rgba(56, 189, 248, 0.055)',
      gridMajor: 'rgba(56, 189, 248, 0.11)',
      gridNode: 'rgba(103, 232, 249, 0.2)',
      axisLine: 'rgba(56, 189, 248, 0.08)',
      ringPrimary: 'rgba(34, 211, 238, 0.18)',
      ringSecondary: 'rgba(99, 102, 241, 0.14)',
      ringTick: 'rgba(125, 211, 252, 0.24)',
      frameBorder: 'rgba(56, 189, 248, 0.28)',
      frameGlow: 'rgba(34, 211, 238, 0.22)',
      cornerAccent: 'rgba(34, 211, 238, 0.72)',
      scanSweep: 'rgba(56, 189, 248, 0.045)',
      vignetteEdge: 'rgba(1, 3, 8, 0.72)',
    },
  };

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
   * Manages rendering of the dark futuristic arena background.
   * Static geometry is baked to an offscreen buffer on resize for smooth performance.
   */
  class ArenaRenderer {
    constructor() {
      this.buffer = document.createElement('canvas');
      this.bufferCtx = this.buffer.getContext('2d');
      this.dpr = 1;
      this.metrics = null;
    }

    resize(metrics, dpr) {
      this.metrics = metrics;
      this.dpr = dpr;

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
      const outerRadius = Math.hypot(m.width, m.height) * 0.58;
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

      // Minor grid lines aligned symmetrically around the arena center.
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

      // Major grid lines.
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

      // Subtle crosshair nodes at major grid intersections.
      ctx.beginPath();
      const arm = 3;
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

      // Subtle radial glow anchored at the center of the arena.
      const centerGlow = ctx.createRadialGradient(
        m.centerX,
        m.centerY,
        0,
        m.centerX,
        m.centerY,
        m.arenaRadius * 0.9
      );
      centerGlow.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
      centerGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.025)');
      centerGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = centerGlow;
      ctx.beginPath();
      ctx.arc(m.centerX, m.centerY, m.arenaRadius * 0.9, 0, Math.PI * 2);
      ctx.fill();

      // Cardinal axis lines inside the arena frame.
      ctx.strokeStyle = CONFIG.palette.axisLine;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.moveTo(m.frameX, m.centerY);
      ctx.lineTo(m.frameX + m.frameWidth, m.centerY);
      ctx.moveTo(m.centerX, m.frameY);
      ctx.lineTo(m.centerX, m.frameY + m.frameHeight);
      ctx.stroke();
      ctx.setLineDash([]);

      // Outer segmented ring.
      ctx.strokeStyle = CONFIG.palette.ringSecondary;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(m.centerX, m.centerY, m.arenaRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Middle solid containment ring.
      ctx.strokeStyle = CONFIG.palette.ringPrimary;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(m.centerX, m.centerY, m.arenaRadius * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // Inner core ring.
      ctx.beginPath();
      ctx.arc(m.centerX, m.centerY, m.arenaRadius * 0.28, 0, Math.PI * 2);
      ctx.stroke();

      // Radial compass ticks around the outer ring.
      const tickCount = 36;
      ctx.strokeStyle = CONFIG.palette.ringTick;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < tickCount; i += 1) {
        const angle = (i / tickCount) * Math.PI * 2;
        const isMajor = i % 9 === 0;
        const innerR = m.arenaRadius - (isMajor ? 10 : 5);
        const outerR = m.arenaRadius + (isMajor ? 10 : 3);
        ctx.moveTo(m.centerX + Math.cos(angle) * innerR, m.centerY + Math.sin(angle) * innerR);
        ctx.lineTo(m.centerX + Math.cos(angle) * outerR, m.centerY + Math.sin(angle) * outerR);
      }
      ctx.stroke();

      // Faint center reticle dot.
      ctx.fillStyle = 'rgba(103, 232, 249, 0.32)';
      ctx.beginPath();
      ctx.arc(m.centerX, m.centerY, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawFrame(ctx, m) {
      if (m.frameWidth <= 20 || m.frameHeight <= 20) return;

      const { chamferSize, cornerLength } = CONFIG.arena;
      const x = m.frameX;
      const y = m.frameY;
      const w = m.frameWidth;
      const h = m.frameHeight;

      ctx.save();

      // Chamfered outer perimeter border with subtle cyan glow.
      traceChamferedRect(ctx, x, y, w, h, chamferSize);
      ctx.shadowColor = CONFIG.palette.frameGlow;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = CONFIG.palette.frameBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Secondary inset hairline border.
      if (w > 40 && h > 40) {
        traceChamferedRect(ctx, x + 5, y + 5, w - 10, h - 10, Math.max(8, chamferSize - 4));
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Highlighted corner brackets.
      const len = Math.min(cornerLength, w * 0.15, h * 0.15);
      const c = Math.min(chamferSize, w * 0.25, h * 0.25);

      ctx.strokeStyle = CONFIG.palette.cornerAccent;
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

    drawVignette(ctx, m) {
      const outerRadius = Math.hypot(m.width, m.height) * 0.56;
      const vignette = ctx.createRadialGradient(
        m.centerX,
        m.centerY,
        Math.max(1, m.arenaRadius * 0.55),
        m.centerX,
        m.centerY,
        Math.max(2, outerRadius)
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, CONFIG.palette.vignetteEdge);

      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, m.width, m.height);
    }

    render(ctx, elapsedTime) {
      const m = this.metrics;
      if (!m) return;

      // Blit cached static arena layer.
      ctx.drawImage(this.buffer, 0, 0, m.width, m.height);

      // Subtle animated ambient details (non-gameplay visual polish).
      this.drawAmbientPulse(ctx, m, elapsedTime);
      this.drawScanSweep(ctx, m, elapsedTime);
    }

    drawAmbientPulse(ctx, m, elapsedTime) {
      if (m.arenaRadius <= 12) return;

      const cycle = (elapsedTime * 0.18) % 1;
      const eased = 1 - Math.pow(1 - cycle, 2);
      const radius = m.arenaRadius * (0.12 + eased * 0.88);
      const alpha = Math.sin(cycle * Math.PI) * 0.14;

      ctx.save();
      ctx.strokeStyle = `rgba(34, 211, 238, ${alpha.toFixed(4)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(m.centerX, m.centerY, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Slowly rotating subtle outer arc accents.
      const rotation = elapsedTime * 0.08;
      const arcRadius = m.arenaRadius * 0.68;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i += 1) {
        const start = rotation + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(m.centerX, m.centerY, arcRadius, start, start + 0.22);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawScanSweep(ctx, m, elapsedTime) {
      if (m.frameHeight <= 20) return;

      const bandHeight = Math.max(80, m.frameHeight * 0.18);
      const travel = m.frameHeight + bandHeight * 2;
      const y = m.frameY - bandHeight + ((elapsedTime * 55) % travel);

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
      gradient.addColorStop(0, 'rgba(56, 189, 248, 0)');
      gradient.addColorStop(0.5, CONFIG.palette.scanSweep);
      gradient.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.fillStyle = gradient;
      ctx.fillRect(m.frameX, y, m.frameWidth, bandHeight);
      ctx.restore();
    }
  }

  /**
   * Coordinates canvas sizing, timing, and the requestAnimationFrame loop.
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
        elapsedTime: 0,
        deltaTime: 0,
        lastTimestamp: 0,
        isRunning: false,
        rafId: null,
      };

      this.handleResize = this.handleResize.bind(this);
      this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
      this.loop = this.loop.bind(this);
    }

    init() {
      if (!this.ctx) {
        console.error('Projectile Absorb: Could not initialize 2D canvas context.');
        return;
      }

      this.handleResize();
      window.addEventListener('resize', this.handleResize);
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

      // Re-render immediately to prevent blank frames during resize.
      this.render();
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
      // Future gameplay systems (input, entities, physics, collisions) update here.
    }

    render() {
      this.ctx.clearRect(0, 0, this.state.width, this.state.height);
      this.arena.render(this.ctx, this.state.elapsedTime);
      // Future gameplay rendering layers draw on top of the arena here.
    }

    destroy() {
      this.stop();
      window.removeEventListener('resize', this.handleResize);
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
