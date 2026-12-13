/**
 * ICICLE CHIPPER — Main Game Simulation & Pixel Renderer
 * Grid: 24 columns x 13.5 rows (384 x 216 internal pixel resolution, 16px tiles)
 */
(() => {
  const TILE = 16;
  const COLS = 24;
  const ROWS = 13; // 13 * 16 = 208px, plus 8px snow ground lip = 216px
  const W = COLS * TILE; // 384
  const H = 216;
  const FLOOR_Y = H - 14;

  const BLOCK_DEFS = {
    ice:    { hp: 2, hardness: 1.0, points: 10, color: '#9ee6ff', breakable: true, isIce: true },
    packed: { hp: 4, hardness: 1.3, points: 25, color: '#78b8f0', breakable: true, isIce: true },
    blue:   { hp: 7, hardness: 1.65, points: 55, color: '#4584eb', breakable: true, isIce: true },
    icicle: { hp: 2, hardness: 0.9, points: 15, color: '#b5f3ff', breakable: true, isIcicle: true },
    stone:  { hp: 999, hardness: 2.0, points: 0, color: '#4d5b70', breakable: false, anchor: true },
    spruce: { hp: 999, hardness: 2.0, points: 0, color: '#69472c', breakable: false, anchor: true },
  };

  const TOOLS = {
    iron:     { name: 'IRON ICE PICK', damage: 1, cooldown: 0.14, splash: 0, tip: 'IRON ICE PICK — Crisp precision chipping & icicle snapping' },
    diamond:  { name: 'DIAMOND PICKAXE', damage: 2, cooldown: 0.12, splash: 1, tip: 'DIAMOND PICKAXE — Cuts dense Blue Ice fast & cracks neighbors' },
    hammer:   { name: 'FROST HAMMER', damage: 3, cooldown: 0.34, splash: 2, tip: 'FROST HAMMER — Heavy shockwave shakes loose nearby icicles!' },
    snowball: { name: 'SNOWBALL TOSS', damage: 2, cooldown: 0.22, splash: 0, tip: 'SNOWBALL TOSS — Launch snowballs to snap hanging icicles!' },
  };

  const SCENES = [
    { id: 'cave', name: 'GLACIER CAVE', skyTop: '#0b1830', skyMid: '#152e52', skyBot: '#21476e', aurora: true },
    { id: 'cabin', name: 'CABIN EAVES', skyTop: '#132445', skyMid: '#244775', skyBot: '#4674a3', aurora: false },
    { id: 'arch', name: 'FROZEN ARCH', skyTop: '#081326', skyMid: '#12274a', skyBot: '#1c4066', aurora: true },
  ];

  // DOM references
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const stageWrap = document.getElementById('stage-wrap');

  const elScore = document.getElementById('stat-score');
  const elIcicles = document.getElementById('stat-icicles');
  const elIce = document.getElementById('stat-ice');
  const elComboPill = document.getElementById('combo-pill');
  const elCombo = document.getElementById('stat-combo');
  const elTimerPill = document.getElementById('timer-pill');
  const elTimer = document.getElementById('stat-timer');
  const elSceneLabel = document.getElementById('scene-label');
  const elModeLabel = document.getElementById('mode-label');
  const elStartHint = document.getElementById('start-hint');
  const elToolTip = document.getElementById('tool-tip');
  const elSoundBtn = document.getElementById('btn-sound');
  const elRushOverlay = document.getElementById('rush-overlay');
  const elRushScore = document.getElementById('rush-score');
  const elRushIcicles = document.getElementById('rush-icicles');
  const elRushIce = document.getElementById('rush-ice');
  const elRushBest = document.getElementById('rush-best');

  const audio = new window.IceAudioEngine();
  const textures = new window.PixelTextures();

  // Game state
  let grid = [];
  let sceneIdx = 0;
  let currentTool = 'iron';
  let mode = 'zen'; // 'zen' | 'rush'
  let rushTimeLeft = 60;
  let rushActive = false;
  let rushBest = Number(localStorage.getItem('icicle_chipper_best') || '0');

  let score = 0;
  let iciclesSnapped = 0;
  let iceChipped = 0;
  let combo = 0;
  let comboTimer = 0;
  let hasInteracted = false;

  // Entities
  let fallingBodies = []; // detached icicles or calved ice blocks
  let snowballs = [];
  let particles = [];
  let popups = [];
  let snowflakes = [];
  let waterDrips = [];
  let shockwaves = [];

  // Pointer & animation state
  const pointer = { x: W / 2, y: H / 2, inside: false, down: false };
  let swingAnim = 0; // 0..1
  let chipCooldown = 0;
  let shakeTime = 0;
  let shakeAmp = 0;
  let regrowDelay = -1;
  let timeAcc = 0;

  // Background pause control (Modern Web Guidance)
  let rafId = null;
  let lastFrameTime = 0;
  let paused = false;

  // Render hotbar tool icons from procedural pixel sprites
  function populateHotbarIcons() {
    document.querySelectorAll('.slot-icon').forEach((iconCanvas) => {
      const key = iconCanvas.dataset.icon;
      const sprite = textures.tools[key];
      if (!sprite) return;
      const ictx = iconCanvas.getContext('2d');
      ictx.imageSmoothingEnabled = false;
      ictx.clearRect(0, 0, iconCanvas.width, iconCanvas.height);
      ictx.drawImage(sprite, 0, 0, iconCanvas.width, iconCanvas.height);
    });
  }

  function initSnowflakes() {
    snowflakes = [];
    for (let i = 0; i < 42; i++) {
      snowflakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vy: 10 + Math.random() * 18,
        vx: -4 + Math.random() * 8,
        size: Math.random() < 0.28 ? 2 : 1,
        alpha: 0.35 + Math.random() * 0.55,
      });
    }
  }

  function makeCell(type, extra = {}) {
    const def = BLOCK_DEFS[type];
    return {
      type,
      hp: def.hp,
      maxHp: def.hp,
      gem: extra.gem || null,
      wobble: 0,
      shimmer: Math.random() * Math.PI * 2,
    };
  }

  function maybeGem(chance) {
    if (Math.random() > chance) return null;
    const r = Math.random();
    if (r < 0.35) return 'diamond';
    if (r < 0.62) return 'emerald';
    if (r < 0.84) return 'amethyst';
    return 'gold';
  }

  function generateFormation() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    fallingBodies = [];
    snowballs = [];
    shockwaves = [];
    waterDrips = [];
    regrowDelay = -1;

    const scene = SCENES[sceneIdx].id;

    if (scene === 'cave') {
      // Top stone cave ceiling (1-2 rows)
      for (let c = 0; c < COLS; c++) {
        grid[0][c] = makeCell('stone');
        if (c < 3 || c > COLS - 4 || Math.random() < 0.38) {
          grid[1][c] = makeCell('stone');
        }
      }
      // Thick glacial ice shelf hanging from ceiling
      for (let c = 1; c < COLS - 1; c++) {
        const startR = grid[1][c] ? 2 : 1;
        const depth = 2 + Math.floor(Math.random() * 3) + (c < 4 || c > COLS - 5 ? 2 : 0);
        for (let r = startR; r < Math.min(startR + depth, 6); r++) {
          const roll = Math.random();
          const type = r === startR && roll < 0.32 ? 'blue' : roll < 0.62 ? 'packed' : 'ice';
          grid[r][c] = makeCell(type, { gem: maybeGem(type === 'blue' ? 0.28 : 0.08) });
        }
      }
      // Long dramatic hanging icicles!
      for (let c = 1; c < COLS - 1; c++) {
        let bottomR = -1;
        for (let r = 0; r < ROWS - 2; r++) {
          if (grid[r][c]) bottomR = r;
        }
        if (bottomR >= 0 && Math.random() < 0.78) {
          const icicleLen = 2 + Math.floor(Math.random() * 5);
          for (let k = 1; k <= icicleLen; k++) {
            const rr = bottomR + k;
            if (rr < ROWS - 2) {
              grid[rr][c] = makeCell('icicle');
            }
          }
        }
      }
    } else if (scene === 'cabin') {
      // Cozy slanted Minecraft spruce cabin roof eave
      for (let c = 0; c < COLS; c++) {
        const roofRow = c < 2 || c > COLS - 3 ? 2 : 1;
        for (let r = 0; r <= roofRow; r++) {
          grid[r][c] = makeCell('spruce');
        }
        // Ice dam under the eaves
        const iceDepth = 1 + (Math.random() < 0.55 ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0);
        for (let k = 1; k <= iceDepth; k++) {
          const rr = roofRow + k;
          if (rr < 6) {
            const t = Math.random() < 0.2 ? 'blue' : Math.random() < 0.5 ? 'packed' : 'ice';
            grid[rr][c] = makeCell(t, { gem: maybeGem(0.09) });
          }
        }
      }
      // Dense curtains of long roof icicles
      for (let c = 1; c < COLS - 1; c++) {
        let bottomR = -1;
        for (let r = 0; r < ROWS - 2; r++) {
          if (grid[r][c]) bottomR = r;
        }
        if (bottomR >= 0 && Math.random() < 0.88) {
          const len = 2 + Math.floor(Math.random() * 5);
          for (let k = 1; k <= len; k++) {
            if (bottomR + k < ROWS - 2) {
              grid[bottomR + k][c] = makeCell('icicle');
            }
          }
        }
      }
    } else {
      // Frozen Arch: stone pillars on sides + arched glacial ice bridge + hanging icicles
      for (let c = 0; c < COLS; c++) {
        grid[0][c] = makeCell('stone');
      }
      for (let r = 1; r < 6; r++) {
        grid[r][0] = makeCell('stone');
        grid[r][COLS - 1] = makeCell('stone');
      }
      for (let c = 1; c < COLS - 1; c++) {
        const norm = Math.abs((c - (COLS - 1) / 2) / ((COLS - 1) / 2));
        const archDepth = Math.round(1 + norm * norm * 4.2);
        for (let r = 1; r <= archDepth; r++) {
          const t = r === 1 ? 'blue' : Math.random() < 0.55 ? 'packed' : 'ice';
          grid[r][c] = makeCell(t, { gem: maybeGem(0.14) });
        }
        if (Math.random() < 0.82) {
          const len = 2 + Math.floor(Math.random() * 4);
          for (let k = 1; k <= len; k++) {
            const rr = archDepth + k;
            if (rr < ROWS - 2) grid[rr][c] = makeCell('icicle');
          }
        }
      }
    }
  }

  function updateHUD() {
    elScore.textContent = String(score);
    elIcicles.textContent = String(iciclesSnapped);
    elIce.textContent = String(iceChipped);

    if (combo > 1) {
      elComboPill.hidden = false;
      elCombo.textContent = `x${combo}`;
    } else {
      elComboPill.hidden = true;
    }

    if (mode === 'rush') {
      elTimerPill.hidden = false;
      elTimer.textContent = String(Math.ceil(Math.max(0, rushTimeLeft)));
    } else {
      elTimerPill.hidden = true;
    }
  }

  function addScore(pts, x, y, labelOverride = null) {
    combo = Math.min(12, combo + 1);
    comboTimer = 2.1;
    const mult = combo >= 8 ? 3 : combo >= 4 ? 2 : 1;
    const total = pts * mult;
    score += total;
    updateHUD();

    popups.push({
      x,
      y,
      vy: -22,
      life: 0.78,
      maxLife: 0.78,
      text: labelOverride || `+${total}`,
      color: mult >= 3 ? '#ffd95a' : mult === 2 ? '#8ceeff' : '#ffffff',
    });
  }

  function spawnIceParticles(cx, cy, color, count = 10, speed = 75) {
    const palette = [color, '#d8fbff', '#ffffff', '#63bce8'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      particles.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: cy + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 22,
        size: Math.random() < 0.45 ? 3 : 2,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0.55 + Math.random() * 0.55,
        maxLife: 1.1,
        bounces: 0,
      });
    }
  }

  function triggerShake(amp = 2.2, dur = 0.1) {
    shakeAmp = Math.max(shakeAmp, amp);
    shakeTime = Math.max(shakeTime, dur);
  }

  function destroyCell(r, c, cause = 'chip') {
    const cell = grid[r][c];
    if (!cell) return;
    const def = BLOCK_DEFS[cell.type];
    const cx = c * TILE + TILE / 2;
    const cy = r * TILE + TILE / 2;

    grid[r][c] = null;

    if (def.isIcicle) {
      iciclesSnapped += 1;
      audio.playSnap(2);
    } else {
      iceChipped += 1;
      audio.playShatter(0.95);
    }

    spawnIceParticles(cx, cy, def.color, def.isIcicle ? 10 : 14, 82);
    addScore(def.points, cx, cy - 4);
    triggerShake(def.isIcicle ? 1.8 : 2.5, 0.1);

    if (cell.gem) {
      audio.playGem();
      spawnIceParticles(cx, cy, '#ffd95a', 14, 95);
      addScore(75, cx, cy - 14, `GEM +${75 * (combo >= 4 ? 2 : 1)}`);
    }

    // After removing a cell, check structural support for icicles & overhanging ice!
    if (cause !== 'fall') {
      detachUnsupported();
      checkFormationCleared();
    }
  }

  /**
   * Finds all cells still structurally connected to anchor blocks (stone/spruce),
   * and detaches unsupported icicles (vertical chain) and calved ice blocks!
   */
  function detachUnsupported() {
    const supported = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const queue = [];

    // Anchors are always supported
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (cell && BLOCK_DEFS[cell.type].anchor) {
          supported[r][c] = true;
          queue.push([r, c]);
        }
      }
    }

    // BFS: solid ice blocks support orthogonally adjacent solid ice blocks;
    // icicles are ONLY supported from directly above (r - 1, c)!
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const curr = grid[r][c];
      const currDef = BLOCK_DEFS[curr.type];

      // Cell directly below (supports both icicles and ice blocks)
      if (r + 1 < ROWS && grid[r + 1][c] && !supported[r + 1][c]) {
        supported[r + 1][c] = true;
        queue.push([r + 1, c]);
      }

      // Solid blocks (anchor or ice) can also support neighboring solid ice blocks
      if (!currDef.isIcicle) {
        const dirs = [[-1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] && !supported[nr][nc]) {
            if (!BLOCK_DEFS[grid[nr][nc].type].isIcicle) {
              supported[nr][nc] = true;
              queue.push([nr, nc]);
            }
          }
        }
      }
    }

    // Collect contiguous unsupported vertical icicle spears first
    let detachedAny = false;
    for (let c = 0; c < COLS; c++) {
      let r = 0;
      while (r < ROWS) {
        const cell = grid[r][c];
        if (cell && !supported[r][c] && BLOCK_DEFS[cell.type].isIcicle) {
          const segments = [];
          const startR = r;
          while (r < ROWS && grid[r][c] && !supported[r][c] && BLOCK_DEFS[grid[r][c].type].isIcicle) {
            segments.push(grid[r][c]);
            grid[r][c] = null;
            r++;
          }
          fallingBodies.push({
            kind: 'icicle',
            x: c * TILE,
            y: startR * TILE,
            vx: (Math.random() - 0.5) * 16,
            vy: 14,
            segments,
            rot: 0,
            vrot: (Math.random() - 0.5) * 1.4,
          });
          audio.playSnap(segments.length);
          iciclesSnapped += segments.length;
          addScore(segments.length * 22, c * TILE + 8, startR * TILE + 8, `SNAP x${segments.length}!`);
          detachedAny = true;
        } else {
          r++;
        }
      }
    }

    // Collect unsupported calved ice blocks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (cell && !supported[r][c] && BLOCK_DEFS[cell.type].breakable) {
          grid[r][c] = null;
          fallingBodies.push({
            kind: 'block',
            x: c * TILE,
            y: r * TILE,
            vx: (Math.random() - 0.5) * 26,
            vy: 8,
            cell,
            rot: 0,
            vrot: (Math.random() - 0.5) * 3.0,
          });
          iceChipped += 1;
          detachedAny = true;
        }
      }
    }

    if (detachedAny) {
      triggerShake(2.8, 0.14);
      updateHUD();
    }
  }

  function checkFormationCleared() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] && BLOCK_DEFS[grid[r][c].type].breakable) {
          return;
        }
      }
    }
    if (regrowDelay < 0) {
      regrowDelay = 1.15;
      popups.push({
        x: W / 2,
        y: H / 2 - 12,
        vy: -10,
        life: 1.2,
        maxLife: 1.2,
        text: 'FORMATION CLEARED!',
        color: '#ffd95a',
      });
      audio.playGem();
    }
  }

  function damageCell(r, c, amount, playAudio = true) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
    const cell = grid[r][c];
    if (!cell) return false;
    const def = BLOCK_DEFS[cell.type];
    if (!def.breakable) {
      // Clink on solid stone/spruce
      if (playAudio) audio.playChip(0.1, 1.9);
      return false;
    }

    cell.hp -= amount;
    cell.wobble = 1.0;

    const cx = c * TILE + TILE / 2;
    const cy = r * TILE + TILE / 2;

    if (cell.hp <= 0) {
      destroyCell(r, c);
      return true;
    } else {
      const progress = 1 - cell.hp / cell.maxHp;
      if (playAudio) audio.playChip(progress, def.hardness);
      spawnIceParticles(cx, cy, def.color, 5, 55);
      triggerShake(1.0, 0.05);
      return true;
    }
  }

  function performToolAction(px, py) {
    if (mode === 'rush' && !rushActive) return;

    if (!hasInteracted) {
      hasInteracted = true;
      elStartHint.classList.add('hidden');
    }

    audio.unlock();
    const tool = TOOLS[currentTool];
    swingAnim = 1.0;
    chipCooldown = tool.cooldown;

    if (currentTool === 'snowball') {
      // Launch snowball from bottom center toward cursor
      const sx = W / 2;
      const sy = H - 12;
      const dx = px - sx;
      const dy = py - sy;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = 290;
      snowballs.push({
        x: sx,
        y: sy,
        vx: (dx / dist) * spd,
        vy: (dy / dist) * spd - 24,
      });
      audio.playThrow();
      return;
    }

    const c = Math.floor(px / TILE);
    const r = Math.floor(py / TILE);

    if (currentTool === 'hammer') {
      audio.playHammer();
      triggerShake(4.2, 0.18);
      shockwaves.push({ x: px, y: py, r: 4, maxR: 38, life: 0.25, maxLife: 0.25 });

      // Damage center + splash radius
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const dist = Math.abs(dr) + Math.abs(dc);
          const dmg = dist === 0 ? tool.damage : dist === 1 ? 2 : 1;
          damageCell(r + dr, c + dc, dmg, false);
        }
      }
      // Shake loose nearby fragile icicles
      for (let dc = -2; dc <= 2; dc++) {
        for (let dr = -1; dr <= 2; dr++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
            const cell = grid[nr][nc];
            if (cell && BLOCK_DEFS[cell.type].isIcicle) {
              damageCell(nr, nc, 1, false);
            }
          }
        }
      }
      return;
    }

    // Iron or Diamond pickaxe
    const hit = damageCell(r, c, tool.damage, true);
    if (hit && tool.splash > 0) {
      // Diamond pick sends minor fracture to 1 random adjacent ice block
      const adj = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
      const [ar, ac] = adj[Math.floor(Math.random() * adj.length)];
      if (ar >= 0 && ar < ROWS && ac >= 0 && ac < COLS && grid[ar][ac] && BLOCK_DEFS[grid[ar][ac].type].breakable) {
        damageCell(ar, ac, 1, false);
      }
    }
  }

  function update(dt) {
    timeAcc += dt;

    if (mode === 'rush' && rushActive) {
      rushTimeLeft -= dt;
      if (rushTimeLeft <= 0) {
        rushTimeLeft = 0;
        rushActive = false;
        finishRush();
      }
      updateHUD();
    }

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) {
        combo = 0;
        updateHUD();
      }
    }

    if (regrowDelay > 0) {
      regrowDelay -= dt;
      if (regrowDelay <= 0) {
        generateFormation();
      }
    }

    if (swingAnim > 0) {
      swingAnim = Math.max(0, swingAnim - dt * 7.5);
    }

    if (chipCooldown > 0) {
      chipCooldown -= dt;
    }

    if (pointer.down && chipCooldown <= 0 && currentTool !== 'snowball') {
      performToolAction(pointer.x, pointer.y);
    }

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeAmp = 0;
    }

    // Decay cell wobble & occasionally spawn icicle water drips
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        if (cell.wobble > 0) cell.wobble = Math.max(0, cell.wobble - dt * 6);
        // Tip of an icicle drips occasionally
        if (cell.type === 'icicle' && (r + 1 >= ROWS || !grid[r + 1][c])) {
          if (Math.random() < dt * 0.22) {
            waterDrips.push({
              x: c * TILE + 8,
              y: r * TILE + 14,
              vy: 28,
            });
          }
        }
      }
    }

    // Update water drips
    for (let i = waterDrips.length - 1; i >= 0; i--) {
      const d = waterDrips[i];
      d.vy += 240 * dt;
      d.y += d.vy * dt;
      if (d.y >= FLOOR_Y) {
        waterDrips.splice(i, 1);
      }
    }

    // Update snowballs
    for (let i = snowballs.length - 1; i >= 0; i--) {
      const sb = snowballs[i];
      sb.vy += 240 * dt;
      sb.x += sb.vx * dt;
      sb.y += sb.vy * dt;

      const c = Math.floor(sb.x / TILE);
      const r = Math.floor(sb.y / TILE);
      let hit = false;
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS && grid[r][c]) {
        damageCell(r, c, 2, true);
        spawnIceParticles(sb.x, sb.y, '#ffffff', 8, 65);
        hit = true;
      }
      if (hit || sb.x < -16 || sb.x > W + 16 || sb.y > FLOOR_Y) {
        snowballs.splice(i, 1);
      }
    }

    // Update falling detached icicles & calved blocks
    for (let i = fallingBodies.length - 1; i >= 0; i--) {
      const b = fallingBodies[i];
      b.vy += 420 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * dt;

      const bottomY = b.kind === 'icicle' ? b.y + b.segments.length * TILE : b.y + TILE;

      // Chain reaction: falling icicle clips another hanging icicle on the way down
      const hitCol = Math.floor((b.x + 8) / TILE);
      const hitRow = Math.floor((bottomY - 4) / TILE);
      if (hitRow >= 0 && hitRow < ROWS && hitCol >= 0 && hitCol < COLS) {
        const target = grid[hitRow][hitCol];
        if (target && BLOCK_DEFS[target.type].isIcicle) {
          destroyCell(hitRow, hitCol);
        }
      }

      if (bottomY >= FLOOR_Y) {
        if (b.kind === 'icicle') {
          const len = b.segments.length;
          audio.playShatter(0.9 + len * 0.25);
          triggerShake(2.2 + len * 0.45, 0.14);
          for (let s = 0; s < len; s++) {
            spawnIceParticles(b.x + 8, FLOOR_Y - 4 - s * 6, '#b8f4ff', 9, 98);
          }
          addScore(len * 18, b.x + 8, FLOOR_Y - 14, `SHATTER +${len * 18}`);
        } else {
          const def = BLOCK_DEFS[b.cell.type];
          audio.playShatter(1.2);
          triggerShake(2.8, 0.12);
          spawnIceParticles(b.x + 8, FLOOR_Y - 6, def.color, 16, 105);
          addScore(def.points + 15, b.x + 8, FLOOR_Y - 14);
          if (b.cell.gem) {
            audio.playGem();
            addScore(75, b.x + 8, FLOOR_Y - 26, 'GEM FREED!');
          }
        }
        fallingBodies.splice(i, 1);
        checkFormationCleared();
      }
    }

    // Update pixel ice shard particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 310 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.y >= FLOOR_Y) {
        p.y = FLOOR_Y;
        p.vy = -p.vy * 0.36;
        p.vx *= 0.72;
        if (p.bounces === 0 && Math.abs(p.vy) > 18) {
          audio.playTinkle();
        }
        p.bounces++;
      }

      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }

    // Update shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }

    // Update floating score popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.y += pp.vy * dt;
      pp.life -= dt;
      if (pp.life <= 0) popups.splice(i, 1);
    }

    // Ambient snowfall
    for (const sf of snowflakes) {
      sf.y += sf.vy * dt;
      sf.x += (sf.vx + Math.sin(timeAcc * 1.2 + sf.y * 0.05) * 6) * dt;
      if (sf.y > H) {
        sf.y = -2;
        sf.x = Math.random() * W;
      }
      if (sf.x < 0) sf.x += W;
      if (sf.x > W) sf.x -= W;
    }
  }

  function drawBackground() {
    const sc = SCENES[sceneIdx];
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, sc.skyTop);
    grad.addColorStop(0.55, sc.skyMid);
    grad.addColorStop(1, sc.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Pixelated stars
    ctx.fillStyle = 'rgba(220, 245, 255, 0.55)';
    for (let i = 0; i < 24; i++) {
      const sx = (i * 53 + 17) % W;
      const sy = (i * 29 + 11) % 90;
      const twinkle = Math.sin(timeAcc * 2.5 + i) > 0.2 ? 1 : 0;
      if (twinkle) ctx.fillRect(sx, sy, 1, 1);
    }

    // Subtle pixelated aurora bands
    if (sc.aurora) {
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const ax = i * 24;
        const ay = 24 + Math.round(Math.sin(timeAcc * 0.9 + i * 0.45) * 8);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(84, 240, 200, 0.09)' : 'rgba(110, 190, 255, 0.08)';
        ctx.fillRect(ax, ay, 24, 34);
      }
      ctx.restore();
    }

    // Distant snowy pixel mountains
    ctx.fillStyle = '#183252';
    const peaks = [
      [0, 162, 65, 118, 130, 162],
      [90, 166, 175, 108, 260, 166],
      [210, 165, 300, 116, 390, 165],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of peaks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    }

    // Pixelated snowy ground floor
    for (let c = 0; c < COLS; c++) {
      ctx.drawImage(textures.tiles.snow, c * TILE, FLOOR_Y);
    }
  }

  function getIcicleSprite(r, c) {
    const above = r > 0 && grid[r - 1][c] && grid[r - 1][c].type === 'icicle';
    const below = r + 1 < ROWS && grid[r + 1][c] && grid[r + 1][c].type === 'icicle';
    if (!above && !below) return textures.tiles.icicle_single;
    if (!above && below) return textures.tiles.icicle_base;
    if (above && below) return textures.tiles.icicle_mid;
    return textures.tiles.icicle_tip;
  }

  function drawGrid() {
    const hoverC = Math.floor(pointer.x / TILE);
    const hoverR = Math.floor(pointer.y / TILE);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (!cell) continue;

        const wx = cell.wobble > 0 ? Math.round((Math.random() - 0.5) * 2 * cell.wobble) : 0;
        const x = c * TILE + wx;
        const y = r * TILE;

        if (cell.type === 'icicle') {
          ctx.drawImage(getIcicleSprite(r, c), x, y);
        } else {
          ctx.drawImage(textures.tiles[cell.type], x, y);
          // Snow cap on top row of cabin roof
          if (SCENES[sceneIdx].id === 'cabin' && r === 0) {
            ctx.drawImage(textures.tiles.snow_top, x, y);
          }
        }

        // Frozen gem shimmering inside ice block
        if (cell.gem) {
          ctx.save();
          ctx.globalAlpha = 0.72 + Math.sin(timeAcc * 4 + cell.shimmer) * 0.2;
          ctx.drawImage(textures.gems[cell.gem], x, y);
          ctx.restore();
        }

        // Minecraft-style crack overlay
        if (cell.hp < cell.maxHp) {
          const dmgRatio = 1 - cell.hp / cell.maxHp;
          const stageIdx = Math.min(textures.cracks.length - 1, Math.floor(dmgRatio * textures.cracks.length));
          ctx.drawImage(textures.cracks[stageIdx], x, y);
        }

        // Subtle animated specular glint on intact ice
        if (BLOCK_DEFS[cell.type].breakable && Math.sin(timeAcc * 2.2 + cell.shimmer) > 0.94) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.fillRect(x + 4, y + 3, 2, 2);
        }

        // Minecraft block selection outline on hovered breakable tile
        if (pointer.inside && r === hoverR && c === hoverC && BLOCK_DEFS[cell.type].breakable) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
        }
      }
    }
  }

  function drawEntities() {
    // Falling detached icicles & calved blocks
    for (const b of fallingBodies) {
      ctx.save();
      if (b.kind === 'icicle') {
        const h = b.segments.length * TILE;
        ctx.translate(b.x + TILE / 2, b.y + h / 2);
        ctx.rotate(b.rot);
        for (let s = 0; s < b.segments.length; s++) {
          let sprite = textures.tiles.icicle_mid;
          if (b.segments.length === 1) sprite = textures.tiles.icicle_single;
          else if (s === 0) sprite = textures.tiles.icicle_base;
          else if (s === b.segments.length - 1) sprite = textures.tiles.icicle_tip;
          ctx.drawImage(sprite, -TILE / 2, -h / 2 + s * TILE);
        }
      } else {
        ctx.translate(b.x + TILE / 2, b.y + TILE / 2);
        ctx.rotate(b.rot);
        ctx.drawImage(textures.tiles[b.cell.type], -TILE / 2, -TILE / 2);
        if (b.cell.gem) {
          ctx.drawImage(textures.gems[b.cell.gem], -TILE / 2, -TILE / 2);
        }
      }
      ctx.restore();
    }

    // Water drips
    ctx.fillStyle = '#c2f3ff';
    for (const d of waterDrips) {
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 2);
    }

    // Snowballs
    for (const sb of snowballs) {
      ctx.drawImage(textures.tools.snowball, Math.round(sb.x - 6), Math.round(sb.y - 6), 12, 12);
    }

    // Frost Hammer shockwave rings (pixelated circle)
    for (const sw of shockwaves) {
      ctx.save();
      ctx.strokeStyle = `rgba(180, 245, 255, ${(sw.life / sw.maxLife) * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ice shard particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.35));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      ctx.restore();
    }

    // Ambient snowfall
    for (const sf of snowflakes) {
      ctx.fillStyle = `rgba(230, 248, 255, ${sf.alpha})`;
      ctx.fillRect(Math.round(sf.x), Math.round(sf.y), sf.size, sf.size);
    }

    // Score popups
    ctx.font = 'bold 7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const pp of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
      ctx.fillStyle = '#091220';
      ctx.fillText(pp.text, Math.round(pp.x) + 1, Math.round(pp.y) + 1);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, Math.round(pp.x), Math.round(pp.y));
      ctx.restore();
    }
  }

  function drawCursorTool() {
    if (!pointer.inside) return;
    const sprite = textures.tools[currentTool];
    if (!sprite) return;

    ctx.save();
    ctx.translate(Math.round(pointer.x), Math.round(pointer.y));

    // Punchy Minecraft-style pickaxe swing rotation
    const swingAngle = swingAnim > 0 ? -Math.sin(swingAnim * Math.PI) * 0.95 : 0;
    ctx.rotate(swingAngle);
    ctx.drawImage(sprite, -3, -15, 20, 20);
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const sx = Math.round((Math.random() - 0.5) * 2 * shakeAmp);
      const sy = Math.round((Math.random() - 0.5) * 2 * shakeAmp);
      ctx.translate(sx, sy);
    }

    drawBackground();
    drawGrid();
    drawEntities();
    drawCursorTool();
    ctx.restore();
  }

  function loop(ts) {
    if (paused) return;
    if (!lastFrameTime) lastFrameTime = ts;
    const dt = Math.min(0.05, (ts - lastFrameTime) / 1000);
    lastFrameTime = ts;

    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (rafId !== null) return;
    paused = false;
    lastFrameTime = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    paused = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // Rush mode helpers
  function startRush() {
    mode = 'rush';
    rushTimeLeft = 60;
    rushActive = true;
    score = 0;
    iciclesSnapped = 0;
    iceChipped = 0;
    combo = 0;
    comboTimer = 0;
    elModeLabel.textContent = '60S RUSH';
    elRushOverlay.hidden = true;
    generateFormation();
    updateHUD();
  }

  function startZen() {
    mode = 'zen';
    rushActive = false;
    elModeLabel.textContent = 'ZEN MODE';
    elRushOverlay.hidden = true;
    updateHUD();
  }

  function finishRush() {
    if (score > rushBest) {
      rushBest = score;
      localStorage.setItem('icicle_chipper_best', String(rushBest));
    }
    elRushScore.textContent = String(score);
    elRushIcicles.textContent = String(iciclesSnapped);
    elRushIce.textContent = String(iceChipped);
    elRushBest.textContent = String(rushBest);
    elRushOverlay.hidden = false;
    audio.playGem();
  }

  function selectTool(toolKey) {
    if (!TOOLS[toolKey]) return;
    currentTool = toolKey;
    document.querySelectorAll('.hotbar-slot').forEach((btn) => {
      const isActive = btn.dataset.tool === toolKey;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
    });
    elToolTip.textContent = TOOLS[toolKey].tip;
  }

  // Coordinate mapping from client viewport to internal 384x216 pixel space
  function updatePointerPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * W;
    pointer.y = ((clientY - rect.top) / rect.height) * H;
  }

  // Pointer events (unified mouse + touch)
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    updatePointerPos(e.clientX, e.clientY);
    pointer.inside = true;
    pointer.down = true;
    performToolAction(pointer.x, pointer.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    updatePointerPos(e.clientX, e.clientY);
    pointer.inside = true;
  });

  canvas.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  canvas.addEventListener('pointercancel', () => {
    pointer.down = false;
  });

  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
    pointer.down = false;
  });

  // UI buttons
  document.querySelectorAll('.hotbar-slot').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      selectTool(btn.dataset.tool);
    });
  });

  document.getElementById('btn-scene').addEventListener('click', () => {
    audio.unlock();
    sceneIdx = (sceneIdx + 1) % SCENES.length;
    elSceneLabel.textContent = SCENES[sceneIdx].name;
    generateFormation();
    audio.playChip(0.4, 1.0);
  });

  document.getElementById('btn-mode').addEventListener('click', () => {
    audio.unlock();
    if (mode === 'zen') startRush();
    else startZen();
  });

  document.getElementById('btn-regrow').addEventListener('click', () => {
    audio.unlock();
    generateFormation();
    audio.playShatter(0.75);
  });

  elSoundBtn.addEventListener('click', () => {
    const next = !audio.enabled;
    audio.setEnabled(next);
    elSoundBtn.textContent = next ? '🔊' : '🔇';
    elSoundBtn.setAttribute('aria-pressed', String(next));
    if (next) {
      audio.unlock();
      audio.playChip(0.5, 1.0);
    }
  });

  document.getElementById('btn-rush-again').addEventListener('click', () => {
    audio.unlock();
    startRush();
  });

  document.getElementById('btn-rush-zen').addEventListener('click', () => {
    startZen();
    generateFormation();
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === '1') selectTool('iron');
    else if (e.key === '2') selectTool('diamond');
    else if (e.key === '3') selectTool('hammer');
    else if (e.key === '4') selectTool('snowball');
    else if (e.key.toLowerCase() === 'r') {
      audio.unlock();
      generateFormation();
      audio.playShatter(0.75);
    } else if (e.key.toLowerCase() === 's') {
      sceneIdx = (sceneIdx + 1) % SCENES.length;
      elSceneLabel.textContent = SCENES[sceneIdx].name;
      generateFormation();
    } else if (e.key.toLowerCase() === 'm') {
      elSoundBtn.click();
    }
  });

  // Efficient background processing: pause animation when off-screen or tab hidden
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  stageWrap.addEventListener('contentvisibilityautostatechange', (e) => {
    if (e.skipped) stopLoop();
    else startLoop();
  });

  // Boot
  populateHotbarIcons();
  initSnowflakes();
  generateFormation();
  updateHUD();
  startLoop();
})();
