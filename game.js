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
    1: { id: 1, code: '01', name: 'ABSORPTION TRAINING', accent: 'cyan', isTraining: true },
    2: { id: 2, code: '02', name: 'VELOCITY', accent: 'blue' },
    3: { id: 3, code: '03', name: 'OVERLOAD', accent: 'violet' },
    4: { id: 4, code: '04', name: 'SINGULARITY', accent: 'magenta' },
  };

  /**
   * Distinct hostile enemy archetypes (warm crimson/amber/gold palette to
   * contrast unmistakably against the cool cyan/blue/violet player robot).
   */
  const ENEMY_TYPES = {
    drone: {
      id: 'drone',
      label: 'Striker',
      radius: 18,
      maxHp: 60,
      scoreValue: 150,
      turnSpeed: 6.2,
      moveSpeed: 90,
      primaryRgb: [239, 68, 68], // scarlet red
      secondaryRgb: [251, 146, 60], // molten orange
      glowRgb: [248, 113, 113],
      hullTop: '#3b151e',
      hullBottom: '#16070b',
      barOffsetY: 30,
      weapon: {
        fireCooldown: 1.9,
        chargeTime: 0.35,
        projectileSpeed: 310,
        projectileRadius: 6,
        damage: 12,
        burstCount: 1,
        spreadAngle: 0,
        muzzleOffset: 20,
        maxBounces: 2,
        lifetime: 6.5,
      },
    },
    warden: {
      id: 'warden',
      label: 'Bastion',
      radius: 25,
      maxHp: 120,
      scoreValue: 300,
      turnSpeed: 3.4,
      moveSpeed: 54,
      primaryRgb: [249, 115, 22], // fiery amber-orange
      secondaryRgb: [250, 204, 21], // hazard gold
      glowRgb: [251, 146, 60],
      hullTop: '#3a2012',
      hullBottom: '#160a05',
      barOffsetY: 39,
      weapon: {
        fireCooldown: 2.55,
        chargeTime: 0.48,
        projectileSpeed: 250,
        projectileRadius: 8,
        damage: 18,
        burstCount: 2,
        spreadAngle: 0.14,
        muzzleOffset: 26,
        maxBounces: 2,
        lifetime: 7.5,
      },
    },
    viper: {
      id: 'viper',
      label: 'Raider',
      radius: 15,
      maxHp: 40,
      scoreValue: 100,
      turnSpeed: 8.5,
      moveSpeed: 132,
      primaryRgb: [250, 204, 21], // warning gold
      secondaryRgb: [239, 68, 68], // sharp crimson
      glowRgb: [253, 224, 71],
      hullTop: '#37280e',
      hullBottom: '#160f04',
      barOffsetY: 26,
      weapon: {
        fireCooldown: 1.45,
        chargeTime: 0.28,
        projectileSpeed: 375,
        projectileRadius: 5,
        damage: 9,
        burstCount: 1,
        spreadAngle: 0,
        muzzleOffset: 19,
        maxBounces: 2,
        lifetime: 5.5,
      },
    },
  };

  /**
   * Scales enemy fire intervals cleanly across sectors 1–4.
   * Level 1 (Absorption Training) fires gently so players can learn comfortably.
   */
  const LEVEL_FIRE_RATE_MULTIPLIER = {
    1: 1.38,
    2: 0.9,
    3: 0.82,
    4: 0.74,
  };

  /**
   * Scales enemy projectile speeds per sector (slow, easy-to-read shots in training).
   */
  const LEVEL_PROJECTILE_SPEED_MULTIPLIER = {
    1: 0.56,
    2: 0.95,
    3: 1.05,
    4: 1.15,
  };

  /**
   * Caps enemy projectile wall bounces per sector (low-hazard arena in Level 1).
   */
  const LEVEL_PROJECTILE_MAX_BOUNCES = {
    1: 1,
    2: 2,
    3: 2,
    4: 2,
  };

  /**
   * Scales enemy projectile damage and score rewards per sector tier.
   */
  const LEVEL_DAMAGE_MULTIPLIER = {
    1: 0.55,
    2: 1.1,
    3: 1.2,
    4: 1.3,
  };

  const LEVEL_SCORE_MULTIPLIER = {
    1: 1.0,
    2: 1.25,
    3: 1.5,
    4: 1.75,
  };

  /**
   * Countdown timer duration in seconds per sector.
   * Level 1 gives players plenty of relaxed time to master Absorb & Release.
   */
  const LEVEL_TIME_LIMITS = {
    1: 150,
    2: 85,
    3: 80,
    4: 75,
  };

  /**
   * Progression objectives and completion bonus rewards per level.
   */
  const LEVEL_OBJECTIVES = {
    1: { targetAbsorbed: 3, targetDefeats: 2, bonusBase: 500, timeBonusPerSec: 2 },
    2: { targetAbsorbed: 0, targetDefeats: 4, bonusBase: 750, timeBonusPerSec: 4 },
    3: { targetAbsorbed: 0, targetDefeats: 5, bonusBase: 1000, timeBonusPerSec: 5 },
    4: { targetAbsorbed: 0, targetDefeats: 6, bonusBase: 1500, timeBonusPerSec: 6 },
  };

  function formatCountdown(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  /**
   * Deterministic projectile damage calculation for both player and enemy hits.
   */
  function calculateProjectileDamage(projectile, context = {}) {
    const base = Math.max(0, Number(projectile.damage) || 0);
    if (projectile.faction === 'player') {
      const bonusMult = projectile.isOvercharged ? 1.25 : 1.0;
      return Math.max(1, Math.round(base * bonusMult));
    }
    const levelMult = LEVEL_DAMAGE_MULTIPLIER[context.levelId] || 1.0;
    return Math.max(1, Math.round(base * levelMult));
  }

  /**
   * Formation layouts per sector using normalized frame coordinates (rx, ry).
   * Positions are spaced across the upper/flank zones well clear of player spawn.
   */
  const LEVEL_FORMATIONS = {
    1: [
      { type: 'drone', rx: 0.34, ry: 0.25 },
      { type: 'drone', rx: 0.66, ry: 0.25 },
    ],
    2: [
      { type: 'viper', rx: 0.18, ry: 0.34 },
      { type: 'drone', rx: 0.36, ry: 0.2 },
      { type: 'warden', rx: 0.64, ry: 0.2 },
      { type: 'viper', rx: 0.82, ry: 0.34 },
    ],
    3: [
      { type: 'viper', rx: 0.16, ry: 0.38 },
      { type: 'drone', rx: 0.3, ry: 0.22 },
      { type: 'warden', rx: 0.5, ry: 0.18 },
      { type: 'drone', rx: 0.7, ry: 0.22 },
      { type: 'viper', rx: 0.84, ry: 0.38 },
    ],
    4: [
      { type: 'warden', rx: 0.2, ry: 0.22 },
      { type: 'viper', rx: 0.34, ry: 0.38 },
      { type: 'drone', rx: 0.42, ry: 0.18 },
      { type: 'drone', rx: 0.58, ry: 0.18 },
      { type: 'viper', rx: 0.66, ry: 0.38 },
      { type: 'warden', rx: 0.8, ry: 0.22 },
    ],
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
      maxEnergy: 8,
      maxHp: 100,
      invulnDuration: 1.15,
      orbOrbitRadius: 37,
      shieldRadius: 46,
      shieldMinActiveTime: 0.25,
      shieldDrainRate: 0.56,
      shieldRechargeRate: 0.68,
      shieldMinStartStamina: 0.22,
      showHitbox: false,
    },
    enemies: {
      wallMargin: 12,
      separationPadding: 20,
      spawnDuration: 0.45,
      preferredMinDistance: 150,
      showHitbox: false,
    },
    projectiles: {
      wallMargin: 4,
      maxActive: 64,
      trailLength: 11,
      maxEffects: 180,
      playerSpeed: 620,
      playerRadius: 7.5,
      playerDamage: 25,
      playerHomingStrength: 4.8,
      playerMaxBounces: 1,
      playerLifetime: 3.5,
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
   * Smoothly interpolates between two angles along the shortest circular arc.
   */
  function lerpAngle(current, target, t) {
    let diff = (target - current + Math.PI) % (Math.PI * 2);
    if (diff < 0) diff += Math.PI * 2;
    diff -= Math.PI;
    return current + diff * t;
  }

  /**
   * Keeps a circular entity ({ x, y, vx, vy, radius }) strictly inside the
   * chamfered arena frame, cancelling only velocity pointing into a contacted wall.
   */
  function clampCircleToArena(body, wallMargin, metrics) {
    if (!metrics) return;

    const pad = body.radius + wallMargin;
    const minX = metrics.frameX + pad;
    const maxX = metrics.frameX + metrics.frameWidth - pad;
    const minY = metrics.frameY + pad;
    const maxY = metrics.frameY + metrics.frameHeight - pad;

    if (minX >= maxX) {
      body.x = metrics.centerX;
      body.vx = 0;
    } else if (body.x < minX) {
      body.x = minX;
      if (body.vx < 0) body.vx = 0;
    } else if (body.x > maxX) {
      body.x = maxX;
      if (body.vx > 0) body.vx = 0;
    }

    if (minY >= maxY) {
      body.y = metrics.centerY;
      body.vy = 0;
    } else if (body.y < minY) {
      body.y = minY;
      if (body.vy < 0) body.vy = 0;
    } else if (body.y > maxY) {
      body.y = maxY;
      if (body.vy > 0) body.vy = 0;
    }

    // Push perpendicularly away from the four 45-degree chamfered corner walls.
    const chamfer = Math.min(
      CONFIG.arena.chamferSize,
      metrics.frameWidth * 0.25,
      metrics.frameHeight * 0.25
    );
    const offsetLimit = chamfer + pad * Math.SQRT2;
    const right = metrics.frameX + metrics.frameWidth;
    const bottom = metrics.frameY + metrics.frameHeight;

    const corners = [
      { ox: body.x - metrics.frameX, oy: body.y - metrics.frameY, nx: 1, ny: 1 },
      { ox: right - body.x, oy: body.y - metrics.frameY, nx: -1, ny: 1 },
      { ox: right - body.x, oy: bottom - body.y, nx: -1, ny: -1 },
      { ox: body.x - metrics.frameX, oy: bottom - body.y, nx: 1, ny: -1 },
    ];

    for (let i = 0; i < corners.length; i += 1) {
      const corner = corners[i];
      const sum = corner.ox + corner.oy;
      if (sum < offsetLimit) {
        const push = (offsetLimit - sum) * 0.5;
        body.x += corner.nx * push;
        body.y += corner.ny * push;

        const unx = corner.nx * Math.SQRT1_2;
        const uny = corner.ny * Math.SQRT1_2;
        const vn = body.vx * unx + body.vy * uny;
        if (vn < 0) {
          body.vx -= vn * unx;
          body.vy -= vn * uny;
        }
      }
    }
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
      this.releaseQueued = false;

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
        this.releaseQueued = false;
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

    isAbsorbCode(code) {
      return code === 'Space';
    }

    handleKeyDown(event) {
      if (!this.isEnabled) return;
      if (this.isMovementCode(event.code) || this.isAbsorbCode(event.code)) {
        event.preventDefault();
        this.keys.add(event.code);
      } else if (event.code === 'KeyE' && !event.repeat) {
        event.preventDefault();
        this.releaseQueued = true;
      }
    }

    consumeReleaseRequest() {
      if (!this.isEnabled || !this.releaseQueued) return false;
      this.releaseQueued = false;
      return true;
    }

    isAbsorbHeld() {
      return this.isEnabled && this.keys.has('Space');
    }

    handleKeyUp(event) {
      if (this.keys.has(event.code)) {
        this.keys.delete(event.code);
      }
    }

    handleBlur() {
      this.keys.clear();
      this.releaseQueued = false;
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
      this.hitFlash = 0;

      // Player health & temporary invulnerability state.
      this.maxHp = CONFIG.player.maxHp;
      this.hp = this.maxHp;
      this.isAlive = true;
      this.invulnTimer = 0;

      // Energy storage & absorption shield state.
      this.energy = 0;
      this.maxEnergy = CONFIG.player.maxEnergy;
      this.absorbedCount = 0;
      this.orbAngle = 0;
      this.orbScales = [];
      this.fullFlash = 0;

      this.shieldRadius = CONFIG.player.shieldRadius;
      this.shieldActive = false;
      this.shieldBlend = 0;
      this.shieldStamina = 1;
      this.shieldMinTimer = 0;
      this.absorbFlash = 0;
      this.siphons = [];

      this.isInitialized = false;
    }

    triggerHitFeedback() {
      this.hitFlash = 1;
    }

    getHp() {
      return this.hp;
    }

    getMaxHp() {
      return this.maxHp;
    }

    getHealthRatio() {
      return this.maxHp > 0 ? Math.max(0, Math.min(1, this.hp / this.maxHp)) : 0;
    }

    isInvulnerable() {
      return this.invulnTimer > 0;
    }

    /**
     * Applies damage to the player unless dead or temporarily invulnerable.
     * Grants brief invulnerability and triggers damage feedback upon hit.
     */
    takeDamage(amount) {
      if (!this.isAlive || this.isInvulnerable() || amount <= 0) {
        return {
          applied: false,
          damage: 0,
          hp: this.hp,
          maxHp: this.maxHp,
          isAlive: this.isAlive,
        };
      }

      const appliedDamage = Math.max(1, Math.round(amount));
      this.hp = Math.max(0, this.hp - appliedDamage);
      this.hitFlash = 1;
      this.invulnTimer = CONFIG.player.invulnDuration;

      if (this.hp <= 0) {
        this.isAlive = false;
        this.shieldActive = false;
      }

      return {
        applied: true,
        damage: appliedDamage,
        hp: this.hp,
        maxHp: this.maxHp,
        isAlive: this.isAlive,
      };
    }

    isShieldActive() {
      return this.shieldActive;
    }

    getEnergy() {
      return this.energy;
    }

    getMaxEnergy() {
      return this.maxEnergy;
    }

    getEnergyRatio() {
      return this.maxEnergy > 0 ? Math.max(0, Math.min(1, this.energy / this.maxEnergy)) : 0;
    }

    isEnergyFull() {
      return this.energy >= this.maxEnergy;
    }

    getAbsorbedCount() {
      return this.absorbedCount;
    }

    /**
     * Releases all currently stored energy orbs and returns their world launch
     * positions. Returns null if storage is empty (prevents empty release).
     */
    releaseAllEnergy() {
      if (this.energy <= 0) return null;

      const count = this.energy;
      const charge = this.getEnergyRatio();
      const baseOrbit = CONFIG.player.orbOrbitRadius + charge * 4;
      const isOvercharged = this.isEnergyFull();
      const launchOrigins = [];

      for (let i = 0; i < count; i += 1) {
        const phase = this.orbAngle + (i * Math.PI * 2) / count;
        launchOrigins.push({
          x: this.x + Math.cos(phase) * baseOrbit,
          y: this.y + Math.sin(phase) * baseOrbit,
          phase,
          isGold: isOvercharged && i % 2 === 1,
        });
      }

      this.energy = 0;
      this.orbScales.length = 0;
      this.absorbFlash = 0.85;

      return {
        count,
        isOvercharged,
        launchOrigins,
        energy: this.energy,
        maxEnergy: this.maxEnergy,
        absorbedCount: this.absorbedCount,
      };
    }

    /**
     * Checks whether a projectile circle intersects the active absorption shield.
     * Strictly returns false when the shield is inactive.
     */
    isInAbsorbRange(cx, cy, cr) {
      if (!this.shieldActive) return false;
      const dx = this.x - cx;
      const dy = this.y - cy;
      const combined = this.shieldRadius + cr;
      return dx * dx + dy * dy <= combined * combined;
    }

    /**
     * Tracks every absorbed projectile and stores energy up to maxEnergy.
     * Prevents energy from exceeding the maximum storage capacity.
     */
    absorbProjectile(projectile) {
      this.absorbedCount += 1;

      if (this.energy < this.maxEnergy) {
        this.energy += 1;
        this.orbScales.push(0.1);
        this.absorbFlash = 1;
        this.siphons.push({
          startX: projectile.x,
          startY: projectile.y,
          life: 0.24,
          maxLife: 0.24,
          size: Math.max(4, projectile.radius * 0.9),
          colorRgb: [...projectile.secondaryRgb],
        });

        return {
          stored: true,
          energy: this.energy,
          maxEnergy: this.maxEnergy,
          absorbedCount: this.absorbedCount,
          isFull: this.energy >= this.maxEnergy,
        };
      }

      // Already at maximum storage capacity — deflect energy without exceeding cap.
      this.fullFlash = 1;
      return {
        stored: false,
        energy: this.energy,
        maxEnergy: this.maxEnergy,
        absorbedCount: this.absorbedCount,
        isFull: true,
      };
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
      this.hitFlash = 0;
      this.hp = this.maxHp;
      this.isAlive = true;
      this.invulnTimer = 0;
      this.energy = 0;
      this.absorbedCount = 0;
      this.orbAngle = 0;
      this.orbScales.length = 0;
      this.fullFlash = 0;
      this.shieldActive = false;
      this.shieldBlend = 0;
      this.shieldStamina = 1;
      this.shieldMinTimer = 0;
      this.absorbFlash = 0;
      this.siphons.length = 0;
      this.trail.length = 0;
      this.clampToArena(metrics);
      this.isInitialized = true;
    }

    clampToArena(metrics) {
      clampCircleToArena(this, CONFIG.player.wallMargin, metrics);
    }

    update(dt, inputVector, metrics, isAbsorbHeld = false) {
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

      // Ring spins gently while idle and faster with movement and stored energy.
      const chargeRatio = this.getEnergyRatio();
      this.ringAngle += dt * (0.65 + this.moveBlend * 2.0 + chargeRatio * 1.65);

      // Orbiting energy orbs accelerate smoothly as stored energy increases.
      this.orbAngle += dt * (1.35 + chargeRatio * 2.15);
      while (this.orbScales.length < this.energy) {
        this.orbScales.push(0.1);
      }
      if (this.orbScales.length > this.energy) {
        this.orbScales.length = this.energy;
      }
      for (let i = 0; i < this.orbScales.length; i += 1) {
        this.orbScales[i] = lerp(this.orbScales[i], 1, Math.min(1, dt * 11));
      }

      if (this.fullFlash > 0) {
        this.fullFlash = Math.max(0, this.fullFlash - dt * 3.4);
      }

      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 4.2);
      }
      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      }

      this.updateShield(dt, isAbsorbHeld);
      this.updateTrail(dt, speed);
    }

    updateShield(dt, isAbsorbHeld) {
      const cfg = CONFIG.player;

      if (this.shieldMinTimer > 0) {
        this.shieldMinTimer = Math.max(0, this.shieldMinTimer - dt);
      }

      if (!this.shieldActive) {
        if (isAbsorbHeld && this.shieldStamina >= cfg.shieldMinStartStamina) {
          this.shieldActive = true;
          this.shieldMinTimer = cfg.shieldMinActiveTime;
        } else {
          this.shieldStamina = Math.min(1, this.shieldStamina + cfg.shieldRechargeRate * dt);
        }
      } else {
        this.shieldStamina = Math.max(0, this.shieldStamina - cfg.shieldDrainRate * dt);
        const exhausted = this.shieldStamina <= 0;
        const releasedAfterMin = !isAbsorbHeld && this.shieldMinTimer <= 0;
        if (exhausted || releasedAfterMin) {
          this.shieldActive = false;
        }
      }

      const targetBlend = this.shieldActive ? 1 : 0;
      this.shieldBlend = lerp(this.shieldBlend, targetBlend, Math.min(1, dt * (this.shieldActive ? 18 : 11)));

      if (this.absorbFlash > 0) {
        this.absorbFlash = Math.max(0, this.absorbFlash - dt * 3.8);
      }

      for (let i = this.siphons.length - 1; i >= 0; i -= 1) {
        const s = this.siphons[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.siphons.splice(i, 1);
        }
      }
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
      const charge = this.getEnergyRatio();
      ctx.save();
      const shadowScale = 1 - hoverOffset * 0.02 + this.moveBlend * 0.06 + charge * 0.25;
      const shadowGrad = ctx.createRadialGradient(
        this.x,
        this.y + 10,
        2,
        this.x,
        this.y + 10,
        this.radius * 1.35 * shadowScale
      );
      shadowGrad.addColorStop(0, rgba(this.primaryRgb, 0.24 + charge * 0.18));
      shadowGrad.addColorStop(0.55, rgba(this.primaryRgb, 0.08 + charge * 0.09));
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

      // 2b. Rising energy aura around the player scaling with stored energy.
      if (charge > 0) {
        const auraPulse = 0.88 + 0.12 * Math.sin(this.animTime * (4 + charge * 6));
        const auraRadius = this.radius * (1.45 + charge * 0.95) * auraPulse;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const auraGrad = ctx.createRadialGradient(
          this.x,
          this.y,
          this.radius * 0.2,
          this.x,
          this.y,
          auraRadius
        );
        auraGrad.addColorStop(0, rgba(this.primaryRgb, (0.08 + charge * 0.22) * auraPulse));
        auraGrad.addColorStop(0.55, rgba(this.secondaryRgb, (0.04 + charge * 0.11) * auraPulse));
        auraGrad.addColorStop(1, rgba(this.primaryRgb, 0));
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, auraRadius, 0, Math.PI * 2);
        ctx.fill();

        // Subtle gold overdrive ring when storage is completely full.
        if (this.isEnergyFull()) {
          ctx.strokeStyle = rgba([253, 224, 71], 0.34 + 0.18 * Math.sin(this.animTime * 8));
          ctx.lineWidth = 1.6;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.arc(this.x, this.y, this.radius + 13, -this.ringAngle * 0.8, -this.ringAngle * 0.8 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // 3. Subtle rotating absorption containment ring (aligned accurately with collider).
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.ringAngle);
      ctx.strokeStyle = rgba(this.primaryRgb, 0.26 + this.moveBlend * 0.2 + charge * 0.32);
      ctx.lineWidth = 1.4 + charge * 0.7;
      for (let i = 0; i < 3; i += 1) {
        const start = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 7, start, start + 0.75 + charge * 0.35);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Robotic chassis sprite with smooth banking tilt, pitch squash, and invulnerability blink.
      const invulnActive = this.invulnTimer > 0;
      const blinkAlpha = invulnActive ? (Math.sin(this.animTime * 36) > 0 ? 1 : 0.36) : 1;

      ctx.save();
      ctx.globalAlpha = blinkAlpha;
      ctx.translate(drawX, drawY);
      ctx.rotate(this.tilt);
      ctx.scale(1 - Math.abs(this.pitch) * 0.28, 1 + this.pitch * 0.45);

      this.drawThrusters(ctx, corePulse);
      this.drawArmorWings(ctx);
      this.drawTorso(ctx, corePulse);
      this.drawHeadVisor(ctx, corePulse);

      ctx.restore();

      // Temporary invulnerability phase halo after taking damage.
      if (invulnActive) {
        const invulnRatio = Math.min(1, this.invulnTimer / CONFIG.player.invulnDuration);
        ctx.save();
        ctx.strokeStyle = rgba([253, 224, 71], 0.35 + invulnRatio * 0.4);
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + 11, -this.animTime * 3.5, -this.animTime * 3.5 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 4b. Glowing orbiting energy orbs representing stored energy.
      this.drawEnergyOrbs(ctx, charge);

      // 4c. Glowing energy absorption shield & inward siphon streaks.
      this.drawAbsorptionShield(ctx, corePulse, charge);
      this.drawEnergySiphons(ctx);

      // Brief impact feedback ripple when struck by an enemy projectile.
      if (this.hitFlash > 0) {
        ctx.save();
        const rippleR = this.radius + 4 + (1 - this.hitFlash) * 20;
        ctx.strokeStyle = rgba([251, 113, 133], this.hitFlash * 0.85);
        ctx.lineWidth = 2.4 * this.hitFlash;
        ctx.beginPath();
        ctx.arc(this.x, this.y, rippleR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = rgba([255, 241, 242], this.hitFlash * 0.25);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 0.96, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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

    drawEnergyOrbs(ctx, charge) {
      if (this.energy <= 0) return;

      const count = this.energy;
      const isFull = this.isEnergyFull();
      const baseOrbit = CONFIG.player.orbOrbitRadius + charge * 4;
      const trailArc = 0.28 + charge * 0.36;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Faint circular orbital guide ring that intensifies with stored energy.
      ctx.strokeStyle = rgba(isFull ? [253, 224, 71] : this.primaryRgb, 0.1 + charge * 0.18);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.x, this.y, baseOrbit, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < count; i += 1) {
        const scale = this.orbScales[i] !== undefined ? this.orbScales[i] : 1;
        const phase = this.orbAngle + (i * Math.PI * 2) / count;
        const orbitR = baseOrbit + Math.sin(this.animTime * 4.2 + i * 1.4) * 2.2;

        const ox = this.x + Math.cos(phase) * orbitR;
        const oy = this.y + Math.sin(phase) * orbitR;
        const orbSize = (3.4 + charge * 1.6) * scale;
        const orbColor = isFull && i % 2 === 1 ? [253, 224, 71] : this.primaryRgb;

        // Short glowing comet wake arc behind each orbiting orb.
        ctx.strokeStyle = rgba(orbColor, (0.28 + charge * 0.28) * scale);
        ctx.lineWidth = (1.6 + charge * 0.9) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(this.x, this.y, orbitR, phase - trailArc, phase);
        ctx.stroke();

        // Outer neon halo.
        const haloR = orbSize * (2.6 + charge * 0.9);
        const halo = ctx.createRadialGradient(ox, oy, 0.4, ox, oy, haloR);
        halo.addColorStop(0, rgba(orbColor, 0.72 + charge * 0.22));
        halo.addColorStop(0.45, rgba(this.secondaryRgb, 0.26 + charge * 0.18));
        halo.addColorStop(1, rgba(orbColor, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(ox, oy, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Crisp luminous orb core.
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(ox, oy, orbSize * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawAbsorptionShield(ctx, corePulse, charge = 0) {
      if (this.shieldBlend <= 0.01) return;

      const b = this.shieldBlend;
      const flash = Math.max(this.absorbFlash, this.fullFlash * 0.75);
      const isFull = this.isEnergyFull();
      const radius = this.shieldRadius * (0.72 + 0.28 * b) + flash * 5 + charge * 2.5;
      const shimmer = 0.85 + 0.15 * Math.sin(this.animTime * (14 + charge * 6));

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.globalCompositeOperation = 'lighter';

      // Translucent radial energy dome field.
      const domeGrad = ctx.createRadialGradient(0, 0, this.radius * 0.35, 0, 0, radius);
      domeGrad.addColorStop(0, rgba(this.primaryRgb, (0.04 + flash * 0.22) * b));
      domeGrad.addColorStop(0.68, rgba(this.primaryRgb, (0.14 + flash * 0.2) * b));
      domeGrad.addColorStop(1, rgba(this.secondaryRgb, (0.42 + flash * 0.38) * b));
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      // Inward pulsing absorption ripple ring.
      const ripplePhase = (this.animTime * 2.6) % 1;
      const rippleR = radius * (1 - ripplePhase * 0.62);
      const rippleAlpha = Math.sin(ripplePhase * Math.PI) * 0.42 * b;
      ctx.strokeStyle = rgba([224, 242, 254], rippleAlpha);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, rippleR, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating hexagonal inner lattice arcs for sci-fi texture.
      ctx.save();
      ctx.rotate(this.animTime * 1.4);
      ctx.strokeStyle = rgba(this.primaryRgb, (0.38 + flash * 0.35) * b);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI * 2) / 6;
        const rInner = radius * 0.86;
        const px = Math.cos(a) * rInner;
        const py = Math.sin(a) * rInner;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Main glowing perimeter barrier.
      const barrierColor = isFull && this.fullFlash > 0.1 ? [253, 224, 71] : this.primaryRgb;
      ctx.shadowColor = rgba(barrierColor, 0.95);
      ctx.shadowBlur = 16 + flash * 16 + charge * 10;
      ctx.strokeStyle = rgba([224, 242, 254], (0.68 + flash * 0.3 + charge * 0.12) * b * shimmer);
      ctx.lineWidth = 2.2 + flash * 1.8 + charge * 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Counter-rotating energized outer brackets.
      const outerRot = -this.animTime * 2.4;
      ctx.strokeStyle = rgba(this.secondaryRgb, 0.82 * b * corePulse);
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i += 1) {
        const start = outerRot + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 4.5, start, start + 0.58);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      // Subtle shield stamina gauge wrapping around the outer rim.
      if (this.shieldStamina < 0.995) {
        const arcSpan = Math.PI * 2 * this.shieldStamina;
        const startAngle = -Math.PI * 0.5;
        ctx.strokeStyle = rgba(
          this.shieldStamina > 0.25 ? this.primaryRgb : [251, 146, 60],
          0.72 * b
        );
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 9, startAngle, startAngle + arcSpan);
        ctx.stroke();
      }

      // Flash bloom at center core upon absorption.
      if (flash > 0) {
        const coreBloom = ctx.createRadialGradient(0, 0, 1, 0, 0, this.radius * 1.45);
        coreBloom.addColorStop(0, rgba([255, 255, 255], flash * 0.72));
        coreBloom.addColorStop(0.5, rgba(this.primaryRgb, flash * 0.4));
        coreBloom.addColorStop(1, rgba(this.primaryRgb, 0));
        ctx.fillStyle = coreBloom;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawEnergySiphons(ctx) {
      if (this.siphons.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (let i = 0; i < this.siphons.length; i += 1) {
        const s = this.siphons[i];
        const t = 1 - Math.max(0, s.life / s.maxLife);
        const eased = t * t * (3 - 2 * t);
        const headX = lerp(s.startX, this.x, eased);
        const headY = lerp(s.startY, this.y, eased);
        const alpha = 1 - t * 0.85;

        // Glowing beam pulling into the player core.
        const grad = ctx.createLinearGradient(s.startX, s.startY, this.x, this.y);
        grad.addColorStop(0, rgba(s.colorRgb, 0));
        grad.addColorStop(0.6, rgba(this.primaryRgb, alpha * 0.85));
        grad.addColorStop(1, rgba([240, 249, 255], alpha));

        ctx.strokeStyle = grad;
        ctx.lineWidth = 3.2 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(s.startX, s.startY);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        // Traveling absorbed energy orb.
        ctx.fillStyle = rgba([240, 249, 255], alpha);
        ctx.beginPath();
        ctx.arc(headX, headY, s.size * (1 - t * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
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
   * Hostile enemy unit with distinct silhouette/palette, smooth facing toward the
   * player, simple archetype movement, health tracking, and hover/attack animations.
   * Local sprite geometry points along +X (angle = 0) so rotation tracks accurately.
   */
  class Enemy {
    constructor(typeKey, anchorRx, anchorRy, spawnIndex, metrics) {
      const spec = ENEMY_TYPES[typeKey] || ENEMY_TYPES.drone;
      this.spec = spec;
      this.type = spec.id;
      this.radius = spec.radius;

      // Normalized anchor slot lets enemies scale naturally on viewport resize.
      this.anchorRx = anchorRx;
      this.anchorRy = anchorRy;
      this.anchorX = metrics.frameX + metrics.frameWidth * anchorRx;
      this.anchorY = metrics.frameY + metrics.frameHeight * anchorRy;

      this.x = this.anchorX;
      this.y = this.anchorY;
      this.vx = 0;
      this.vy = 0;
      this.angle = Math.PI * 0.5; // Initial downward gaze before tracking player.

      // Health state.
      this.maxHp = spec.maxHp;
      this.hp = spec.maxHp;
      this.isAlive = true;

      // Animation timers (staggered per unit so squads never move in lockstep).
      this.animTime = 0;
      this.animPhase = spawnIndex * 1.37;
      this.spawnProgress = 0;
      this.spawnDelay = spawnIndex * 0.08;
      this.hitFlash = 0;
      this.recoil = 0;

      // Weapon cooldown, telegraph charge & per-level tuning multipliers.
      this.fireRateScale = 1;
      this.projectileSpeedScale = 1;
      this.projectileMaxBounces = spec.weapon.maxBounces;
      this.chargeTimeScale = 1;
      this.fireTimer = spec.weapon.fireCooldown * (0.55 + spawnIndex * 0.22);
      this.chargeProgress = 0;
    }

    setFireRateScale(scale) {
      this.fireRateScale = scale;
      this.fireTimer = Math.min(this.fireTimer, this.spec.weapon.fireCooldown * scale * 0.95);
    }

    setLevelCombatProfile({ fireRateScale = 1, projectileSpeedScale = 1, maxBounces = null, chargeTimeScale = 1 }) {
      this.fireRateScale = fireRateScale;
      this.projectileSpeedScale = projectileSpeedScale;
      this.chargeTimeScale = chargeTimeScale;
      if (typeof maxBounces === 'number') {
        this.projectileMaxBounces = maxBounces;
      }
      this.fireTimer = this.spec.weapon.fireCooldown * fireRateScale * (0.45 + this.animPhase * 0.16);
    }

    setAnchorFromMetrics(metrics) {
      this.anchorX = metrics.frameX + metrics.frameWidth * this.anchorRx;
      this.anchorY = metrics.frameY + metrics.frameHeight * this.anchorRy;
      clampCircleToArena(this, CONFIG.enemies.wallMargin, metrics);
    }

    takeDamage(amount) {
      if (!this.isAlive || amount <= 0) return false;
      this.hp = Math.max(0, this.hp - amount);
      this.hitFlash = 1;
      this.recoil = Math.min(8, this.recoil + 5);
      if (this.hp <= 0) {
        this.isAlive = false;
      }
      return true;
    }

    getHealthRatio() {
      return this.maxHp > 0 ? Math.max(0, Math.min(1, this.hp / this.maxHp)) : 0;
    }

    getCollider() {
      return {
        type: 'circle',
        x: this.x,
        y: this.y,
        radius: this.radius,
      };
    }

    intersectsCircle(cx, cy, cr) {
      const dx = this.x - cx;
      const dy = this.y - cy;
      const combined = this.radius + cr;
      return dx * dx + dy * dy <= combined * combined;
    }

    intersectsRect(rx, ry, rw, rh) {
      const closestX = Math.max(rx, Math.min(this.x, rx + rw));
      const closestY = Math.max(ry, Math.min(this.y, ry + rh));
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      return dx * dx + dy * dy <= this.radius * this.radius;
    }

    distanceTo(px, py) {
      return Math.hypot(this.x - px, this.y - py);
    }

    update(dt, player, neighbors, metrics, projectileManager) {
      if (!this.isAlive) return;

      this.animTime += dt;

      if (this.spawnDelay > 0) {
        this.spawnDelay = Math.max(0, this.spawnDelay - dt);
      } else if (this.spawnProgress < 1) {
        this.spawnProgress = Math.min(1, this.spawnProgress + dt / CONFIG.enemies.spawnDuration);
      }

      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 5.2);
      }
      if (this.recoil > 0) {
        this.recoil = lerp(this.recoil, 0, Math.min(1, dt * 12));
      }

      // 1. Compute target patrol position around the enemy's anchor slot.
      const t = this.animTime + this.animPhase;
      let targetX = this.anchorX;
      let targetY = this.anchorY;

      if (this.type === 'warden') {
        targetX += Math.sin(t * 0.62) * Math.min(90, metrics.frameWidth * 0.1);
        targetY += Math.cos(t * 0.45) * 16;
      } else if (this.type === 'viper') {
        targetX += Math.sin(t * 1.65) * Math.min(82, metrics.frameWidth * 0.11);
        targetY += Math.sin(t * 3.3) * 28;
      } else {
        targetX += Math.cos(t * 1.05) * Math.min(68, metrics.frameWidth * 0.085);
        targetY += Math.sin(t * 1.4) * 26;
      }

      // Mild steering toward the patrol target.
      let steerX = (targetX - this.x) * 2.4;
      let steerY = (targetY - this.y) * 2.4;

      // 2. Keep a respectful stand-off distance from the player.
      if (player) {
        const dxP = this.x - player.x;
        const dyP = this.y - player.y;
        const distP = Math.hypot(dxP, dyP) || 0.001;
        const minStandOff = CONFIG.enemies.preferredMinDistance + this.radius;
        if (distP < minStandOff) {
          const pushStrength = ((minStandOff - distP) / minStandOff) * this.spec.moveSpeed * 1.6;
          steerX += (dxP / distP) * pushStrength;
          steerY += (dyP / distP) * pushStrength;
        }
      }

      // 3. Soft separation force so enemies never stack on top of each other.
      for (let i = 0; i < neighbors.length; i += 1) {
        const other = neighbors[i];
        if (other === this || !other.isAlive) continue;
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minSep = this.radius + other.radius + CONFIG.enemies.separationPadding;
        if (dist < minSep) {
          const force = ((minSep - dist) / minSep) * 140;
          steerX += (dx / dist) * force;
          steerY += (dy / dist) * force;
        }
      }

      // Clamp steering speed cleanly.
      const steerLen = Math.hypot(steerX, steerY);
      if (steerLen > this.spec.moveSpeed) {
        steerX = (steerX / steerLen) * this.spec.moveSpeed;
        steerY = (steerY / steerLen) * this.spec.moveSpeed;
      }

      const velLerp = Math.min(1, dt * 5);
      this.vx = lerp(this.vx, steerX, velLerp);
      this.vy = lerp(this.vy, steerY, velLerp);

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      clampCircleToArena(this, CONFIG.enemies.wallMargin, metrics);

      // 4. Smoothly rotate to face the player.
      if (player) {
        const targetAngle = Math.atan2(player.y - this.y, player.x - this.x);
        this.angle = lerpAngle(this.angle, targetAngle, Math.min(1, dt * this.spec.turnSpeed));
      }

      // 5. Weapon charging telegraph & firing toward the player.
      if (player && projectileManager && this.spawnProgress >= 1) {
        const w = this.spec.weapon;
        const chargeTime = w.chargeTime * this.chargeTimeScale;
        this.fireTimer -= dt;

        if (this.fireTimer <= chargeTime && this.fireTimer > 0) {
          this.chargeProgress = 1 - this.fireTimer / chargeTime;
        } else if (this.fireTimer <= 0) {
          this.fireAtPlayer(player, projectileManager);
          const jitter = 0.88 + Math.random() * 0.24;
          this.fireTimer = w.fireCooldown * this.fireRateScale * jitter;
          this.chargeProgress = 0;
        } else {
          this.chargeProgress = 0;
        }
      } else {
        this.chargeProgress = 0;
      }
    }

    fireAtPlayer(player, projectileManager) {
      const w = this.spec.weapon;
      const baseAngle = Math.atan2(player.y - this.y, player.x - this.x);
      const cosA = Math.cos(this.angle);
      const sinA = Math.sin(this.angle);

      for (let i = 0; i < w.burstCount; i += 1) {
        const spreadOffset =
          w.burstCount === 1
            ? 0
            : ((i / (w.burstCount - 1)) - 0.5) * 2 * w.spreadAngle;
        const shotAngle = baseAngle + spreadOffset;
        const dirX = Math.cos(shotAngle);
        const dirY = Math.sin(shotAngle);

        let muzzleX = this.x + cosA * w.muzzleOffset;
        let muzzleY = this.y + sinA * w.muzzleOffset;

        // Offset twin barrels laterally for the heavy bastion unit.
        if (this.type === 'warden' && w.burstCount === 2) {
          const lateral = i === 0 ? -12 : 12;
          muzzleX += -sinA * lateral;
          muzzleY += cosA * lateral;
        }

        projectileManager.spawn({
          x: muzzleX,
          y: muzzleY,
          dirX,
          dirY,
          speed: w.projectileSpeed * this.projectileSpeedScale,
          radius: w.projectileRadius,
          damage: w.damage,
          maxBounces: this.projectileMaxBounces,
          lifetime: w.lifetime,
          ownerType: this.type,
          primaryRgb: this.spec.primaryRgb,
          secondaryRgb: this.spec.secondaryRgb,
        });
      }

      this.recoil = Math.min(7, this.recoil + (this.type === 'warden' ? 5.5 : 3.5));
    }

    render(ctx) {
      if (!this.isAlive || this.spawnProgress <= 0) return;

      // Smooth ease-out materialization scale-in.
      const ease = 1 - Math.pow(1 - this.spawnProgress, 3);
      const bob = Math.sin((this.animTime + this.animPhase) * 3.2) * 2.5;
      const pulse = 0.72 + 0.28 * Math.sin((this.animTime + this.animPhase) * 4.5);

      const drawX = this.x - Math.cos(this.angle) * this.recoil;
      const drawY = this.y + bob - Math.sin(this.angle) * this.recoil;

      // Spawn-in expanding hazard lock ring.
      if (this.spawnProgress < 1) {
        ctx.save();
        const ringR = this.radius * (2.1 - ease * 0.9);
        ctx.strokeStyle = rgba(this.spec.primaryRgb, (1 - this.spawnProgress) * 0.75);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(this.x, this.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft hostile under-glow separating enemies visually from the cool arena floor.
      ctx.save();
      const glowGrad = ctx.createRadialGradient(
        drawX,
        drawY,
        2,
        drawX,
        drawY,
        this.radius * 1.95 * ease
      );
      glowGrad.addColorStop(0, rgba(this.spec.primaryRgb, 0.24 * pulse));
      glowGrad.addColorStop(0.55, rgba(this.spec.secondaryRgb, 0.08));
      glowGrad.addColorStop(1, rgba(this.spec.primaryRgb, 0));
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(drawX, drawY, this.radius * 1.95 * ease, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rotated enemy chassis pointing straight at the player.
      ctx.save();
      ctx.translate(drawX, drawY);
      ctx.rotate(this.angle);
      ctx.scale(ease, ease);

      if (this.type === 'warden') {
        this.drawWardenSprite(ctx, pulse);
      } else if (this.type === 'viper') {
        this.drawViperSprite(ctx, pulse);
      } else {
        this.drawDroneSprite(ctx, pulse);
      }

      // Crisp muzzle charge telegraph right before launching a projectile.
      if (this.chargeProgress > 0) {
        this.drawMuzzleCharge(ctx);
      }

      // Crisp white-crimson flash overlay on damage.
      if (this.hitFlash > 0) {
        ctx.fillStyle = rgba([255, 241, 242], this.hitFlash * 0.55);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius * 0.92, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Upright compact health bar floating above the enemy.
      this.drawHealthBar(ctx, this.x, this.y + bob - this.spec.barOffsetY, ease);

      // Optional hitbox debug ring.
      if (CONFIG.enemies.showHitbox) {
        ctx.save();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    drawMuzzleCharge(ctx) {
      const c = this.chargeProgress;
      const w = this.spec.weapon;
      const offsets = this.type === 'warden' ? [-12, 12] : [0];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < offsets.length; i += 1) {
        const mx = w.muzzleOffset;
        const my = offsets[i];
        const r = (3.5 + c * 7.5);
        const grad = ctx.createRadialGradient(mx, my, 0.5, mx, my, r);
        grad.addColorStop(0, rgba([255, 251, 235], 0.92 * c));
        grad.addColorStop(0.45, rgba(this.spec.primaryRgb, 0.72 * c));
        grad.addColorStop(1, rgba(this.spec.secondaryRgb, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawEnemyExhaust(ctx, x, halfWidth, length, pulse) {
      const flicker = 0.8 + 0.35 * Math.sin(this.animTime * 26 + this.animPhase);
      const flameLen = length * flicker;
      const grad = ctx.createLinearGradient(x, 0, x - flameLen, 0);
      grad.addColorStop(0, rgba([254, 243, 199], 0.88 * pulse));
      grad.addColorStop(0.4, rgba(this.spec.primaryRgb, 0.78));
      grad.addColorStop(1, rgba(this.spec.secondaryRgb, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, -halfWidth);
      ctx.lineTo(x, halfWidth);
      ctx.lineTo(x - flameLen, 0);
      ctx.closePath();
      ctx.fill();
    }

    drawDroneSprite(ctx, pulse) {
      const s = this.spec;
      const bladeFlare = Math.sin((this.animTime + this.animPhase) * 4.2) * 1.6;

      this.drawEnemyExhaust(ctx, -13, 4.5, 13, pulse);

      // Swept jagged interceptor blades.
      const hullGrad = ctx.createLinearGradient(-14, -18, 18, 18);
      hullGrad.addColorStop(0, s.hullTop);
      hullGrad.addColorStop(1, s.hullBottom);

      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = rgba(s.primaryRgb, 0.92);
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(19, 0); // sharp forward nose pointing toward player (+X)
      ctx.lineTo(4, -7);
      ctx.lineTo(-10, -17 - bladeFlare);
      ctx.lineTo(-15, -10 - bladeFlare * 0.5);
      ctx.lineTo(-9, -4);
      ctx.lineTo(-13, 0);
      ctx.lineTo(-9, 4);
      ctx.lineTo(-15, 10 + bladeFlare * 0.5);
      ctx.lineTo(-10, 17 + bladeFlare);
      ctx.lineTo(4, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner crimson armor spine lines.
      ctx.strokeStyle = rgba(s.secondaryRgb, 0.72);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -11 - bladeFlare * 0.5);
      ctx.lineTo(8, -2);
      ctx.moveTo(-4, 11 + bladeFlare * 0.5);
      ctx.lineTo(8, 2);
      ctx.stroke();

      // Glowing aggressive forward cyclops sensor eye.
      ctx.save();
      ctx.shadowColor = rgba(s.primaryRgb, 0.95);
      ctx.shadowBlur = 10 * pulse;
      ctx.fillStyle = '#1c080b';
      ctx.beginPath();
      ctx.arc(3, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();

      const eyeGrad = ctx.createRadialGradient(4.5, 0, 0.5, 3, 0, 4.8);
      eyeGrad.addColorStop(0, '#fff7ed');
      eyeGrad.addColorStop(0.5, rgba(s.secondaryRgb, 0.95));
      eyeGrad.addColorStop(1, rgba(s.primaryRgb, 0.25));
      ctx.fillStyle = eyeGrad;
      ctx.beginPath();
      ctx.arc(3.5, 0, 3.8 * (0.9 + pulse * 0.14), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawWardenSprite(ctx, pulse) {
      const s = this.spec;
      const ringRot = this.animTime * 0.85 + this.animPhase;

      this.drawEnemyExhaust(ctx, -20, 7, 12, pulse);

      // Slow rotating spiked outer hazard ring.
      ctx.save();
      ctx.rotate(ringRot);
      ctx.strokeStyle = rgba(s.secondaryRgb, 0.48);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = rgba(s.primaryRgb, 0.85);
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI * 2) / 6;
        const inner = this.radius + 1;
        const outer = this.radius + 6.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.11) * inner, Math.sin(a - 0.11) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.lineTo(Math.cos(a + 0.11) * inner, Math.sin(a + 0.11) * inner);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Dual forward heavy cannon prongs pointing along +X.
      ctx.fillStyle = '#24130d';
      ctx.strokeStyle = rgba(s.primaryRgb, 0.88);
      ctx.lineWidth = 1.4;
      const prongs = [-12, 12];
      for (let i = 0; i < prongs.length; i += 1) {
        const py = prongs[i];
        ctx.beginPath();
        ctx.moveTo(6, py - 3.5);
        ctx.lineTo(25, py - 2.2);
        ctx.lineTo(27, py);
        ctx.lineTo(25, py + 2.2);
        ctx.lineTo(6, py + 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Armored octagonal bastion body.
      const hullGrad = ctx.createLinearGradient(-20, -20, 20, 20);
      hullGrad.addColorStop(0, s.hullTop);
      hullGrad.addColorStop(0.55, '#1f0d08');
      hullGrad.addColorStop(1, s.hullBottom);

      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = rgba(s.primaryRgb, 0.95);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i * Math.PI * 2) / 8 + Math.PI / 8;
        const r = this.radius * 0.88;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin fierce angled amber optic slits.
      ctx.save();
      ctx.shadowColor = rgba(s.secondaryRgb, 0.9);
      ctx.shadowBlur = 9;
      ctx.strokeStyle = rgba([254, 240, 138], 0.95 * pulse);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -9);
      ctx.lineTo(13, -4);
      ctx.moveTo(8, 9);
      ctx.lineTo(13, 4);
      ctx.stroke();

      // Pulsing furnace core.
      const coreGrad = ctx.createRadialGradient(-2, 0, 1, -2, 0, 8.5);
      coreGrad.addColorStop(0, '#fffbeb');
      coreGrad.addColorStop(0.42, rgba(s.secondaryRgb, 0.92));
      coreGrad.addColorStop(0.75, rgba(s.primaryRgb, 0.65));
      coreGrad.addColorStop(1, rgba(s.primaryRgb, 0));
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(-2, 0, 8.5 * (0.9 + pulse * 0.14), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawViperSprite(ctx, pulse) {
      const s = this.spec;
      const fangFlex = Math.sin((this.animTime + this.animPhase) * 7.5) * 1.4;

      this.drawEnemyExhaust(ctx, -10, 3.6, 15, pulse);

      // Sleek twin-fang scissor / crescent raider silhouette.
      const hullGrad = ctx.createLinearGradient(-12, -14, 18, 14);
      hullGrad.addColorStop(0, s.hullTop);
      hullGrad.addColorStop(1, s.hullBottom);

      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = rgba(s.primaryRgb, 0.94);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(19, -5.5 - fangFlex);
      ctx.lineTo(4, -2);
      ctx.lineTo(4, 2);
      ctx.lineTo(19, 5.5 + fangFlex);
      ctx.lineTo(1, 13 + fangFlex * 0.6);
      ctx.lineTo(-14, 7);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-14, -7);
      ctx.lineTo(1, -13 - fangFlex * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Highlighted crimson fang edge accents.
      ctx.strokeStyle = rgba(s.secondaryRgb, 0.9);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(8, -8 - fangFlex * 0.4);
      ctx.lineTo(18, -5.5 - fangFlex);
      ctx.moveTo(8, 8 + fangFlex * 0.4);
      ctx.lineTo(18, 5.5 + fangFlex);
      ctx.stroke();

      // Bright core diamond node between the fangs.
      ctx.save();
      ctx.shadowColor = rgba(s.primaryRgb, 0.95);
      ctx.shadowBlur = 8 * pulse;
      ctx.fillStyle = rgba([254, 249, 195], 0.95 * pulse);
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-2, -3.6);
      ctx.lineTo(-6.5, 0);
      ctx.lineTo(-2, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawHealthBar(ctx, cx, y, alphaScale) {
      const barWidth = Math.max(30, this.radius * 1.9);
      const barHeight = 5;
      const x = cx - barWidth * 0.5;
      const ratio = this.getHealthRatio();

      ctx.save();
      ctx.globalAlpha = alphaScale;

      // Dark backing track.
      ctx.fillStyle = 'rgba(10, 6, 8, 0.8)';
      ctx.strokeStyle = rgba(this.spec.primaryRgb, 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - 1, y - 1, barWidth + 2, barHeight + 2, 2.5);
      ctx.fill();
      ctx.stroke();

      // Health fill gradient.
      if (ratio > 0) {
        const fillGrad = ctx.createLinearGradient(x, 0, x + barWidth, 0);
        fillGrad.addColorStop(0, rgba(this.spec.primaryRgb, 0.95));
        fillGrad.addColorStop(1, rgba(this.spec.secondaryRgb, 0.95));
        ctx.fillStyle = fillGrad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth * ratio, barHeight, 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /**
   * Glowing energy projectile launched by enemies. Moves along a normalized
   * direction at a constant speed, leaves a plasma trail, and ricochets cleanly
   * off the chamfered arena walls so it never leaves the arena frame.
   */
  class Projectile {
    constructor(options) {
      this.x = options.x;
      this.y = options.y;
      this.speed = options.speed;
      this.radius = options.radius;
      this.damage = options.damage;
      this.isOvercharged = Boolean(options.isOvercharged);
      this.faction = options.faction || 'enemy';
      this.ownerType = options.ownerType || 'drone';
      this.target = options.target || null;
      this.homingStrength = options.homingStrength || 0;

      this.primaryRgb = options.primaryRgb || [239, 68, 68];
      this.secondaryRgb = options.secondaryRgb || [251, 146, 60];

      this.dirX = 0;
      this.dirY = 1;
      this.vx = 0;
      this.vy = 0;
      this.angle = 0;
      this.setDirection(options.dirX, options.dirY, options.speed);

      this.age = 0;
      this.lifetime = options.lifetime || 6.5;
      this.bounces = 0;
      this.maxBounces = typeof options.maxBounces === 'number' ? options.maxBounces : 2;
      this.isAlive = true;

      this.trail = [{ x: this.x, y: this.y }];
    }

    setDirection(dx, dy, speed = this.speed) {
      const len = Math.hypot(dx, dy) || 1;
      this.dirX = dx / len;
      this.dirY = dy / len;
      this.speed = speed;
      this.vx = this.dirX * this.speed;
      this.vy = this.dirY * this.speed;
      this.angle = Math.atan2(this.dirY, this.dirX);
    }

    getCollider() {
      return {
        type: 'circle',
        x: this.x,
        y: this.y,
        radius: this.radius,
      };
    }

    intersectsCircle(cx, cy, cr) {
      const dx = this.x - cx;
      const dy = this.y - cy;
      const combined = this.radius + cr;
      return dx * dx + dy * dy <= combined * combined;
    }

    intersectsRect(rx, ry, rw, rh) {
      const closestX = Math.max(rx, Math.min(this.x, rx + rw));
      const closestY = Math.max(ry, Math.min(this.y, ry + rh));
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      return dx * dx + dy * dy <= this.radius * this.radius;
    }

    update(dt, metrics, onWallBounce, onExpire) {
      if (!this.isAlive) return;

      this.age += dt;
      if (this.age >= this.lifetime) {
        this.isAlive = false;
        if (onExpire) onExpire(this);
        return;
      }

      // Record position for the glowing plasma tail before advancing.
      this.trail.push({ x: this.x, y: this.y });
      if (this.trail.length > CONFIG.projectiles.trailLength) {
        this.trail.shift();
      }

      // Soft homing steering for player-released energy projectiles.
      if (this.homingStrength > 0 && this.target && this.target.isAlive) {
        const desiredAngle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
        const newAngle = lerpAngle(this.angle, desiredAngle, Math.min(1, dt * this.homingStrength));
        this.setDirection(Math.cos(newAngle), Math.sin(newAngle), this.speed);
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      const hitWall = this.constrainToArena(metrics);
      if (hitWall) {
        this.bounces += 1;
        if (this.bounces > this.maxBounces) {
          this.isAlive = false;
          if (onExpire) onExpire(this);
        } else if (onWallBounce) {
          onWallBounce(this, hitWall.nx, hitWall.ny);
        }
      }
    }

    /**
     * Reflects velocity cleanly off all four straight walls and the four
     * 45-degree chamfered corners so projectiles stay strictly inside the arena.
     */
    constrainToArena(metrics) {
      if (!metrics) return null;

      const pad = this.radius + CONFIG.projectiles.wallMargin;
      const minX = metrics.frameX + pad;
      const maxX = metrics.frameX + metrics.frameWidth - pad;
      const minY = metrics.frameY + pad;
      const maxY = metrics.frameY + metrics.frameHeight - pad;

      let bounced = null;

      if (this.x < minX) {
        this.x = minX;
        if (this.vx < 0) {
          this.vx = -this.vx;
          bounced = { nx: 1, ny: 0 };
        }
      } else if (this.x > maxX) {
        this.x = maxX;
        if (this.vx > 0) {
          this.vx = -this.vx;
          bounced = { nx: -1, ny: 0 };
        }
      }

      if (this.y < minY) {
        this.y = minY;
        if (this.vy < 0) {
          this.vy = -this.vy;
          bounced = { nx: 0, ny: 1 };
        }
      } else if (this.y > maxY) {
        this.y = maxY;
        if (this.vy > 0) {
          this.vy = -this.vy;
          bounced = { nx: 0, ny: -1 };
        }
      }

      // Check the four 45-degree chamfered corners.
      const chamfer = Math.min(
        CONFIG.arena.chamferSize,
        metrics.frameWidth * 0.25,
        metrics.frameHeight * 0.25
      );
      const offsetLimit = chamfer + pad * Math.SQRT2;
      const right = metrics.frameX + metrics.frameWidth;
      const bottom = metrics.frameY + metrics.frameHeight;

      const corners = [
        { ox: this.x - metrics.frameX, oy: this.y - metrics.frameY, nx: 1, ny: 1 },
        { ox: right - this.x, oy: this.y - metrics.frameY, nx: -1, ny: 1 },
        { ox: right - this.x, oy: bottom - this.y, nx: -1, ny: -1 },
        { ox: this.x - metrics.frameX, oy: bottom - this.y, nx: 1, ny: -1 },
      ];

      for (let i = 0; i < corners.length; i += 1) {
        const corner = corners[i];
        const sum = corner.ox + corner.oy;
        if (sum < offsetLimit) {
          const push = (offsetLimit - sum) * 0.5;
          this.x += corner.nx * push;
          this.y += corner.ny * push;

          const unx = corner.nx * Math.SQRT1_2;
          const uny = corner.ny * Math.SQRT1_2;
          const dot = this.vx * unx + this.vy * uny;
          if (dot < 0) {
            this.vx -= 2 * dot * unx;
            this.vy -= 2 * dot * uny;
            bounced = { nx: unx, ny: uny };
          }
        }
      }

      if (bounced) {
        this.setDirection(this.vx, this.vy, this.speed);
      }

      return bounced;
    }

    render(ctx) {
      if (!this.isAlive) return;

      const remaining = this.lifetime - this.age;
      const fadeOut = remaining < 0.55 ? Math.max(0, remaining / 0.55) : 1;
      const pulse = 0.86 + 0.14 * Math.sin(this.age * 24);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fadeOut;

      // 1. Luminous energy ribbon trail.
      if (this.trail.length >= 2) {
        ctx.lineCap = 'round';
        for (let i = 1; i < this.trail.length; i += 1) {
          const prev = this.trail[i - 1];
          const curr = this.trail[i];
          const t = i / this.trail.length;
          ctx.strokeStyle = rgba(this.primaryRgb, t * 0.52);
          ctx.lineWidth = this.radius * 1.55 * t;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        // Connect last trail sample smoothly to live head position.
        const last = this.trail[this.trail.length - 1];
        ctx.strokeStyle = rgba(this.secondaryRgb, 0.65);
        ctx.lineWidth = this.radius * 1.4;
        ctx.beginPath();
        ctx.moveTo(last.x, last.y);
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
      }

      // 2. Outer plasma halo.
      const haloRadius = this.radius * 3.1 * pulse;
      const haloGrad = ctx.createRadialGradient(this.x, this.y, 0.5, this.x, this.y, haloRadius);
      haloGrad.addColorStop(0, rgba(this.secondaryRgb, 0.72));
      haloGrad.addColorStop(0.42, rgba(this.primaryRgb, 0.34));
      haloGrad.addColorStop(1, rgba(this.primaryRgb, 0));
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(this.x, this.y, haloRadius, 0, Math.PI * 2);
      ctx.fill();

      // 3. Directional energy core (elongated bolt for drone/viper, orb for warden).
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);

      const stretchX = this.ownerType === 'warden' ? 1.15 : 1.55;
      const stretchY = this.ownerType === 'warden' ? 1.0 : 0.78;
      ctx.scale(stretchX, stretchY);

      ctx.fillStyle = rgba(this.primaryRgb, 0.96);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(this.radius * 0.12, 0, this.radius * 0.52 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      ctx.restore();

      // Optional debug hitbox overlay.
      if (CONFIG.projectiles.showHitbox) {
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * Manages active enemy projectiles, player collision checks, arena containment,
   * and impact/muzzle/ricochet visual effects.
   */
  class ProjectileManager {
    constructor(callbacks = {}) {
      this.callbacks = callbacks;
      this.projectiles = [];
      this.sparks = [];
      this.rings = [];
      this.popups = [];
      this.flashes = [];
    }

    spawnExplosion(x, y, primaryRgb, secondaryRgb, scale = 1) {
      // Bright radial explosion flash bloom.
      this.flashes.push({
        x,
        y,
        radius: 26 * scale,
        life: 0.22 * Math.max(0.85, scale * 0.7),
        maxLife: 0.22 * Math.max(0.85, scale * 0.7),
        colorRgb: secondaryRgb,
      });

      // Concentric shockwave rings.
      this.spawnRing(x, y, 6 * scale, 38 * scale, 0.28 + scale * 0.08, primaryRgb);
      if (scale >= 1.2) {
        this.spawnRing(x, y, 10 * scale, 58 * scale, 0.42, secondaryRgb);
      }

      // Outward glowing particle burst.
      const count = Math.round(14 * scale);
      this.spawnBurst(x, y, count, 0, 0, 2, primaryRgb, 195 * scale);
      this.spawnBurst(x, y, Math.round(8 * scale), 0, 0, 2, secondaryRgb, 145 * scale);
    }

    spawnPopup(x, y, text, colorRgb) {
      this.popups.push({
        x,
        y,
        vy: -56,
        text,
        life: 0.65,
        maxLife: 0.65,
        colorRgb,
      });
    }

    spawnImplosionBurst(x, y, targetX, targetY, count, colorRgb) {
      for (let i = 0; i < count; i += 1) {
        if (this.sparks.length >= CONFIG.projectiles.maxEffects) {
          this.sparks.shift();
        }
        const angle = Math.random() * Math.PI * 2;
        const offset = 10 + Math.random() * 14;
        const sx = x + Math.cos(angle) * offset;
        const sy = y + Math.sin(angle) * offset;
        const dx = targetX - sx;
        const dy = targetY - sy;
        const len = Math.hypot(dx, dy) || 1;
        const speed = 130 + Math.random() * 140;
        const life = 0.22 + Math.random() * 0.14;
        this.sparks.push({
          x: sx,
          y: sy,
          vx: (dx / len) * speed,
          vy: (dy / len) * speed,
          life,
          maxLife: life,
          size: 2 + Math.random() * 2,
          colorRgb,
        });
      }
    }

    spawn(options) {
      if (this.projectiles.length >= CONFIG.projectiles.maxActive) {
        this.projectiles.shift();
      }

      const projectile = new Projectile(options);
      this.projectiles.push(projectile);

      // Subtle muzzle flash ring & sparks on launch.
      this.spawnRing(options.x, options.y, options.radius * 0.9, options.radius * 3.4, 0.2, options.secondaryRgb);
      this.spawnBurst(options.x, options.y, 4, options.dirX, options.dirY, 1.0, options.primaryRgb, 110);
      return projectile;
    }

    spawnRing(x, y, startR, endR, duration, colorRgb) {
      this.rings.push({
        x,
        y,
        startR,
        endR,
        life: duration,
        maxLife: duration,
        colorRgb,
      });
    }

    spawnBurst(x, y, count, biasX, biasY, spread, colorRgb, maxSpeed) {
      for (let i = 0; i < count; i += 1) {
        if (this.sparks.length >= CONFIG.projectiles.maxEffects) {
          this.sparks.shift();
        }
        const baseAngle = biasX === 0 && biasY === 0 ? Math.random() * Math.PI * 2 : Math.atan2(biasY, biasX);
        const angle = baseAngle + (Math.random() - 0.5) * Math.PI * spread;
        const speed = 45 + Math.random() * maxSpeed;
        const life = 0.18 + Math.random() * 0.22;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life,
          maxLife: life,
          size: 1.6 + Math.random() * 2.2,
          colorRgb,
        });
      }
    }

    handleResize(metrics) {
      for (let i = 0; i < this.projectiles.length; i += 1) {
        this.projectiles[i].constrainToArena(metrics);
      }
    }

    clear() {
      this.projectiles.length = 0;
      this.sparks.length = 0;
      this.rings.length = 0;
      this.popups.length = 0;
      this.flashes.length = 0;
    }

    update(dt, player, enemies, metrics, levelId = 1) {
      const onWallBounce = (p, nx, ny) => {
        this.spawnRing(p.x, p.y, p.radius * 0.6, p.radius * 2.6, 0.22, p.secondaryRgb);
        this.spawnBurst(p.x, p.y, 5, nx, ny, 0.9, p.secondaryRgb, 130);
      };

      const onExpire = (p) => {
        this.spawnRing(p.x, p.y, p.radius * 0.8, p.radius * 3.0, 0.24, p.primaryRgb);
        this.spawnBurst(p.x, p.y, 6, 0, 0, 2, p.primaryRgb, 110);
      };

      for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
        const p = this.projectiles[i];
        p.update(dt, metrics, onWallBounce, onExpire);

        if (p.isAlive && p.faction === 'player') {
          // Player-released energy projectiles seek/damage enemies on impact.
          for (let j = 0; j < enemies.length; j += 1) {
            const enemy = enemies[j];
            if (!enemy.isAlive) continue;
            if (enemy.intersectsCircle(p.x, p.y, p.radius)) {
              p.isAlive = false;
              const dmg = calculateProjectileDamage(p, { levelId });
              enemy.takeDamage(dmg);
              this.spawnPopup(
                enemy.x,
                enemy.y - enemy.radius - 10,
                `-${dmg}`,
                p.isOvercharged ? [253, 224, 71] : p.primaryRgb
              );

              if (!enemy.isAlive) {
                this.spawnExplosion(enemy.x, enemy.y, enemy.spec.primaryRgb, [254, 240, 138], 1.65);
                if (typeof this.callbacks.onEnemyDestroyed === 'function') {
                  this.callbacks.onEnemyDestroyed(enemy);
                }
              } else {
                this.spawnExplosion(p.x, p.y, p.primaryRgb, p.secondaryRgb, 0.78);
              }
              break;
            }
          }
        } else if (
          p.isAlive &&
          p.faction === 'enemy' &&
          player &&
          player.isAlive &&
          player.isShieldActive() &&
          player.isInAbsorbRange(p.x, p.y, p.radius)
        ) {
          // Priority 1: Absorb incoming enemy projectile ONLY while shield is active.
          p.isAlive = false;
          const result = player.absorbProjectile(p);
          const effectColor = result.stored ? player.primaryRgb : [253, 224, 71];

          this.spawnRing(p.x, p.y, p.radius * 0.8, p.radius * (result.stored ? 4.8 : 3.8), 0.3, effectColor);
          if (result.stored) {
            this.spawnImplosionBurst(p.x, p.y, player.x, player.y, 9, effectColor);
            this.spawnPopup(p.x, p.y - 10, '+1', effectColor);
          } else {
            this.spawnBurst(p.x, p.y, 7, -p.dirX, -p.dirY, 1.3, effectColor, 140);
            this.spawnPopup(p.x, p.y - 10, 'MAX', effectColor);
          }

          if (typeof this.callbacks.onProjectileAbsorbed === 'function') {
            this.callbacks.onProjectileAbsorbed(p, result);
          }
        } else if (
          p.isAlive &&
          p.faction === 'enemy' &&
          player &&
          player.isAlive &&
          player.intersectsCircle(p.x, p.y, p.radius)
        ) {
          // Priority 2: Direct unshielded collision against the player robot.
          if (player.isInvulnerable()) {
            // Deflect harmlessly off the temporary invulnerability phase halo.
            p.isAlive = false;
            this.spawnRing(p.x, p.y, p.radius, p.radius * 3.0, 0.2, [253, 224, 71]);
            this.spawnBurst(p.x, p.y, 5, -p.dirX, -p.dirY, 1.0, [253, 224, 71], 120);
          } else {
            p.isAlive = false;
            const dmg = calculateProjectileDamage(p, { levelId });
            const hitResult = player.takeDamage(dmg);
            this.spawnRing(p.x, p.y, p.radius, p.radius * 4.4, 0.28, p.secondaryRgb);
            this.spawnBurst(p.x, p.y, 10, -p.dirX, -p.dirY, 1.4, p.primaryRgb, 175);
            if (hitResult.applied) {
              this.spawnPopup(player.x, player.y - player.radius - 14, `-${hitResult.damage}`, [248, 113, 113]);
              if (typeof this.callbacks.onPlayerHit === 'function') {
                this.callbacks.onPlayerHit(p, hitResult);
              }
            }
          }
        }

        if (!p.isAlive) {
          this.projectiles.splice(i, 1);
        }
      }

      // Update radial explosion flashes.
      for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
        const f = this.flashes[i];
        f.life -= dt;
        if (f.life <= 0) {
          this.flashes.splice(i, 1);
        }
      }

      // Update floating absorption energy popups.
      for (let i = this.popups.length - 1; i >= 0; i -= 1) {
        const pop = this.popups[i];
        pop.life -= dt;
        pop.y += pop.vy * dt;
        pop.vy *= Math.pow(0.25, dt);
        if (pop.life <= 0) {
          this.popups.splice(i, 1);
        }
      }

      // Update spark particles.
      for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
        const s = this.sparks[i];
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.18, dt);
        s.vy *= Math.pow(0.18, dt);
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
        }
      }

      // Update expanding shockwave rings.
      for (let i = this.rings.length - 1; i >= 0; i -= 1) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
        }
      }
    }

    render(ctx) {
      // Explosion flash blooms.
      if (this.flashes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.flashes.length; i += 1) {
          const f = this.flashes[i];
          const t = Math.max(0, f.life / f.maxLife);
          const r = f.radius * (1.25 - t * 0.4);
          const grad = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, r);
          grad.addColorStop(0, rgba([255, 255, 255], t * 0.85));
          grad.addColorStop(0.42, rgba(f.colorRgb, t * 0.6));
          grad.addColorStop(1, rgba(f.colorRgb, 0));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Shockwave rings.
      for (let i = 0; i < this.rings.length; i += 1) {
        const r = this.rings[i];
        const t = 1 - Math.max(0, r.life / r.maxLife);
        const eased = 1 - Math.pow(1 - t, 2.2);
        const radius = lerp(r.startR, r.endR, eased);
        ctx.save();
        ctx.strokeStyle = rgba(r.colorRgb, (1 - t) * 0.72);
        ctx.lineWidth = 1.8 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Glowing energy projectiles.
      for (let i = 0; i < this.projectiles.length; i += 1) {
        this.projectiles[i].render(ctx);
      }

      // Impact / ricochet / muzzle sparks.
      if (this.sparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.sparks.length; i += 1) {
          const s = this.sparks[i];
          const alpha = Math.max(0, s.life / s.maxLife);
          ctx.fillStyle = rgba(s.colorRgb, alpha * 0.92);
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating "+1" energy popups from absorbed projectiles.
      if (this.popups.length > 0) {
        ctx.save();
        ctx.font = '800 14px "Orbitron", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < this.popups.length; i += 1) {
          const pop = this.popups[i];
          const alpha = Math.max(0, pop.life / pop.maxLife);
          ctx.globalAlpha = alpha;
          ctx.shadowColor = rgba(pop.colorRgb, 0.95);
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#f0f9ff';
          ctx.fillText(pop.text, pop.x, pop.y);
        }
        ctx.restore();
      }
    }

    getProjectiles() {
      return this.projectiles;
    }
  }

  /**
   * Manages enemy wave spawning, updates, resize clamping, and rendering.
   */
  class EnemyManager {
    constructor() {
      this.enemies = [];
      this.destructions = [];
    }

    spawnForLevel(levelId, metrics) {
      this.enemies = [];
      this.destructions = [];
      if (!metrics) return;

      const formation = LEVEL_FORMATIONS[levelId] || LEVEL_FORMATIONS[1];
      const fireRateScale = LEVEL_FIRE_RATE_MULTIPLIER[levelId] || 1.0;
      const projectileSpeedScale = LEVEL_PROJECTILE_SPEED_MULTIPLIER[levelId] || 1.0;
      const maxBounces = LEVEL_PROJECTILE_MAX_BOUNCES[levelId] !== undefined
        ? LEVEL_PROJECTILE_MAX_BOUNCES[levelId]
        : 2;
      const chargeTimeScale = levelId === 1 ? 1.65 : 1.0;

      for (let i = 0; i < formation.length; i += 1) {
        const slot = formation[i];
        const enemy = new Enemy(slot.type, slot.rx, slot.ry, i, metrics);
        enemy.setLevelCombatProfile({
          fireRateScale,
          projectileSpeedScale,
          maxBounces,
          chargeTimeScale,
        });
        this.enemies.push(enemy);
      }
    }

    spawnDestruction(enemy) {
      const shardCount = enemy.type === 'warden' ? 12 : enemy.type === 'drone' ? 9 : 7;
      const shards = [];
      for (let i = 0; i < shardCount; i += 1) {
        const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = 90 + Math.random() * 195;
        const size = 5 + Math.random() * (enemy.radius * 0.42);
        shards.push({
          x: enemy.x + Math.cos(angle) * (enemy.radius * 0.25),
          y: enemy.y + Math.sin(angle) * (enemy.radius * 0.25),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 14,
          size,
          edgeColor: i % 2 === 0 ? enemy.spec.primaryRgb : enemy.spec.secondaryRgb,
          hullColor: enemy.spec.hullTop,
        });
      }

      this.destructions.push({
        x: enemy.x,
        y: enemy.y,
        radius: enemy.radius,
        primaryRgb: enemy.spec.primaryRgb,
        secondaryRgb: enemy.spec.secondaryRgb,
        life: 0.72,
        maxLife: 0.72,
        shards,
      });
    }

    clear() {
      this.enemies.length = 0;
      this.destructions.length = 0;
    }

    handleResize(metrics) {
      for (let i = 0; i < this.enemies.length; i += 1) {
        this.enemies[i].setAnchorFromMetrics(metrics);
      }
    }

    update(dt, player, metrics, projectileManager) {
      for (let i = 0; i < this.enemies.length; i += 1) {
        this.enemies[i].update(dt, player, this.enemies, metrics, projectileManager);
      }
      // Trigger destruction debris animations for newly defeated enemies.
      for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
        if (!this.enemies[i].isAlive) {
          this.spawnDestruction(this.enemies[i]);
          this.enemies.splice(i, 1);
        }
      }

      // Advance active enemy destruction animations.
      for (let i = this.destructions.length - 1; i >= 0; i -= 1) {
        const d = this.destructions[i];
        d.life -= dt;
        for (let j = 0; j < d.shards.length; j += 1) {
          const s = d.shards[j];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vx *= Math.pow(0.14, dt);
          s.vy *= Math.pow(0.14, dt);
          s.rot += s.vRot * dt;
        }
        if (d.life <= 0) {
          this.destructions.splice(i, 1);
        }
      }
    }

    render(ctx) {
      // Draw spinning armor debris shards and rupture silhouettes.
      for (let i = 0; i < this.destructions.length; i += 1) {
        const d = this.destructions[i];
        const ratio = Math.max(0, d.life / d.maxLife);
        const progress = 1 - ratio;

        // Expanding glowing fracture core.
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const coreR = d.radius * (0.6 + progress * 2.2);
        const grad = ctx.createRadialGradient(d.x, d.y, 1, d.x, d.y, coreR);
        grad.addColorStop(0, rgba([255, 251, 235], ratio * 0.72));
        grad.addColorStop(0.45, rgba(d.primaryRgb, ratio * 0.42));
        grad.addColorStop(1, rgba(d.secondaryRgb, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(d.x, d.y, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Spinning angular metallic hull shards.
        for (let j = 0; j < d.shards.length; j += 1) {
          const s = d.shards[j];
          ctx.save();
          ctx.globalAlpha = ratio;
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.fillStyle = s.hullColor;
          ctx.strokeStyle = rgba(s.edgeColor, 0.95);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(s.size, 0);
          ctx.lineTo(-s.size * 0.55, -s.size * 0.65);
          ctx.lineTo(-s.size * 0.85, s.size * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = 0; i < this.enemies.length; i += 1) {
        this.enemies[i].render(ctx);
      }
    }

    getEnemies() {
      return this.enemies;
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
      this.hudEnergyPill = document.getElementById('hud-energy-pill');
      this.hudEnergyValue = document.getElementById('hud-energy-value');
      this.hudEnergyMax = document.getElementById('hud-energy-max');
      this.hudEnergyFill = document.getElementById('hud-energy-fill');
      this.hudEnergyProgress = document.getElementById('hud-energy-progress');
      this.hudAbsorbedCount = document.getElementById('hud-absorbed-count');
      this.hudHealthPill = document.getElementById('hud-health-pill');
      this.hudHpValue = document.getElementById('hud-hp-value');
      this.hudHpMax = document.getElementById('hud-hp-max');
      this.hudHpFill = document.getElementById('hud-hp-fill');
      this.hudHpProgress = document.getElementById('hud-hp-progress');
      this.hudScorePill = document.getElementById('hud-score-pill');
      this.hudScoreValue = document.getElementById('hud-score-value');
      this.hudTimerPill = document.getElementById('hud-timer-pill');
      this.hudTimerValue = document.getElementById('hud-timer-value');
      this.hudChipAbsorb = document.getElementById('hud-chip-absorb');
      this.hudChipRelease = document.getElementById('hud-chip-release');
      this.hudTutorialBanner = document.getElementById('hud-tutorial-banner');
      this.hudTutorialStep = document.getElementById('hud-tutorial-step');
      this.hudTutorialText = document.getElementById('hud-tutorial-text');
      this.hudObjectivesCard = document.getElementById('hud-objectives-card');
      this.hudObjAbsorb = document.getElementById('hud-obj-absorb');
      this.hudObjAbsorbVal = document.getElementById('hud-obj-absorb-val');
      this.hudObjDefeat = document.getElementById('hud-obj-defeat');
      this.hudObjDefeatVal = document.getElementById('hud-obj-defeat-val');
      this.lastRenderedSecond = -1;
      this.lastTutorialKey = '';

      this.resultModal = document.getElementById('result-modal');
      this.resultPanel = this.resultModal ? this.resultModal.querySelector('.result-panel') : null;
      this.resultEyebrow = document.getElementById('result-eyebrow');
      this.resultTitle = document.getElementById('result-title');
      this.resultScoreValue = document.getElementById('result-score-value');
      this.resultBonusStat = document.getElementById('result-bonus-stat');
      this.resultBonusValue = document.getElementById('result-bonus-value');
      this.resultAbsorbedValue = document.getElementById('result-absorbed-value');
      this.resultDefeatedValue = document.getElementById('result-defeated-value');
      this.resultNextBtn = document.getElementById('result-next-btn');
      this.resultNextLabel = document.getElementById('result-next-label');
      this.resultRetryBtn = document.getElementById('result-retry-btn');
      this.resultRetryLabel = document.getElementById('result-retry-label');
      this.resultMenuBtn = document.getElementById('result-menu-btn');

      this.energyPulseTimer = null;
      this.healthPulseTimer = null;
      this.scorePulseTimer = null;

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

      if (this.resultNextBtn) {
        this.resultNextBtn.addEventListener('click', () => {
          const nextId = this.selectedLevel.id + 1;
          if (LEVELS[nextId]) {
            this.applyLevel(nextId);
            this.hideResult();
            this.enterArenaStandby();
          }
        });
      }

      if (this.resultRetryBtn) {
        this.resultRetryBtn.addEventListener('click', () => {
          this.hideResult();
          this.enterArenaStandby();
        });
      }

      if (this.resultMenuBtn) {
        this.resultMenuBtn.addEventListener('click', () => {
          this.hideResult();
          this.returnToMenu();
        });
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
        this.hudLevelLabel.textContent = `LEVEL ${level.code} · ${level.name}`;
      }

      if (this.callbacks && typeof this.callbacks.onLevelChange === 'function') {
        this.callbacks.onLevelChange(level);
      }
    }

    updateEnergy(energy, maxEnergy, absorbedCount, pulse = false) {
      const clamped = Math.max(0, Math.min(energy, maxEnergy));
      const ratio = maxEnergy > 0 ? (clamped / maxEnergy) * 100 : 0;
      const isFull = clamped >= maxEnergy;

      if (this.hudEnergyValue) {
        this.hudEnergyValue.textContent = String(clamped);
      }
      if (this.hudEnergyMax) {
        this.hudEnergyMax.textContent = String(maxEnergy);
      }
      if (this.hudEnergyFill) {
        this.hudEnergyFill.style.width = `${ratio.toFixed(1)}%`;
      }
      if (this.hudEnergyProgress) {
        this.hudEnergyProgress.setAttribute('aria-valuemax', String(maxEnergy));
        this.hudEnergyProgress.setAttribute('aria-valuenow', String(clamped));
      }
      if (this.hudAbsorbedCount) {
        this.hudAbsorbedCount.textContent = `ABS ${absorbedCount}`;
      }
      if (this.hudEnergyPill) {
        this.hudEnergyPill.classList.toggle('is-full', isFull);
      }
      if (this.hudChipRelease) {
        this.hudChipRelease.classList.toggle('is-ready', clamped > 0);
      }
      if (pulse && this.hudEnergyPill) {
        this.hudEnergyPill.classList.remove('is-charging');
        // Force reflow so rapid consecutive absorptions re-trigger the pop pulse.
        void this.hudEnergyPill.offsetWidth;
        this.hudEnergyPill.classList.add('is-charging');
        window.clearTimeout(this.energyPulseTimer);
        this.energyPulseTimer = window.setTimeout(() => {
          this.hudEnergyPill.classList.remove('is-charging');
        }, 180);
      }
    }

    flashEnergyEmpty() {
      if (!this.hudEnergyPill) return;
      this.hudEnergyPill.classList.remove('is-empty');
      void this.hudEnergyPill.offsetWidth;
      this.hudEnergyPill.classList.add('is-empty');
      window.clearTimeout(this.energyPulseTimer);
      this.energyPulseTimer = window.setTimeout(() => {
        this.hudEnergyPill.classList.remove('is-empty');
      }, 260);
    }

    updateHealth(hp, maxHp, damaged = false) {
      const clamped = Math.max(0, Math.min(hp, maxHp));
      const ratio = maxHp > 0 ? clamped / maxHp : 0;
      const pct = ratio * 100;

      if (this.hudHpValue) this.hudHpValue.textContent = String(clamped);
      if (this.hudHpMax) this.hudHpMax.textContent = String(maxHp);
      if (this.hudHpFill) this.hudHpFill.style.width = `${pct.toFixed(1)}%`;
      if (this.hudHpProgress) {
        this.hudHpProgress.setAttribute('aria-valuemax', String(maxHp));
        this.hudHpProgress.setAttribute('aria-valuenow', String(clamped));
      }
      if (this.hudHealthPill) {
        this.hudHealthPill.classList.toggle('is-warning', ratio <= 0.5 && ratio > 0.25);
        this.hudHealthPill.classList.toggle('is-critical', ratio <= 0.25);
        if (damaged) {
          this.hudHealthPill.classList.remove('is-damaged');
          void this.hudHealthPill.offsetWidth;
          this.hudHealthPill.classList.add('is-damaged');
          window.clearTimeout(this.healthPulseTimer);
          this.healthPulseTimer = window.setTimeout(() => {
            this.hudHealthPill.classList.remove('is-damaged');
          }, 260);
        }
      }
    }

    updateScore(score, pulse = false) {
      if (this.hudScoreValue) {
        this.hudScoreValue.textContent = String(Math.max(0, Math.round(score))).padStart(4, '0');
      }
      if (pulse && this.hudScorePill) {
        this.hudScorePill.classList.remove('is-scored');
        void this.hudScorePill.offsetWidth;
        this.hudScorePill.classList.add('is-scored');
        window.clearTimeout(this.scorePulseTimer);
        this.scorePulseTimer = window.setTimeout(() => {
          this.hudScorePill.classList.remove('is-scored');
        }, 200);
      }
    }

    updateTimer(remainingSeconds, force = false) {
      const whole = Math.max(0, Math.ceil(remainingSeconds));
      if (!force && whole === this.lastRenderedSecond) return;
      this.lastRenderedSecond = whole;

      if (this.hudTimerValue) {
        this.hudTimerValue.textContent = formatCountdown(whole);
      }
      if (this.hudTimerPill) {
        this.hudTimerPill.classList.toggle('is-warning', whole <= 20 && whole > 10);
        this.hudTimerPill.classList.toggle('is-critical', whole <= 10);
      }
    }

    updateControlStates(isAbsorbActive) {
      if (this.hudChipAbsorb) {
        this.hudChipAbsorb.classList.toggle('is-active', Boolean(isAbsorbActive));
      }
    }

    updateTutorial(state) {
      if (!this.hudTutorialBanner) return;
      if (!state || !state.visible) {
        this.hudTutorialBanner.classList.add('is-hidden');
        this.lastTutorialKey = '';
        return;
      }

      const key = `${state.step}:${state.message}:${state.complete ? 1 : 0}`;
      this.hudTutorialBanner.classList.remove('is-hidden');
      this.hudTutorialBanner.classList.toggle('is-complete', Boolean(state.complete));

      if (key !== this.lastTutorialKey) {
        this.lastTutorialKey = key;
        if (this.hudTutorialStep) {
          this.hudTutorialStep.textContent = state.step;
        }
        if (this.hudTutorialText) {
          this.hudTutorialText.innerHTML = state.message;
        }
        this.hudTutorialBanner.classList.remove('is-pulse');
        void this.hudTutorialBanner.offsetWidth;
        this.hudTutorialBanner.classList.add('is-pulse');
      }
    }

    updateObjectives({ visible, absorbed, targetAbsorbed, defeated, targetDefeats }) {
      if (!this.hudObjectivesCard) return;
      if (!visible) {
        this.hudObjectivesCard.classList.add('is-hidden');
        return;
      }

      this.hudObjectivesCard.classList.remove('is-hidden');

      if (this.hudObjAbsorb && this.hudObjAbsorbVal) {
        const showAbsorb = targetAbsorbed > 0;
        this.hudObjAbsorb.style.display = showAbsorb ? 'flex' : 'none';
        if (showAbsorb) {
          const done = absorbed >= targetAbsorbed;
          this.hudObjAbsorb.classList.toggle('is-done', done);
          this.hudObjAbsorbVal.textContent = `${Math.min(absorbed, targetAbsorbed)} / ${targetAbsorbed}`;
        }
      }

      if (this.hudObjDefeat && this.hudObjDefeatVal) {
        const done = defeated >= targetDefeats;
        this.hudObjDefeat.classList.toggle('is-done', done);
        this.hudObjDefeatVal.textContent = `${Math.min(defeated, targetDefeats)} / ${targetDefeats}`;
      }
    }

    showResult({ victory, level, score, bonusScore = 0, absorbedCount, defeatedCount, reason }) {
      if (!this.resultModal) return;
      const levelId = level ? level.id : 1;
      const nextLevel = LEVELS[levelId + 1] || null;

      if (this.resultPanel) {
        this.resultPanel.classList.toggle('is-defeat', !victory);
      }
      if (this.resultEyebrow) {
        if (victory) {
          this.resultEyebrow.textContent = levelId === 1
            ? 'ABSORPTION TRAINING // CLEARED'
            : `SECTOR 0${levelId} // VICTORY`;
        } else if (reason === 'timeout') {
          this.resultEyebrow.textContent = 'TIMER DEPLETED // DEFEAT';
        } else {
          this.resultEyebrow.textContent = 'CORE OFFLINE // DEFEAT';
        }
      }
      if (this.resultTitle) {
        if (victory) {
          this.resultTitle.textContent = `LEVEL ${levelId} COMPLETE`;
        } else if (reason === 'timeout') {
          this.resultTitle.textContent = 'TIME EXPIRED';
        } else {
          this.resultTitle.textContent = 'SYSTEM BREACHED';
        }
      }
      if (this.resultScoreValue) {
        this.resultScoreValue.textContent = String(Math.round(score)).padStart(4, '0');
      }
      if (this.resultBonusStat && this.resultBonusValue) {
        this.resultBonusStat.classList.toggle('is-hidden', !victory || bonusScore <= 0);
        this.resultBonusValue.textContent = `+${Math.round(bonusScore)}`;
      }
      if (this.resultAbsorbedValue) {
        this.resultAbsorbedValue.textContent = String(absorbedCount);
      }
      if (this.resultDefeatedValue) {
        this.resultDefeatedValue.textContent = String(defeatedCount);
      }
      if (this.resultNextBtn && this.resultNextLabel) {
        const showNext = victory && Boolean(nextLevel);
        this.resultNextBtn.classList.toggle('is-hidden', !showNext);
        if (showNext) {
          this.resultNextLabel.textContent = `CONTINUE TO LEVEL ${nextLevel.id}`;
        }
      }
      if (this.resultRetryLabel) {
        this.resultRetryLabel.textContent = `REPLAY LEVEL ${levelId}`;
      }
      this.resultModal.classList.remove('is-hidden');
      this.resultModal.setAttribute('aria-hidden', 'false');
    }

    hideResult() {
      if (!this.resultModal) return;
      this.resultModal.classList.add('is-hidden');
      this.resultModal.setAttribute('aria-hidden', 'true');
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
      this.hideResult();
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
      this.enemies = new EnemyManager();
      this.projectiles = new ProjectileManager({
        onProjectileAbsorbed: (_projectile, result) => {
          this.menu.updateEnergy(result.energy, result.maxEnergy, result.absorbedCount, true);
          this.refreshObjectivesHud();
          if (this.tutorial.active) {
            this.tutorial.hasAbsorbed = true;
            this.refreshTutorialPrompt();
          }
        },
        onEnemyDestroyed: (enemy) => {
          this.state.defeatedCount += 1;
          const mult = LEVEL_SCORE_MULTIPLIER[this.state.selectedLevel.id] || 1.0;
          const reward = Math.round((enemy.spec.scoreValue || 100) * mult);
          this.state.score += reward;
          this.menu.updateScore(this.state.score, true);
          this.projectiles.spawnPopup(enemy.x, enemy.y - enemy.radius - 26, `+${reward}`, [253, 224, 71]);
          this.triggerScreenShake(7.5, 0.24);
          this.refreshObjectivesHud();
          if (this.tutorial.active) {
            this.refreshTutorialPrompt();
          }
        },
        onPlayerHit: (_projectile, hitResult) => {
          this.damageFlashAlpha = 0.42;
          this.menu.updateHealth(hitResult.hp, hitResult.maxHp, true);
          this.triggerScreenShake(5.5, 0.18);

          if (!hitResult.isAlive && this.state.mode === 'playing') {
            this.projectiles.spawnExplosion(
              this.player.x,
              this.player.y,
              this.player.primaryRgb,
              [248, 113, 113],
              1.85
            );
            this.finishRound(false);
          }
        },
      });

      this.shakeTimer = 0;
      this.shakeDuration = 0;
      this.shakeIntensity = 0;
      this.damageFlashAlpha = 0;
      this.victoryDelayTimer = 0;
      this.tutorial = {
        active: false,
        hasAbsorbed: false,
        hasReleased: false,
      };

      this.state = {
        width: 0,
        height: 0,
        dpr: 1,
        mode: 'menu',
        metrics: null,
        selectedLevel: LEVELS[1],
        score: 0,
        defeatedCount: 0,
        timeRemaining: LEVEL_TIME_LIMITS[1],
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
          this.state.score = 0;
          this.state.defeatedCount = 0;
          this.state.timeRemaining = LEVEL_TIME_LIMITS[level.id] || 90;
          this.state.mode = 'playing';
          this.damageFlashAlpha = 0;
          this.victoryDelayTimer = 0;
          this.shakeTimer = 0;
          this.shakeIntensity = 0;
          this.menu.hideResult();
          this.player.setTheme(level.accent);
          this.player.spawnAtDefault(this.state.metrics);
          this.menu.updateEnergy(0, this.player.getMaxEnergy(), 0, false);
          this.menu.updateHealth(this.player.getHp(), this.player.getMaxHp(), false);
          this.menu.updateScore(0, false);
          this.menu.updateTimer(this.state.timeRemaining, true);
          this.menu.updateControlStates(false);
          this.tutorial = {
            active: Boolean(level.isTraining),
            hasAbsorbed: false,
            hasReleased: false,
          };
          this.projectiles.clear();
          this.enemies.spawnForLevel(level.id, this.state.metrics);
          this.refreshObjectivesHud();
          this.refreshTutorialPrompt();
          this.input.setEnabled(true);
        },
        onReturnToMenu: () => {
          this.state.mode = 'menu';
          this.state.defeatedCount = 0;
          this.damageFlashAlpha = 0;
          this.victoryDelayTimer = 0;
          this.shakeTimer = 0;
          this.shakeIntensity = 0;
          this.tutorial.active = false;
          this.menu.updateTutorial({ visible: false });
          this.menu.updateObjectives({ visible: false });
          this.menu.updateEnergy(0, this.player.getMaxEnergy(), 0, false);
          this.menu.updateHealth(this.player.getHp(), this.player.getMaxHp(), false);
          this.menu.updateScore(0, false);
          this.menu.updateTimer(LEVEL_TIME_LIMITS[this.state.selectedLevel.id] || 90, true);
          this.menu.updateControlStates(false);
          this.projectiles.clear();
          this.enemies.clear();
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

      if (this.state.mode === 'playing') {
        this.enemies.handleResize(metrics);
        this.projectiles.handleResize(metrics);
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

    triggerScreenShake(intensity, duration) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeDuration = Math.max(duration, 0.01);
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }

    refreshTutorialPrompt() {
      if (!this.tutorial.active || this.state.mode !== 'playing') {
        this.menu.updateTutorial({ visible: false });
        return;
      }

      const aliveCount = this.enemies.getEnemies().filter((e) => e.isAlive).length;
      if (aliveCount === 0) {
        this.menu.updateTutorial({
          visible: true,
          step: 'COMPLETE',
          message: 'Training complete! Ready for higher sectors',
          complete: true,
        });
        return;
      }

      if (!this.tutorial.hasAbsorbed) {
        this.menu.updateTutorial({
          visible: true,
          step: 'STEP 1/3',
          message: 'Hold <kbd>SPACE</kbd> as slow shots arrive to absorb energy',
        });
      } else if (!this.tutorial.hasReleased && this.player.getEnergy() > 0) {
        this.menu.updateTutorial({
          visible: true,
          step: 'STEP 2/3',
          message: 'Energy stored! Press <kbd>E</kbd> to release &amp; hit enemies',
        });
      } else {
        const label = aliveCount === 1 ? '1 drone left' : `${aliveCount} drones left`;
        this.menu.updateTutorial({
          visible: true,
          step: 'STEP 3/3',
          message: `Absorb (<kbd>SPACE</kbd>) &amp; release (<kbd>E</kbd>) to defeat enemies — ${label}`,
        });
      }
    }

    refreshObjectivesHud() {
      const obj = LEVEL_OBJECTIVES[this.state.selectedLevel.id];
      if (!obj || this.state.mode !== 'playing') {
        this.menu.updateObjectives({ visible: false });
        return;
      }

      this.menu.updateObjectives({
        visible: true,
        absorbed: this.player.getAbsorbedCount(),
        targetAbsorbed: obj.targetAbsorbed,
        defeated: this.state.defeatedCount,
        targetDefeats: obj.targetDefeats,
      });
    }

    areObjectivesComplete() {
      const obj = LEVEL_OBJECTIVES[this.state.selectedLevel.id];
      if (!obj) {
        return this.enemies.getEnemies().length === 0;
      }
      const absorbedDone = this.player.getAbsorbedCount() >= obj.targetAbsorbed;
      const defeatsDone = this.state.defeatedCount >= obj.targetDefeats;
      return absorbedDone && defeatsDone;
    }

    finishRound(victory, reason = '') {
      this.state.mode = 'ended';
      this.input.setEnabled(false);
      this.menu.updateControlStates(false);

      let bonusScore = 0;
      if (victory) {
        const obj = LEVEL_OBJECTIVES[this.state.selectedLevel.id];
        if (obj) {
          const timeBonus = Math.round(Math.max(0, this.state.timeRemaining) * obj.timeBonusPerSec);
          bonusScore = obj.bonusBase + timeBonus;
          this.state.score += bonusScore;
          this.menu.updateScore(this.state.score, true);
        }
      } else {
        this.menu.updateTutorial({ visible: false });
      }

      this.menu.showResult({
        victory,
        reason,
        level: this.state.selectedLevel,
        score: this.state.score,
        bonusScore,
        absorbedCount: this.player.getAbsorbedCount(),
        defeatedCount: this.state.defeatedCount,
      });
    }

    /**
     * Releases all stored player energy as glowing homing projectiles aimed at
     * nearby living enemies. Does nothing (with feedback) when storage is empty.
     */
    releasePlayerEnergy() {
      const release = this.player.releaseAllEnergy();
      if (!release) {
        this.menu.flashEnergyEmpty();
        return;
      }

      this.menu.updateEnergy(release.energy, release.maxEnergy, release.absorbedCount, true);
      if (this.tutorial.active) {
        this.tutorial.hasReleased = true;
        this.refreshTutorialPrompt();
      }

      // Sort living enemies nearest-first so every projectile locks onto nearby threats.
      const targets = this.enemies
        .getEnemies()
        .filter((e) => e.isAlive)
        .sort((a, b) => a.distanceTo(this.player.x, this.player.y) - b.distanceTo(this.player.x, this.player.y));

      const pCfg = CONFIG.projectiles;
      this.projectiles.spawnRing(
        this.player.x,
        this.player.y,
        this.player.radius * 0.9,
        this.player.radius * 3.2,
        0.28,
        release.isOvercharged ? [253, 224, 71] : this.player.primaryRgb
      );
      this.triggerScreenShake(release.isOvercharged ? 5 : 2.8, 0.14);

      for (let i = 0; i < release.launchOrigins.length; i += 1) {
        const origin = release.launchOrigins[i];
        const target = targets.length > 0 ? targets[i % targets.length] : null;

        let baseAngle = -Math.PI * 0.5;
        if (target) {
          baseAngle = Math.atan2(target.y - origin.y, target.x - origin.x);
        }

        // Subtle angular fan when multiple projectiles share a target.
        const spreadCount = release.launchOrigins.length;
        const spreadOffset = spreadCount > 1 ? ((i / (spreadCount - 1)) - 0.5) * 0.34 : 0;
        const shotAngle = baseAngle + spreadOffset;

        this.projectiles.spawn({
          x: origin.x,
          y: origin.y,
          dirX: Math.cos(shotAngle),
          dirY: Math.sin(shotAngle),
          speed: pCfg.playerSpeed,
          radius: pCfg.playerRadius + (release.isOvercharged ? 1 : 0),
          damage: pCfg.playerDamage,
          isOvercharged: release.isOvercharged,
          faction: 'player',
          ownerType: 'player',
          target,
          homingStrength: target ? pCfg.playerHomingStrength : 0,
          maxBounces: pCfg.playerMaxBounces,
          lifetime: pCfg.playerLifetime,
          primaryRgb: origin.isGold ? [250, 204, 21] : [...this.player.primaryRgb],
          secondaryRgb: [224, 242, 254],
        });
      }
    }

    update(dt) {
      this.state.elapsedTime += dt;
      this.arena.update(dt);

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.shakeTimer === 0) {
          this.shakeIntensity = 0;
        }
      }

      if (this.damageFlashAlpha > 0) {
        this.damageFlashAlpha = Math.max(0, this.damageFlashAlpha - dt * 2.1);
      }

      if (this.state.mode === 'playing') {
        // Countdown timer for the current sector.
        this.state.timeRemaining = Math.max(0, this.state.timeRemaining - dt);
        this.menu.updateTimer(this.state.timeRemaining);
        if (this.state.timeRemaining <= 0) {
          this.finishRound(false, 'timeout');
          return;
        }

        const moveVector = this.input.getMovementVector();
        const isAbsorbHeld = this.input.isAbsorbHeld();
        this.player.update(dt, moveVector, this.state.metrics, isAbsorbHeld);
        this.menu.updateControlStates(this.player.isShieldActive());

        if (this.input.consumeReleaseRequest()) {
          this.releasePlayerEnergy();
        }

        this.enemies.update(dt, this.player, this.state.metrics, this.projectiles);
        this.projectiles.update(
          dt,
          this.player,
          this.enemies.getEnemies(),
          this.state.metrics,
          this.state.selectedLevel.id
        );

        // Wait briefly after objectives are achieved so the final explosion plays out cleanly.
        if (this.areObjectivesComplete() && this.player.isAlive) {
          this.victoryDelayTimer += dt;
          if (this.victoryDelayTimer >= 0.85) {
            this.finishRound(true);
          }
        } else {
          this.victoryDelayTimer = 0;
        }
      } else if (this.state.mode === 'ended') {
        // Keep explosion debris and particles animating smoothly behind the result overlay.
        this.enemies.update(dt, null, this.state.metrics, null);
        this.projectiles.update(dt, null, [], this.state.metrics, this.state.selectedLevel.id);
      }
    }

    render() {
      this.ctx.clearRect(0, 0, this.state.width, this.state.height);

      let shakeX = 0;
      let shakeY = 0;
      if (this.shakeTimer > 0 && this.shakeDuration > 0) {
        const decay = this.shakeTimer / this.shakeDuration;
        shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity * decay;
        shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity * decay;
      }

      this.ctx.save();
      this.ctx.translate(shakeX, shakeY);
      this.arena.render(this.ctx, this.state.elapsedTime);

      if (this.state.mode === 'playing' || this.state.mode === 'ended') {
        this.enemies.render(this.ctx);
        this.projectiles.render(this.ctx);
        if (this.player.isAlive) {
          this.player.render(this.ctx);
        }
      }
      this.ctx.restore();

      // Subtle crimson screen-edge damage vignette pulse when the player is hit.
      if (this.damageFlashAlpha > 0) {
        const cx = this.state.width * 0.5;
        const cy = this.state.height * 0.5;
        const outerR = Math.hypot(this.state.width, this.state.height) * 0.55;
        const dmgGrad = this.ctx.createRadialGradient(cx, cy, outerR * 0.35, cx, cy, outerR);
        dmgGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
        dmgGrad.addColorStop(1, `rgba(239, 68, 68, ${this.damageFlashAlpha.toFixed(3)})`);
        this.ctx.fillStyle = dmgGrad;
        this.ctx.fillRect(0, 0, this.state.width, this.state.height);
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
