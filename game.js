/**
 * ICICLE CHIPPER — Main Game Simulation & Pixel Renderer
 * Grid: 24 columns x 13 rows (384 x 216 internal pixel resolution, 16px tiles)
 */
(() => {
  const TILE = 16;
  const COLS = 24;
  const ROWS = 13;
  const W = COLS * TILE; // 384
  const H = 216;
  const FLOOR_Y = H - 14;

  const HAMMER_THRESHOLD = 12; // consecutive pickaxe combo hits required
  const HAMMER_DURATION = 10.0; // seconds unlocked

  const BLOCK_DEFS = {
    ice:    { hp: 2, hardness: 1.0, points: 10, breakable: true, isIce: true },
    packed: { hp: 4, hardness: 1.3, points: 25, breakable: true, isIce: true },
    blue:   { hp: 7, hardness: 1.65, points: 55, breakable: true, isIce: true },
    icicle: { hp: 2, hardness: 0.9, points: 15, breakable: true, isIcicle: true },
    stone:  { hp: 999, hardness: 2.0, points: 0, breakable: false, anchor: true },
    spruce: { hp: 999, hardness: 2.0, points: 0, breakable: false, anchor: true },
  };

  const TOOLS = {
    iron:     { name: 'IRON ICE PICK', damage: 1, cooldown: 0.14, splash: 0, isPickaxe: true, tip: 'IRON ICE PICK — Crisp chipping & builds Hammer combo!' },
    diamond:  { name: 'DIAMOND PICKAXE', damage: 2, cooldown: 0.12, splash: 1, isPickaxe: true, tip: 'DIAMOND PICKAXE — Cuts dense crystal fast & builds Hammer combo!' },
    hammer:   { name: 'FROST HAMMER', damage: 3, cooldown: 0.34, splash: 2, isPickaxe: false, tip: 'FROST HAMMER — Heavy shockwave! Unlocked for 10s via 12 pickaxe combo hits.' },
    snowball: { name: 'SNOWBALL TOSS', damage: 2, cooldown: 0.22, splash: 0, isPickaxe: false, tip: 'SNOWBALL TOSS — Launch snowballs to knock down hanging icicles!' },
  };

  const SCENES = [
    {
      id: 'ice',
      name: 'GLACIER CAVE',
      skyTop: '#0b1830',
      skyMid: '#152e52',
      skyBot: '#21476e',
      mountainCol: '#183252',
      aurora: true,
      ambientKind: 'snow',
      dripCol: '#c2f3ff',
      shockCol: '180, 245, 255',
      shardPalette: ['#9ee6ff', '#d8fbff', '#ffffff', '#63bce8'],
      tiles: {
        ice: 'ice', packed: 'packed', blue: 'blue',
        anchor: 'stone', floor: 'snow',
        icicle_base: 'icicle_base', icicle_mid: 'icicle_mid',
        icicle_tip: 'icicle_tip', icicle_single: 'icicle_single',
      },
    },
    {
      id: 'fire',
      name: 'FIRE CALDERA',
      skyTop: '#1f080d',
      skyMid: '#471216',
      skyBot: '#7d2415',
      mountainCol: '#360d12',
      aurora: false,
      ambientKind: 'embers',
      dripCol: '#ffb84d',
      shockCol: '255, 170, 75',
      shardPalette: ['#ff9a3c', '#ffd966', '#ff5722', '#fff0b3'],
      tiles: {
        ice: 'fire_1', packed: 'fire_2', blue: 'fire_3',
        anchor: 'fire_anchor', floor: 'fire_floor',
        icicle_base: 'fire_icicle_base', icicle_mid: 'fire_icicle_mid',
        icicle_tip: 'fire_icicle_tip', icicle_single: 'fire_icicle_single',
      },
    },
    {
      id: 'earth',
      name: 'EARTH CAVERN',
      skyTop: '#14110f',
      skyMid: '#26201b',
      skyBot: '#3d332a',
      mountainCol: '#241e19',
      aurora: false,
      ambientKind: 'dust',
      dripCol: '#d9c5a0',
      shockCol: '235, 205, 155',
      shardPalette: ['#e3c698', '#c28b5e', '#b388e3', '#f5e4c6'],
      tiles: {
        ice: 'earth_1', packed: 'earth_2', blue: 'earth_3',
        anchor: 'earth_anchor', floor: 'earth_floor',
        icicle_base: 'earth_icicle_base', icicle_mid: 'earth_icicle_mid',
        icicle_tip: 'earth_icicle_tip', icicle_single: 'earth_icicle_single',
      },
    },
    {
      id: 'forest',
      name: 'FOREST CANOPY',
      skyTop: '#081c19',
      skyMid: '#12382f',
      skyBot: '#1f5745',
      mountainCol: '#0f2b22',
      aurora: false,
      ambientKind: 'fireflies',
      dripCol: '#a8f5c8',
      shockCol: '130, 245, 175',
      shardPalette: ['#7be39d', '#b8f7cb', '#45b578', '#e8fff0'],
      tiles: {
        ice: 'forest_1', packed: 'forest_2', blue: 'forest_3',
        anchor: 'forest_anchor', floor: 'forest_floor',
        icicle_base: 'forest_icicle_base', icicle_mid: 'forest_icicle_mid',
        icicle_tip: 'forest_icicle_tip', icicle_single: 'forest_icicle_single',
      },
    },
    {
      id: 'cabin',
      name: 'CABIN EAVES',
      skyTop: '#132445',
      skyMid: '#244775',
      skyBot: '#4674a3',
      mountainCol: '#1b385c',
      aurora: false,
      ambientKind: 'snow',
      dripCol: '#c2f3ff',
      shockCol: '180, 245, 255',
      shardPalette: ['#9ee6ff', '#d8fbff', '#ffffff', '#63bce8'],
      tiles: {
        ice: 'ice', packed: 'packed', blue: 'blue',
        anchor: 'spruce', floor: 'snow',
        icicle_base: 'icicle_base', icicle_mid: 'icicle_mid',
        icicle_tip: 'icicle_tip', icicle_single: 'icicle_single',
      },
    },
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
  const elModeLabel = document.getElementById('mode-label');
  const elStartHint = document.getElementById('start-hint');
  const elToolTip = document.getElementById('tool-tip');
  const elSoundBtn = document.getElementById('btn-sound');
  const elSlotHammer = document.getElementById('slot-hammer');
  const elHammerBadge = document.getElementById('hammer-badge');
  const elHammerMeter = document.getElementById('hammer-meter');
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
  let lastPickaxe = 'iron';
  let mode = 'zen'; // 'zen' | 'rush'
  let rushTimeLeft = 60;
  let rushActive = false;
  function readBestScore() {
    try {
      return Number(localStorage.getItem('icicle_chipper_best') || '0') || 0;
    } catch {
      return 0;
    }
  }

  function writeBestScore(val) {
    try {
      localStorage.setItem('icicle_chipper_best', String(val));
    } catch {
      // Ignore storage errors under strict privacy settings
    }
  }

  let rushBest = readBestScore();

  let score = 0;
  let iciclesSnapped = 0;
  let iceChipped = 0;
  let combo = 0;
  let comboTimer = 0;
  let hasInteracted = false;

  // Pickaxe combo -> 10-second Hammer unlock state
  let hammerCharge = 0;
  let hammerTimeLeft = 0; // > 0 means unlocked

  // Entities
  let fallingBodies = [];
  let snowballs = [];
  let particles = [];
  let popups = [];
  let ambientMotes = [];
  let waterDrips = [];
  let shockwaves = [];

  // Pointer & animation state
  const pointer = { x: W / 2, y: H / 2, inside: false, down: false };
  let swingAnim = 0;
  let chipCooldown = 0;
  let shakeTime = 0;
  let shakeAmp = 0;
  let regrowDelay = -1;
  let timeAcc = 0;

  let rafId = null;
  let lastFrameTime = 0;
  let paused = false;

  function activeScene() {
    return SCENES[sceneIdx];
  }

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

  function initAmbientMotes() {
    ambientMotes = [];
    for (let i = 0; i < 42; i++) {
      ambientMotes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vy: 10 + Math.random() * 18,
        vx: -4 + Math.random() * 8,
        size: Math.random() < 0.28 ? 2 : 1,
        alpha: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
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
    const sc = activeScene().id;
    const r = Math.random();
    if (sc === 'fire') return r < 0.55 ? 'gold' : 'amethyst';
    if (sc === 'earth') return r < 0.5 ? 'amethyst' : 'gold';
    if (sc === 'forest') return r < 0.65 ? 'emerald' : 'gold';
    if (r < 0.38) return 'diamond';
    if (r < 0.65) return 'emerald';
    if (r < 0.85) return 'amethyst';
    return 'gold';
  }

  function generateFormation() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    fallingBodies = [];
    snowballs = [];
    shockwaves = [];
    waterDrips = [];
    regrowDelay = -1;

    const sc = activeScene().id;

    if (sc === 'ice') {
      for (let c = 0; c < COLS; c++) {
        grid[0][c] = makeCell('stone');
        if (c < 3 || c > COLS - 4 || Math.random() < 0.38) {
          grid[1][c] = makeCell('stone');
        }
      }
      for (let c = 1; c < COLS - 1; c++) {
        const startR = grid[1][c] ? 2 : 1;
        const depth = 2 + Math.floor(Math.random() * 3) + (c < 4 || c > COLS - 5 ? 2 : 0);
        for (let r = startR; r < Math.min(startR + depth, 6); r++) {
          const roll = Math.random();
          const type = r === startR && roll < 0.32 ? 'blue' : roll < 0.62 ? 'packed' : 'ice';
          grid[r][c] = makeCell(type, { gem: maybeGem(type === 'blue' ? 0.28 : 0.08) });
        }
      }
      addHangingIcicles(0.78, 2, 5);
    } else if (sc === 'fire') {
      // Volcanic basalt arch with glowing magma crystal clusters & long lava stalactites
      for (let c = 0; c < COLS; c++) {
        grid[0][c] = makeCell('stone');
      }
      for (let r = 1; r < 5; r++) {
        grid[r][0] = makeCell('stone');
        grid[r][COLS - 1] = makeCell('stone');
      }
      for (let c = 1; c < COLS - 1; c++) {
        const norm = Math.abs((c - (COLS - 1) / 2) / ((COLS - 1) / 2));
        const archDepth = Math.round(1.5 + norm * norm * 3.8);
        for (let r = 1; r <= archDepth; r++) {
          const roll = Math.random();
          const type = r === 1 && roll < 0.45 ? 'blue' : roll < 0.55 ? 'packed' : 'ice';
          grid[r][c] = makeCell(type, { gem: maybeGem(0.14) });
        }
      }
      addHangingIcicles(0.84, 2, 5);
    } else if (sc === 'earth') {
      // Deep stepped cavern strata with amethyst geodes and limestone stalactites
      for (let c = 0; c < COLS; c++) {
        grid[0][c] = makeCell('stone');
        if (Math.sin(c * 0.55) > 0.2) grid[1][c] = makeCell('stone');
      }
      for (let c = 1; c < COLS - 1; c++) {
        const startR = grid[1][c] ? 2 : 1;
        const depth = 2 + Math.floor(Math.abs(Math.cos(c * 0.4)) * 3);
        for (let r = startR; r < Math.min(startR + depth, 6); r++) {
          const type = r === startR ? 'blue' : r === startR + 1 ? 'packed' : 'ice';
          grid[r][c] = makeCell(type, { gem: maybeGem(type === 'blue' ? 0.24 : 0.09) });
        }
      }
      addHangingIcicles(0.8, 2, 5);
    } else if (sc === 'forest') {
      // Overhanging leafy canopy branches with emerald dew crystals & vine icicles
      for (let c = 0; c < COLS; c++) {
        grid[0][c] = makeCell('stone');
        if (c % 5 === 0 || c % 5 === 1 || c < 2 || c > COLS - 3) {
          grid[1][c] = makeCell('stone');
        }
      }
      for (let c = 1; c < COLS - 1; c++) {
        const startR = grid[1][c] ? 2 : 1;
        const depth = 1 + Math.floor(Math.random() * 3);
        for (let r = startR; r < Math.min(startR + depth, 5); r++) {
          const roll = Math.random();
          const type = roll < 0.25 ? 'blue' : roll < 0.58 ? 'packed' : 'ice';
          grid[r][c] = makeCell(type, { gem: maybeGem(0.16) });
        }
      }
      addHangingIcicles(0.88, 2, 6);
    } else {
      // Cabin eaves
      for (let c = 0; c < COLS; c++) {
        const roofRow = c < 2 || c > COLS - 3 ? 2 : 1;
        for (let r = 0; r <= roofRow; r++) {
          grid[r][c] = makeCell('spruce');
        }
        const iceDepth = 1 + (Math.random() < 0.55 ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0);
        for (let k = 1; k <= iceDepth; k++) {
          const rr = roofRow + k;
          if (rr < 6) {
            const t = Math.random() < 0.2 ? 'blue' : Math.random() < 0.5 ? 'packed' : 'ice';
            grid[rr][c] = makeCell(t, { gem: maybeGem(0.09) });
          }
        }
      }
      addHangingIcicles(0.88, 2, 5);
    }
  }

  function addHangingIcicles(chance, minLen, maxLen) {
    for (let c = 1; c < COLS - 1; c++) {
      let bottomR = -1;
      for (let r = 0; r < ROWS - 2; r++) {
        if (grid[r][c]) bottomR = r;
      }
      if (bottomR >= 0 && Math.random() < chance) {
        const len = minLen + Math.floor(Math.random() * (maxLen - minLen + 1));
        for (let k = 1; k <= len; k++) {
          if (bottomR + k < ROWS - 2) {
            grid[bottomR + k][c] = makeCell('icicle');
          }
        }
      }
    }
  }

  function updateHammerUI() {
    const unlocked = hammerTimeLeft > 0;
    elSlotHammer.classList.toggle('locked', !unlocked);
    elSlotHammer.classList.toggle('unlocked', unlocked);
    elSlotHammer.setAttribute('aria-disabled', String(!unlocked));

    if (unlocked) {
      elHammerBadge.textContent = `⚡ ${hammerTimeLeft.toFixed(1)}s`;
      const pct = Math.max(0, Math.min(100, (hammerTimeLeft / HAMMER_DURATION) * 100));
      elHammerMeter.style.width = `${pct}%`;
    } else {
      elHammerBadge.textContent = `🔒 ${hammerCharge}/${HAMMER_THRESHOLD}`;
      const pct = Math.max(0, Math.min(100, (hammerCharge / HAMMER_THRESHOLD) * 100));
      elHammerMeter.style.width = `${pct}%`;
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

    updateHammerUI();
  }

  function addScore(pts, x, y, labelOverride = null) {
    combo = Math.min(25, combo + 1);
    comboTimer = 2.4;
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

  function recordPickaxeHit(px, py) {
    // Only build charge when Hammer is not currently unlocked
    if (hammerTimeLeft > 0) return;

    comboTimer = Math.max(comboTimer, 2.6);
    hammerCharge = Math.min(HAMMER_THRESHOLD, hammerCharge + 1);

    if (hammerCharge >= HAMMER_THRESHOLD) {
      hammerTimeLeft = HAMMER_DURATION;
      hammerCharge = 0;
      audio.playHammerUnlock();
      selectTool('hammer');
      popups.push({
        x: Math.max(70, Math.min(W - 70, px)),
        y: Math.max(26, py - 14),
        vy: -16,
        life: 1.35,
        maxLife: 1.35,
        text: 'HAMMER UNLOCKED! 10s',
        color: '#ffd95a',
      });
      elToolTip.textContent = 'FROST HAMMER ACTIVE FOR 10s — Smash away!';
    }
    updateHammerUI();
  }

  function spawnIceParticles(cx, cy, count = 10, speed = 75, overrideColor = null) {
    const palette = overrideColor ? [overrideColor, '#ffffff', '#ffd95a'] : activeScene().shardPalette;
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

    spawnIceParticles(cx, cy, def.isIcicle ? 10 : 14, 82);
    addScore(def.points, cx, cy - 4);
    triggerShake(def.isIcicle ? 1.8 : 2.5, 0.1);

    if (cell.gem) {
      audio.playGem();
      spawnIceParticles(cx, cy, 14, 95, '#ffd95a');
      addScore(75, cx, cy - 14, `GEM +${75 * (combo >= 4 ? 2 : 1)}`);
    }

    if (cause !== 'fall') {
      detachUnsupported();
      checkFormationCleared();
    }
  }

  function detachUnsupported() {
    const supported = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const queue = [];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (cell && BLOCK_DEFS[cell.type].anchor) {
          supported[r][c] = true;
          queue.push([r, c]);
        }
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const curr = grid[r][c];
      const currDef = BLOCK_DEFS[curr.type];

      if (r + 1 < ROWS && grid[r + 1][c] && !supported[r + 1][c]) {
        supported[r + 1][c] = true;
        queue.push([r + 1, c]);
      }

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
    if (fallingBodies.length > 0) return;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] && BLOCK_DEFS[grid[r][c].type].breakable) {
          return;
        }
      }
    }
    if (regrowDelay < 0) {
      regrowDelay = 1.35;
      const nextScene = SCENES[(sceneIdx + 1) % SCENES.length];
      popups.push({
        x: W / 2,
        y: H / 2 - 16,
        vy: -8,
        life: 1.35,
        maxLife: 1.35,
        text: 'LEVEL CLEARED!',
        color: '#ffd95a',
      });
      popups.push({
        x: W / 2,
        y: H / 2 - 2,
        vy: -8,
        life: 1.35,
        maxLife: 1.35,
        text: `NEXT: ${nextScene.name}`,
        color: '#8ceeff',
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
      spawnIceParticles(cx, cy, 5, 55);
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

    // Safety guard: if hammer expired, revert to last pickaxe
    if (currentTool === 'hammer' && hammerTimeLeft <= 0) {
      selectTool(lastPickaxe);
    }

    const tool = TOOLS[currentTool];
    swingAnim = 1.0;
    chipCooldown = tool.cooldown;

    if (currentTool === 'snowball') {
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

      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const dist = Math.abs(dr) + Math.abs(dc);
          const dmg = dist === 0 ? tool.damage : dist === 1 ? 2 : 1;
          damageCell(r + dr, c + dc, dmg, false);
        }
      }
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
    if (hit) {
      recordPickaxeHit(px, py);
      if (tool.splash > 0) {
        const adj = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
        const [ar, ac] = adj[Math.floor(Math.random() * adj.length)];
        if (ar >= 0 && ar < ROWS && ac >= 0 && ac < COLS && grid[ar][ac] && BLOCK_DEFS[grid[ar][ac].type].breakable) {
          damageCell(ar, ac, 1, false);
        }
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
        if (hammerTimeLeft <= 0 && hammerCharge > 0) {
          hammerCharge = 0;
        }
        updateHUD();
      }
    }

    // 10-second Frost Hammer unlock countdown
    if (hammerTimeLeft > 0) {
      hammerTimeLeft -= dt;
      if (hammerTimeLeft <= 0) {
        hammerTimeLeft = 0;
        hammerCharge = 0;
        audio.playHammerExpire();
        if (currentTool === 'hammer') {
          selectTool(lastPickaxe);
        }
        popups.push({
          x: W / 2,
          y: H - 30,
          vy: -14,
          life: 1.0,
          maxLife: 1.0,
          text: 'HAMMER LOCKED',
          color: '#9ab2cc',
        });
      }
      updateHammerUI();
    }

    if (regrowDelay > 0) {
      regrowDelay -= dt;
      if (regrowDelay <= 0) {
        const nextScene = SCENES[(sceneIdx + 1) % SCENES.length];
        selectSceneById(nextScene.id);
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

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        if (cell.wobble > 0) cell.wobble = Math.max(0, cell.wobble - dt * 6);
        if (cell.type === 'icicle' && (r + 1 >= ROWS || !grid[r + 1][c])) {
          if (Math.random() < dt * 0.22) {
            waterDrips.push({ x: c * TILE + 8, y: r * TILE + 14, vy: 28 });
          }
        }
      }
    }

    for (let i = waterDrips.length - 1; i >= 0; i--) {
      const d = waterDrips[i];
      d.vy += 240 * dt;
      d.y += d.vy * dt;
      if (d.y >= FLOOR_Y) waterDrips.splice(i, 1);
    }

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
        spawnIceParticles(sb.x, sb.y, 8, 65, '#ffffff');
        hit = true;
      }
      if (hit || sb.x < -16 || sb.x > W + 16 || sb.y > FLOOR_Y) {
        snowballs.splice(i, 1);
      }
    }

    for (let i = fallingBodies.length - 1; i >= 0; i--) {
      const b = fallingBodies[i];
      b.vy += 420 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * dt;

      const bottomY = b.kind === 'icicle' ? b.y + b.segments.length * TILE : b.y + TILE;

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
            spawnIceParticles(b.x + 8, FLOOR_Y - 4 - s * 6, 9, 98);
          }
          addScore(len * 18, b.x + 8, FLOOR_Y - 14, `SHATTER +${len * 18}`);
        } else {
          const def = BLOCK_DEFS[b.cell.type];
          audio.playShatter(1.2);
          triggerShake(2.8, 0.12);
          spawnIceParticles(b.x + 8, FLOOR_Y - 6, 16, 105);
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

      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) shockwaves.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.y += pp.vy * dt;
      pp.life -= dt;
      if (pp.life <= 0) popups.splice(i, 1);
    }

    const kind = activeScene().ambientKind;
    for (const m of ambientMotes) {
      if (kind === 'embers') {
        m.y -= m.vy * 1.15 * dt;
        m.x += Math.sin(timeAcc * 2.2 + m.phase) * 10 * dt;
        if (m.y < -2) {
          m.y = FLOOR_Y;
          m.x = Math.random() * W;
        }
      } else if (kind === 'fireflies') {
        m.x += Math.cos(timeAcc * 1.1 + m.phase) * 8 * dt;
        m.y += Math.sin(timeAcc * 1.6 + m.phase) * 6 * dt;
      } else if (kind === 'dust') {
        m.y += m.vy * 0.35 * dt;
        m.x += Math.sin(timeAcc * 0.8 + m.phase) * 4 * dt;
        if (m.y > FLOOR_Y) {
          m.y = 4;
          m.x = Math.random() * W;
        }
      } else {
        m.y += m.vy * dt;
        m.x += (m.vx + Math.sin(timeAcc * 1.2 + m.y * 0.05) * 6) * dt;
        if (m.y > H) {
          m.y = -2;
          m.x = Math.random() * W;
        }
      }
      if (m.x < 0) m.x += W;
      if (m.x > W) m.x -= W;
    }
  }

  function getTileSprite(cellType) {
    const map = activeScene().tiles;
    if (cellType === 'stone' || cellType === 'spruce') return textures.tiles[map.anchor];
    return textures.tiles[map[cellType] || cellType];
  }

  function getIcicleSprite(r, c) {
    const map = activeScene().tiles;
    const above = r > 0 && grid[r - 1][c] && grid[r - 1][c].type === 'icicle';
    const below = r + 1 < ROWS && grid[r + 1][c] && grid[r + 1][c].type === 'icicle';
    if (!above && !below) return textures.tiles[map.icicle_single];
    if (!above && below) return textures.tiles[map.icicle_base];
    if (above && below) return textures.tiles[map.icicle_mid];
    return textures.tiles[map.icicle_tip];
  }

  function drawBackground() {
    const sc = activeScene();
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, sc.skyTop);
    grad.addColorStop(0.55, sc.skyMid);
    grad.addColorStop(1, sc.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Stars or cavern glints
    ctx.fillStyle = sc.id === 'fire'
      ? 'rgba(255, 165, 80, 0.35)'
      : sc.id === 'forest'
        ? 'rgba(180, 255, 195, 0.45)'
        : 'rgba(220, 245, 255, 0.55)';
    for (let i = 0; i < 24; i++) {
      const sx = (i * 53 + 17) % W;
      const sy = (i * 29 + 11) % 90;
      if (Math.sin(timeAcc * 2.5 + i) > 0.2) ctx.fillRect(sx, sy, 1, 1);
    }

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

    // Distant themed mountains / volcanic peaks / forest hills
    ctx.fillStyle = sc.mountainCol;
    const peaks = [
      [0, 166, 65, 118, 130, 166],
      [90, 170, 175, 108, 260, 170],
      [210, 168, 300, 116, 390, 168],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of peaks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    }

    // Themed pixelated ground floor
    const floorTile = textures.tiles[sc.tiles.floor];
    for (let c = 0; c < COLS; c++) {
      ctx.drawImage(floorTile, c * TILE, FLOOR_Y);
    }
  }

  function drawGrid() {
    const hoverC = Math.floor(pointer.x / TILE);
    const hoverR = Math.floor(pointer.y / TILE);
    const scId = activeScene().id;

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
          ctx.drawImage(getTileSprite(cell.type), x, y);
          if (scId === 'cabin' && r === 0) {
            ctx.drawImage(textures.tiles.snow_top, x, y);
          }
        }

        if (cell.gem) {
          ctx.save();
          ctx.globalAlpha = 0.72 + Math.sin(timeAcc * 4 + cell.shimmer) * 0.2;
          ctx.drawImage(textures.gems[cell.gem], x, y);
          ctx.restore();
        }

        if (cell.hp < cell.maxHp) {
          const dmgRatio = 1 - cell.hp / cell.maxHp;
          const stageIdx = Math.min(textures.cracks.length - 1, Math.floor(dmgRatio * textures.cracks.length));
          ctx.drawImage(textures.cracks[stageIdx], x, y);
        }

        if (BLOCK_DEFS[cell.type].breakable && Math.sin(timeAcc * 2.2 + cell.shimmer) > 0.94) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.fillRect(x + 4, y + 3, 2, 2);
        }

        if (pointer.inside && r === hoverR && c === hoverC && BLOCK_DEFS[cell.type].breakable) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
        }
      }
    }
  }

  function drawEntities() {
    const sc = activeScene();
    const map = sc.tiles;

    for (const b of fallingBodies) {
      ctx.save();
      if (b.kind === 'icicle') {
        const h = b.segments.length * TILE;
        ctx.translate(b.x + TILE / 2, b.y + h / 2);
        ctx.rotate(b.rot);
        for (let s = 0; s < b.segments.length; s++) {
          let sprite = textures.tiles[map.icicle_mid];
          if (b.segments.length === 1) sprite = textures.tiles[map.icicle_single];
          else if (s === 0) sprite = textures.tiles[map.icicle_base];
          else if (s === b.segments.length - 1) sprite = textures.tiles[map.icicle_tip];
          ctx.drawImage(sprite, -TILE / 2, -h / 2 + s * TILE);
        }
      } else {
        ctx.translate(b.x + TILE / 2, b.y + TILE / 2);
        ctx.rotate(b.rot);
        ctx.drawImage(getTileSprite(b.cell.type), -TILE / 2, -TILE / 2);
        if (b.cell.gem) {
          ctx.drawImage(textures.gems[b.cell.gem], -TILE / 2, -TILE / 2);
        }
      }
      ctx.restore();
    }

    ctx.fillStyle = sc.dripCol;
    for (const d of waterDrips) {
      ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 2);
    }

    for (const sb of snowballs) {
      ctx.drawImage(textures.tools.snowball, Math.round(sb.x - 6), Math.round(sb.y - 6), 12, 12);
    }

    for (const sw of shockwaves) {
      ctx.save();
      ctx.strokeStyle = `rgba(${sc.shockCol}, ${(sw.life / sw.maxLife) * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(sw.x), Math.round(sw.y), Math.round(sw.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.35));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      ctx.restore();
    }

    // Themed ambient particles
    for (const m of ambientMotes) {
      if (sc.ambientKind === 'embers') {
        ctx.fillStyle = m.size > 1 ? `rgba(255, 200, 75, ${m.alpha})` : `rgba(255, 105, 40, ${m.alpha})`;
      } else if (sc.ambientKind === 'fireflies') {
        const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeAcc * 4 + m.phase));
        ctx.fillStyle = `rgba(190, 255, 120, ${pulse * m.alpha})`;
      } else if (sc.ambientKind === 'dust') {
        ctx.fillStyle = `rgba(215, 195, 165, ${m.alpha * 0.65})`;
      } else {
        ctx.fillStyle = `rgba(230, 248, 255, ${m.alpha})`;
      }
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
    }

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

    const px = Math.round(pointer.x);
    const py = Math.round(pointer.y);

    // Crisp pixel crosshair at the exact target point
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(px - 3, py - 1, 7, 3);
    ctx.fillRect(px - 1, py - 3, 3, 7);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 2, py, 5, 1);
    ctx.fillRect(px, py - 2, 1, 5);

    ctx.save();
    ctx.translate(px, py);

    if (currentTool === 'snowball') {
      const bounce = swingAnim > 0 ? Math.sin(swingAnim * Math.PI) * 3 : 0;
      ctx.drawImage(sprite, -8, -8 - bounce, 16, 16);
    } else {
      // Pivot at handle grip (bottom-right) so the striking tip/face sits directly on (px, py)
      const pivotX = 11;
      const pivotY = 11;
      const swingAngle = swingAnim > 0 ? -Math.sin(swingAnim * Math.PI) * 0.75 : 0;

      ctx.translate(pivotX, pivotY);
      ctx.rotate(swingAngle);
      ctx.translate(-pivotX, -pivotY);

      // Mirror horizontally: handle extends down-right, striking point lands on (0, 0)
      ctx.scale(-1, 1);
      if (currentTool === 'hammer') {
        ctx.drawImage(sprite, -15, -4, 20, 20);
      } else {
        ctx.drawImage(sprite, -16, -4, 20, 20);
      }
    }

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

  function startRush() {
    mode = 'rush';
    rushTimeLeft = 60;
    rushActive = true;
    score = 0;
    iciclesSnapped = 0;
    iceChipped = 0;
    combo = 0;
    comboTimer = 0;
    hammerCharge = 0;
    hammerTimeLeft = 0;
    if (currentTool === 'hammer') selectTool(lastPickaxe);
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
      writeBestScore(rushBest);
    }
    elRushScore.textContent = String(score);
    elRushIcicles.textContent = String(iciclesSnapped);
    elRushIce.textContent = String(iceChipped);
    elRushBest.textContent = String(rushBest);
    elRushOverlay.hidden = false;
    audio.playGem();
  }

  function selectSceneById(sceneId) {
    const idx = SCENES.findIndex((s) => s.id === sceneId);
    if (idx < 0) return;
    sceneIdx = idx;
    document.querySelectorAll('.theme-btn').forEach((btn) => {
      const isActive = btn.dataset.scene === sceneId;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
    });
    generateFormation();
  }

  function selectTool(toolKey) {
    if (!TOOLS[toolKey]) return;

    if (toolKey === 'hammer' && hammerTimeLeft <= 0) {
      audio.playLocked();
      elToolTip.textContent = `HAMMER LOCKED — Land ${HAMMER_THRESHOLD - hammerCharge} more pickaxe combo hits to unlock for 10s!`;
      return;
    }

    currentTool = toolKey;
    if (TOOLS[toolKey].isPickaxe) {
      lastPickaxe = toolKey;
    }

    document.querySelectorAll('.hotbar-slot').forEach((btn) => {
      const isActive = btn.dataset.tool === toolKey;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-checked', String(isActive));
    });
    elToolTip.textContent = TOOLS[toolKey].tip;
  }

  function updatePointerPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((clientX - rect.left) / rect.width) * W;
    pointer.y = ((clientY - rect.top) / rect.height) * H;
  }

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on touch/pen/Windows browsers
    }
    updatePointerPos(e.clientX, e.clientY);
    pointer.inside = true;
    pointer.down = true;
    performToolAction(pointer.x, pointer.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    updatePointerPos(e.clientX, e.clientY);
    pointer.inside = true;
  });

  canvas.addEventListener('pointerup', () => { pointer.down = false; });
  canvas.addEventListener('pointercancel', () => { pointer.down = false; });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
    pointer.down = false;
  });

  document.querySelectorAll('.hotbar-slot').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      selectTool(btn.dataset.tool);
    });
  });

  document.querySelectorAll('.theme-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      selectSceneById(btn.dataset.scene);
      audio.playChip(0.45, 1.0);
    });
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
      const next = SCENES[(sceneIdx + 1) % SCENES.length];
      selectSceneById(next.id);
    } else if (e.key.toLowerCase() === 'm') {
      elSoundBtn.click();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  stageWrap.addEventListener('contentvisibilityautostatechange', (e) => {
    if (e.skipped) stopLoop();
    else startLoop();
  });

  populateHotbarIcons();
  initAmbientMotes();
  generateFormation();
  updateHUD();
  startLoop();
})();
