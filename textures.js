/**
 * Procedural 16x16 Minecraft-style pixel art texture & sprite generator.
 * Deterministic seeded PRNG ensures crisp, authentic, repeatable pixel blocks.
 */
class PixelTextures {
  constructor() {
    this.tiles = {};
    this.cracks = [];
    this.tools = {};
    this.gems = {};
    this._generateAll();
  }

  _rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  _makeCanvas(w = 16, h = 16) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  _px(ctx, x, y, color, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  _generateAll() {
    // ── Ice / Glacier Theme ──
    this.tiles.ice = this._makeIceBlock(101, ['#8adcf7', '#9de6fc', '#79cef0', '#b5f1ff'], '#e6fbff', '#5cb4db', 0.88);
    this.tiles.packed = this._makeIceBlock(202, ['#6aa9e6', '#7cb8f0', '#5b96d4', '#94cbf7'], '#d6f2ff', '#487cb8', 1.0);
    this.tiles.blue = this._makeIceBlock(303, ['#3972d9', '#4986eb', '#2d5ec0', '#63a1ff'], '#b8dcff', '#214696', 1.0);
    this.tiles.stone = this._makeStoneBlock(404);
    this.tiles.spruce = this._makeSpruceBlock(505);
    this.tiles.snow = this._makeSnowBlock(606);
    this.tiles.snow_top = this._makeSnowCap(707);

    this.tiles.icicle_base = this._makeIcicleTile('base');
    this.tiles.icicle_mid = this._makeIcicleTile('mid');
    this.tiles.icicle_tip = this._makeIcicleTile('tip');
    this.tiles.icicle_single = this._makeIcicleTile('single');

    // ── Fire Caldera Theme ──
    this.tiles.fire_1 = this._makeIceBlock(1101, ['#ff9a3c', '#ffb347', '#f07c24', '#ffd06b'], '#fff2b2', '#b84214', 0.94);
    this.tiles.fire_2 = this._makeIceBlock(1202, ['#e04f26', '#f26429', '#c43a18', '#ff8547'], '#ffcf87', '#821c0c', 1.0);
    this.tiles.fire_3 = this._makeIceBlock(1303, ['#4f2036', '#692944', '#3b1528', '#ff642e'], '#ffaa54', '#260b19', 1.0);
    this.tiles.fire_anchor = this._makeThemedStoneBlock(1404, ['#2e222b', '#241a22', '#3a2b36', '#1c141b', '#473340'], '#120b10', '#594152');
    this.tiles.fire_floor = this._makeFloorBlock(1505, ['#38262e', '#2d1e25', '#472f38', '#e6531e'], '#ff8833', '#1c1217');
    this.tiles.fire_icicle_base = this._makeIcicleTile('base', ['#ff9436', '#fff2b2', '#ffd166', '#9e260e', '#d94816', '#ffe48f']);
    this.tiles.fire_icicle_mid = this._makeIcicleTile('mid', ['#ff9436', '#fff2b2', '#ffd166', '#9e260e', '#d94816', '#ffe48f']);
    this.tiles.fire_icicle_tip = this._makeIcicleTile('tip', ['#ff9436', '#fff2b2', '#ffd166', '#9e260e', '#d94816', '#ffe48f']);
    this.tiles.fire_icicle_single = this._makeIcicleTile('single', ['#ff9436', '#fff2b2', '#ffd166', '#9e260e', '#d94816', '#ffe48f']);

    // ── Earth Cavern Theme ──
    this.tiles.earth_1 = this._makeIceBlock(2101, ['#d6b685', '#e3c698', '#c29e6b', '#edd6ae'], '#fff4de', '#8f6f44', 0.96);
    this.tiles.earth_2 = this._makeIceBlock(2202, ['#b07a4f', '#c28b5e', '#99663e', '#d19e73'], '#f0cfa8', '#6b4324', 1.0);
    this.tiles.earth_3 = this._makeIceBlock(2303, ['#7d56a8', '#956bc4', '#65428c', '#b388e3'], '#ebd6ff', '#422861', 1.0);
    this.tiles.earth_anchor = this._makeThemedStoneBlock(2404, ['#5c5349', '#4f473e', '#6b6156', '#423b33', '#786d61'], '#2e2923', '#8c8073');
    this.tiles.earth_floor = this._makeFloorBlock(2505, ['#706354', '#615648', '#807261', '#544a3e'], '#9e8e7b', '#3d352c');
    this.tiles.earth_icicle_base = this._makeIcicleTile('base', ['#c9a473', '#f5e4c6', '#e0c094', '#705332', '#9c774d', '#edd2ab']);
    this.tiles.earth_icicle_mid = this._makeIcicleTile('mid', ['#c9a473', '#f5e4c6', '#e0c094', '#705332', '#9c774d', '#edd2ab']);
    this.tiles.earth_icicle_tip = this._makeIcicleTile('tip', ['#c9a473', '#f5e4c6', '#e0c094', '#705332', '#9c774d', '#edd2ab']);
    this.tiles.earth_icicle_single = this._makeIcicleTile('single', ['#c9a473', '#f5e4c6', '#e0c094', '#705332', '#9c774d', '#edd2ab']);

    // ── Forest Canopy Theme ──
    this.tiles.forest_1 = this._makeIceBlock(3101, ['#7be39d', '#94f0b2', '#61cc85', '#b8f7cb'], '#e8fff0', '#389159', 0.9);
    this.tiles.forest_2 = this._makeIceBlock(3202, ['#45b578', '#56c789', '#359c64', '#70db9f'], '#ccf7de', '#216e44', 1.0);
    this.tiles.forest_3 = this._makeIceBlock(3303, ['#248766', '#2fa17b', '#1a6e52', '#47bf97'], '#a8f0d8', '#114a37', 1.0);
    this.tiles.forest_anchor = this._makeLeafWoodBlock(3404);
    this.tiles.forest_floor = this._makeFloorBlock(3505, ['#4e8f44', '#417d38', '#5ea352', '#386b30'], '#7ec76b', '#3d2a1b');
    this.tiles.forest_icicle_base = this._makeIcicleTile('base', ['#6ee3a0', '#e3ffef', '#a8f5c8', '#24754a', '#42b073', '#c7fae0']);
    this.tiles.forest_icicle_mid = this._makeIcicleTile('mid', ['#6ee3a0', '#e3ffef', '#a8f5c8', '#24754a', '#42b073', '#c7fae0']);
    this.tiles.forest_icicle_tip = this._makeIcicleTile('tip', ['#6ee3a0', '#e3ffef', '#a8f5c8', '#24754a', '#42b073', '#c7fae0']);
    this.tiles.forest_icicle_single = this._makeIcicleTile('single', ['#6ee3a0', '#e3ffef', '#a8f5c8', '#24754a', '#42b073', '#c7fae0']);

    for (let stage = 1; stage <= 7; stage++) {
      this.cracks.push(this._makeCrackOverlay(stage));
    }

    this.gems.diamond = this._makeGemSprite('#5df2ff', '#24b8d6', '#e0ffff', '#0e6d85');
    this.gems.emerald = this._makeGemSprite('#47eb7c', '#1ba84c', '#c8ffda', '#0e5e2a');
    this.gems.gold = this._makeGemSprite('#ffe159', '#d99e1e', '#fff7c2', '#8c5a0b');
    this.gems.amethyst = this._makeGemSprite('#cf82ff', '#9847d6', '#f2d9ff', '#542080');

    this.tools.iron = this._makePickaxeSprite('#d7e2ec', '#9cb0c2', '#ffffff', '#637587');
    this.tools.diamond = this._makePickaxeSprite('#5ef2ff', '#22b8cf', '#d6ffff', '#136e82');
    this.tools.hammer = this._makeHammerSprite();
    this.tools.snowball = this._makeSnowballSprite();
  }

  _makeIceBlock(seed, palette, glint, border, alpha) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    ctx.globalAlpha = alpha;

    // Base mottled pixel noise
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const idx = Math.floor(rand() * palette.length);
        this._px(ctx, x, y, palette[idx]);
      }
    }

    // Minecraft-style crystalline diagonal streaks
    for (let i = 0; i < 4; i++) {
      const sx = 2 + Math.floor(rand() * 10);
      const sy = 2 + Math.floor(rand() * 10);
      const len = 2 + Math.floor(rand() * 4);
      for (let k = 0; k < len; k++) {
        if (sx + k < 15 && sy - k > 0) {
          this._px(ctx, sx + k, sy - k, glint);
        }
      }
    }

    // Subtle crisp border bevel
    ctx.globalAlpha = Math.min(1, alpha + 0.08);
    this._px(ctx, 0, 0, glint, 16, 1);
    this._px(ctx, 0, 0, glint, 1, 16);
    this._px(ctx, 0, 15, border, 16, 1);
    this._px(ctx, 15, 0, border, 1, 16);
    this._px(ctx, 1, 1, glint, 2, 1);
    this._px(ctx, 1, 2, glint, 1, 1);

    return c;
  }

  _makeStoneBlock(seed) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    const shades = ['#475266', '#3d4759', '#525f75', '#343d4d', '#5c6a82'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        this._px(ctx, x, y, shades[Math.floor(rand() * shades.length)]);
      }
    }
    // Horizontal cobble seams
    this._px(ctx, 0, 7, '#272e3b', 16, 1);
    this._px(ctx, 0, 15, '#272e3b', 16, 1);
    this._px(ctx, 8, 0, '#272e3b', 1, 7);
    this._px(ctx, 3, 8, '#272e3b', 1, 7);
    this._px(ctx, 12, 8, '#272e3b', 1, 7);
    // Highlights
    this._px(ctx, 1, 1, '#6b7b96', 6, 1);
    this._px(ctx, 9, 1, '#6b7b96', 6, 1);
    this._px(ctx, 4, 9, '#6b7b96', 7, 1);
    return c;
  }

  _makeSpruceBlock(seed) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    const shades = ['#5c3e26', '#69472c', '#4f341f', '#734e31'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        this._px(ctx, x, y, shades[Math.floor(rand() * shades.length)]);
      }
    }
    // Plank lines
    for (const y of [0, 4, 8, 12]) {
      this._px(ctx, 0, y, '#382314', 16, 1);
      if (y + 1 < 16) this._px(ctx, 0, y + 1, '#7d5636', 16, 1);
    }
    this._px(ctx, 6, 0, '#382314', 1, 4);
    this._px(ctx, 11, 4, '#382314', 1, 4);
    this._px(ctx, 4, 8, '#382314', 1, 4);
    this._px(ctx, 13, 12, '#382314', 1, 4);
    return c;
  }

  _makeSnowBlock(seed) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    const shades = ['#eef8ff', '#e1f2ff', '#d4ebfc', '#f7fcff'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        this._px(ctx, x, y, shades[Math.floor(rand() * shades.length)]);
      }
    }
    // Crisp top snow highlight & soft blue underside
    this._px(ctx, 0, 0, '#ffffff', 16, 2);
    this._px(ctx, 0, 14, '#b8dcf5', 16, 2);
    return c;
  }

  _makeSnowCap(seed) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    // Bottom part is stone/spruce, top 5-7px is snowy overhang
    for (let x = 0; x < 16; x++) {
      const drip = 4 + Math.floor((Math.sin(x * 0.9) + 1) * 1.4 + rand() * 1.5);
      for (let y = 0; y < drip; y++) {
        this._px(ctx, x, y, y < 2 ? '#ffffff' : y === drip - 1 ? '#b7daf5' : '#e4f4ff');
      }
    }
    return c;
  }

  _makeThemedStoneBlock(seed, shades, seam, hi) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        this._px(ctx, x, y, shades[Math.floor(rand() * shades.length)]);
      }
    }
    this._px(ctx, 0, 7, seam, 16, 1);
    this._px(ctx, 0, 15, seam, 16, 1);
    this._px(ctx, 8, 0, seam, 1, 7);
    this._px(ctx, 3, 8, seam, 1, 7);
    this._px(ctx, 12, 8, seam, 1, 7);
    this._px(ctx, 1, 1, hi, 6, 1);
    this._px(ctx, 9, 1, hi, 6, 1);
    this._px(ctx, 4, 9, hi, 7, 1);
    return c;
  }

  _makeLeafWoodBlock(seed) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    const bark = ['#4a3320', '#593e27', '#3d2919', '#66482e'];
    const leaves = ['#2f6e33', '#3c853f', '#255928', '#4b9c4e'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const isLeaf = y < 9 || (y < 13 && (x + y) % 3 !== 0 && rand() < 0.65);
        const pal = isLeaf ? leaves : bark;
        this._px(ctx, x, y, pal[Math.floor(rand() * pal.length)]);
      }
    }
    this._px(ctx, 0, 15, '#26180d', 16, 1);
    this._px(ctx, 0, 0, '#5fb861', 16, 1);
    return c;
  }

  _makeFloorBlock(seed, shades, topCol, botCol) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(seed);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        this._px(ctx, x, y, shades[Math.floor(rand() * shades.length)]);
      }
    }
    this._px(ctx, 0, 0, topCol, 16, 2);
    this._px(ctx, 0, 14, botCol, 16, 2);
    return c;
  }

  _makeIcicleTile(part, colors = null) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const [baseCol, rimCol, leftCol, shadowCol, rightCol, sparkleCol] = colors || [
      '#8ee4ff', '#e8fcff', '#bff3ff', '#4a98cf', '#66bae8', '#d6f9ff',
    ];

    // Width profile per row (y = 0..15)
    for (let y = 0; y < 16; y++) {
      let halfW;
      if (part === 'base') {
        halfW = Math.round(6.0 - (y / 15) * 2.0);
      } else if (part === 'mid') {
        halfW = Math.round(4.0 - (y / 15) * 0.6);
      } else if (part === 'tip') {
        halfW = Math.max(0, Math.round(3.4 - (y / 14) * 3.4));
      } else {
        // single short icicle
        halfW = Math.max(0, Math.round(5.4 - (y / 14) * 5.4));
      }

      if (halfW <= 0 && y < 14) halfW = 1;
      if (halfW <= 0) continue;

      const x0 = 8 - halfW;
      const x1 = 8 + halfW - 1;
      for (let x = x0; x <= x1; x++) {
        let col = baseCol;
        if (x === x0) {
          col = rimCol; // bright left rim
        } else if (x === x0 + 1) {
          col = leftCol;
        } else if (x === x1) {
          col = shadowCol; // crisp right shadow
        } else if (x === x1 - 1) {
          col = rightCol;
        } else if ((x + y) % 5 === 0) {
          col = sparkleCol; // crystalline facet sparkle
        }
        this._px(ctx, x, y, col);
      }
    }

    return c;
  }

  _makeCrackOverlay(stage) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const rand = this._rng(900 + stage * 37);

    // Authentic Minecraft-style expanding dark/white fracture web
    const branches = 2 + stage;
    for (let b = 0; b < branches; b++) {
      let x = 7 + Math.floor((rand() - 0.5) * 3);
      let y = 7 + Math.floor((rand() - 0.5) * 3);
      const steps = 2 + stage * 2;
      const dxPref = rand() < 0.5 ? -1 : 1;
      const dyPref = rand() < 0.5 ? -1 : 1;

      for (let s = 0; s < steps; s++) {
        if (x >= 1 && x <= 14 && y >= 1 && y <= 14) {
          this._px(ctx, x, y, 'rgba(12, 26, 46, 0.78)');
          if (x + 1 <= 14 && stage >= 3 && s % 2 === 0) {
            this._px(ctx, x + 1, y, 'rgba(235, 252, 255, 0.65)');
          }
        }
        if (rand() < 0.65) x += dxPref;
        else x += Math.floor(rand() * 3) - 1;
        if (rand() < 0.65) y += dyPref;
        else y += Math.floor(rand() * 3) - 1;
      }
    }
    return c;
  }

  _makeGemSprite(main, mid, hi, dark) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const pattern = [
      '......dddd......',
      '.....dhhmmd.....',
      '....dhmmmmmd....',
      '....dhmmMMmd....',
      '....dmmMMMmd....',
      '.....dmMMmd.....',
      '......dmmd......',
      '.......dd.......',
    ];
    const map = { d: dark, h: hi, m: main, M: mid };
    for (let y = 0; y < pattern.length; y++) {
      for (let x = 0; x < 16; x++) {
        const ch = pattern[y][x];
        if (map[ch]) this._px(ctx, x, y + 4, map[ch]);
      }
    }
    return c;
  }

  _makePickaxeSprite(main, mid, hi, dark) {
    const { c, ctx } = this._makeCanvas(16, 16);
    const art = [
      '......dddd......',
      '....ddhhmmdd....',
      '...dhhmmmmMMd...',
      '..dhmmdddddMMd..',
      '..dd..d..ddMMd..',
      '......d.dwwdMd..',
      '.......dwwddMd..',
      '......dwwd..dd..',
      '.....dwwd.......',
      '....dwwd........',
      '...dwwd.........',
      '..dwwd..........',
      '.dwwd...........',
      '.dwd............',
      '..d.............',
      '................',
    ];
    const map = {
      d: dark,
      h: hi,
      m: main,
      M: mid,
      w: '#9e6b3b',
    };
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const ch = art[y][x];
        if (map[ch]) this._px(ctx, x, y, map[ch]);
      }
    }
    // Wood dark outline
    for (let i = 0; i < 8; i++) {
      this._px(ctx, 2 + i, 13 - i, '#694220');
    }
    return c;
  }

  _makeHammerSprite() {
    const { c, ctx } = this._makeCanvas(16, 16);
    const art = [
      '....ddddddd.....',
      '...dhhhmmmmdd...',
      '...dhmmmmmmMMd..',
      '...dmmmmMMMdd...',
      '....dmmMMdd.....',
      '.....ddwwd......',
      '......dwwd......',
      '.....dwwd.......',
      '....dwwd........',
      '...dwwd.........',
      '..dwwd..........',
      '.dwwd...........',
      '.dwd............',
      '..d.............',
      '................',
      '................',
    ];
    const map = {
      d: '#1d324d',
      h: '#d9f7ff',
      m: '#7ec8eb',
      M: '#4789b8',
      w: '#8f5d32',
    };
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const ch = art[y][x];
        if (map[ch]) this._px(ctx, x, y, map[ch]);
      }
    }
    return c;
  }

  _makeSnowballSprite() {
    const { c, ctx } = this._makeCanvas(16, 16);
    const art = [
      '................',
      '................',
      '.....dddddd.....',
      '....dhhhhhhd....',
      '...dhhwwwwmmd...',
      '..dhwwwwwwmmmd..',
      '..dhwwwwwmmmMd..',
      '..dwwwwwmmmmMd..',
      '..dwwwwmmmmMMd..',
      '..dmmmMMMMMMMd..',
      '...dmmMMMMMMd...',
      '....dMMMMMMd....',
      '.....dddddd.....',
      '................',
      '................',
      '................',
    ];
    const map = {
      d: '#3e6285',
      h: '#ffffff',
      w: '#e8f7ff',
      m: '#c2e4fa',
      M: '#8ec0e3',
    };
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const ch = art[y][x];
        if (map[ch]) this._px(ctx, x, y, map[ch]);
      }
    }
    return c;
  }
}

window.PixelTextures = PixelTextures;
