/**
 * Grimdark ARPG Expansion Models (8x8 Bit/Pixel Grids & Wireframes)
 * Generated for Cline integration.
 */

export const ACTOR_MODELS_8X8 = [
  {
    "id": "director_jess_nedaf",
    "name": "Director Jess Nedaf",
    "role": "Order Leader",
    "archetype": "Trench coat + Bolt-Caster",
    "color": "#1e293b",
    "accent": "#38bdf8",
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "..####..",
      ".######.",
      "########",
      ".######.",
      ".##..##.",
      ".##..##."
    ]
  },
  {
    "id": "house_noble",
    "name": "House Noble",
    "role": "Order Leader",
    "archetype": "Brutalist armor/Pauldrons",
    "color": "#334155",
    "accent": "#fbbf24",
    "pixelGrid8x8": [
      ".######.",
      "########",
      "########",
      ".######.",
      "..####..",
      ".######.",
      ".##..##.",
      ".##..##."
    ]
  },
  {
    "id": "the_huntsman",
    "name": "The Huntsman",
    "role": "Sovereign Cultivator",
    "archetype": "Tattered cloak + Cleaver",
    "color": "#3f3f46",
    "accent": "#dc2626",
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "########",
      "#######.",
      "######..",
      ".#####..",
      ".##..#..",
      ".##....."
    ]
  },
  {
    "id": "the_pale_sovereign",
    "name": "The Pale Sovereign",
    "role": "Sovereign Cultivator",
    "archetype": "Antlered figure",
    "color": "#e2e8f0",
    "accent": "#c084fc",
    "pixelGrid8x8": [
      "#..##..#",
      ".#.##.#.",
      "..####..",
      "..####..",
      ".######.",
      "..####..",
      ".##..##.",
      ".##..##."
    ]
  },
  {
    "id": "armed_villagers",
    "name": "Armed Villagers",
    "role": "Expedition/Militia",
    "archetype": "Hooded tunics",
    "color": "#78350f",
    "accent": "#a8a29e",
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".##..##.",
      ".######.",
      ".######.",
      ".##..##.",
      ".##..##.",
      ".##..##."
    ]
  },
  {
    "id": "expedition_scouts",
    "name": "Expedition Scouts",
    "role": "Expedition/Militia",
    "archetype": "Cloak + Lantern + Pack",
    "color": "#14532d",
    "accent": "#fbbf24",
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".######.",
      "#######.",
      "#######.",
      ".##..##.",
      ".##..##.",
      ".##..##."
    ]
  },
  {
    "id": "wendigo_berzerker",
    "name": "Wendigo Berzerker",
    "role": "Advanced Wendigo",
    "archetype": "BERZERKER evolution of Lesser Wendigo",
    "color": "#7f1d1d",
    "accent": "#ef4444",
    "pixelGrid8x8": [
      "#..##..#",
      ".######.",
      "########",
      "########",
      ".######.",
      "..####..",
      ".##..##.",
      "##....##"
    ]
  },
  {
    "id": "wendigo_vampire",
    "name": "Wendigo Vampire",
    "role": "Advanced Wendigo",
    "archetype": "VAMPIRE evolution of Lesser Wendigo",
    "color": "#4c0519",
    "accent": "#f43f5e",
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "..####..",
      ".######.",
      "########",
      "..####..",
      ".##..##.",
      ".##..##."
    ]
  }
];

export const VILLAGE_STRUCTURE_MODELS_8X8 = [
  {
    "id": "anchor_stone_monolith",
    "name": "Anchor-Stone Monolith",
    "code": "anchor_stone_monolith",
    "archetype": "Central 2x2 wireframe with chain-link glyphs",
    "solid": true,
    "interactive": true,
    "color": "#3c424a",
    "accent": "#38bdf8",
    "wireframe2x2": {
      "topLeft": [
        "########",
        "#......#",
        "#..##..#",
        "#..##..#",
        "#..##..#",
        "#..####.",
        "#.......",
        "#......."
      ],
      "topRight": [
        "########",
        "#......#",
        "#..##..#",
        "#..##..#",
        "#..##..#",
        "#.####.#",
        "#......#",
        "#......#"
      ],
      "bottomLeft": [
        "#.......",
        "#.......",
        "#..####.",
        "#..##..#",
        "#..##..#",
        "#..##..#",
        "#......#",
        "########"
      ],
      "bottomRight": [
        "#......#",
        "#......#",
        "#.####.#",
        "#..##..#",
        "#..##..#",
        "#..##..#",
        "#......#",
        "########"
      ]
    },
    "pixelGrid8x8": [
      "########",
      "#..##..#",
      "#..##..#",
      "########",
      "########",
      "#..##..#",
      "#..##..#",
      "########"
    ]
  },
  {
    "id": "runic_watchtower",
    "name": "Guardian Watchtower",
    "code": "runic_watchtower",
    "archetype": "Narrow gothic belfry silhouette",
    "solid": true,
    "interactive": true,
    "color": "#3c424a",
    "accent": "#f59e0b",
    "pixelGrid8x8": [
      "...##...",
      "..####..",
      ".######.",
      ".##..##.",
      "..####..",
      "..####..",
      ".######.",
      "########"
    ]
  },
  {
    "id": "barrier_pylon",
    "name": "Barrier Fuel Pylon",
    "code": "barrier_pylon",
    "archetype": "Tri-legged cage silhouette",
    "solid": true,
    "interactive": true,
    "color": "#181a1d",
    "accent": "#38bdf8",
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".##..##.",
      ".######.",
      "..####..",
      ".##..##.",
      "##.##.##",
      "##.##.##"
    ]
  },
  {
    "id": "ocp_containment_post",
    "name": "OCP Containment Post",
    "code": "ocp_containment_post",
    "archetype": "Brutalist black-obsidian bunker silhouette",
    "solid": true,
    "interactive": true,
    "color": "#0d0f12",
    "accent": "#38bdf8",
    "pixelGrid8x8": [
      "......##",
      "......#.",
      "########",
      "########",
      "##.##.##",
      "########",
      "########",
      "########"
    ]
  },
  {
    "id": "scribal_armory",
    "name": "Scribal Armory",
    "code": "scribal_armory",
    "archetype": "Sloped roof smithy silhouette with anvil mark",
    "solid": true,
    "interactive": true,
    "color": "#2b211b",
    "accent": "#f59e0b",
    "pixelGrid8x8": [
      "##......",
      "####....",
      "######..",
      "########",
      "##....##",
      "##.####.",
      "##..##..",
      "########"
    ]
  }
];

export const INTERACTION_LOOT_MODELS_8X8 = [
  {
    "id": "barrier_fuel_item",
    "name": "Barrier Fuel Canister",
    "code": "barrier_fuel_item",
    "mapIcon": "fuel",
    "archetype": "Glowing blue canister icon for tactical map",
    "collectible": true,
    "floating": false,
    "color": "#0284c7",
    "accent": "#38bdf8",
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".##..##.",
      ".######.",
      ".######.",
      ".##..##.",
      ".######.",
      "..####.."
    ]
  },
  {
    "id": "ASH_TONGUE_RUNE",
    "name": "Runic Bindrunes",
    "code": "ASH_TONGUE_RUNE",
    "mapIcon": "rune",
    "archetype": "Small floating glyphs over items of interest or quest targets",
    "collectible": false,
    "floating": true,
    "color": "#c084fc",
    "accent": "#f0abfc",
    "pixelGrid8x8": [
      "...##...",
      "..#..#..",
      "...##...",
      "..####..",
      "...##...",
      "..#..#..",
      "...##...",
      "........"
    ]
  },
  {
    "id": "WANTED_POSTER",
    "name": "Wanted Poster",
    "code": "WANTED_POSTER",
    "mapIcon": "poster",
    "archetype": "Small square with wax-seal glyph for wanted_poster_board",
    "collectible": true,
    "board": "wanted_poster_board",
    "color": "#fef3c7",
    "accent": "#dc2626",
    "pixelGrid8x8": [
      "........",
      ".######.",
      ".#....#.",
      ".#.##.#.",
      ".#.##.#.",
      ".#.####.",
      ".######.",
      "........"
    ]
  },
  {
    "id": "SOVEREIGN_ORB",
    "name": "The Orb Sphere",
    "code": "SOVEREIGN_ORB",
    "mapIcon": "orb",
    "archetype": "Pale-gold sphere hovering near the Huntsman",
    "collectible": false,
    "floating": true,
    "nearEntity": "the_huntsman",
    "color": "#fde68a",
    "accent": "#fef9c3",
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".######.",
      ".######.",
      ".######.",
      ".######.",
      "..####..",
      "........"
    ]
  }
];

export const ALL_EXPANSION_MODELS_BY_ID = Object.freeze(
  Object.fromEntries([
    ...ACTOR_MODELS_8X8.map((m) => [m.id, m]),
    ...VILLAGE_STRUCTURE_MODELS_8X8.map((m) => [m.id, m]),
    ...INTERACTION_LOOT_MODELS_8X8.map((m) => [m.id, m]),
  ])
);

export const VILLAGE_STRUCTURE_BY_CODE = Object.freeze(
  Object.fromEntries(VILLAGE_STRUCTURE_MODELS_8X8.map((m) => [m.code, m]))
);

export const INTERACTION_LOOT_BY_CODE = Object.freeze(
  Object.fromEntries(INTERACTION_LOOT_MODELS_8X8.map((m) => [m.code, m]))
);

/**
 * Converts an 8x8 string grid ('#' / '.') into a numeric 0/1 bitmask matrix.
 */
export function gridToBitmask8x8(gridRows) {
  if (!Array.isArray(gridRows)) return [];
  return gridRows.map((row) => row.split('').map((ch) => (ch === '#' ? 1 : 0)));
}

function isSilhouetteOutline8x8(grid, x, y) {
  const row = grid[y] || '........';
  if (row[x] === '#') return false;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let i = 0; i < dirs.length; i++) {
    const nx = x + dirs[i][0];
    const ny = y + dirs[i][1];
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      if ((grid[ny] || '........')[nx] === '#') return true;
    }
  }
  return false;
}

function pickTopLitColor8x8(grid, x, y, baseColor, accentColor) {
  const aboveFilled = y > 0 && (grid[y - 1] || '........')[x] === '#';
  return !aboveFilled ? (accentColor || baseColor) : (baseColor || accentColor);
}

/**
 * Draws a single 8x8 bit/pixel model onto a 2D canvas context with a non-overlapping
 * 1px `#090d16` silhouette outline and top-edge lighting (zero diagonal static stripes).
 */
export function drawModel8x8(ctx, model, dx, dy, size = 32, outlineColor = '#090d16') {
  if (!ctx || !model || !Array.isArray(model.pixelGrid8x8)) return;
  const grid = model.pixelGrid8x8;
  const px = size / 8;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (outlineColor) {
    ctx.fillStyle = outlineColor;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (isSilhouetteOutline8x8(grid, x, y)) {
          ctx.fillRect(dx + x * px, dy + y * px, Math.ceil(px), Math.ceil(px));
        }
      }
    }
  }
  for (let y = 0; y < 8; y++) {
    const row = grid[y] || '........';
    for (let x = 0; x < 8; x++) {
      if (row[x] === '#') {
        ctx.fillStyle = pickTopLitColor8x8(grid, x, y, model.color, model.accent);
        ctx.fillRect(dx + x * px, dy + y * px, Math.ceil(px), Math.ceil(px));
      }
    }
  }
  ctx.restore();
}

/**
 * Renders an 8x8 expansion model as an inline SVG `<g>` string with silhouette outline.
 */
export function renderModel8x8Svg(model, dx, dy, size = 32, outlineColor = '#090d16', dimRatio = 1.0) {
  if (!model || !Array.isArray(model.pixelGrid8x8)) return '';
  const grid = model.pixelGrid8x8;
  const px = size / 8;
  let rects = '';
  if (outlineColor) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (isSilhouetteOutline8x8(grid, x, y)) {
          rects += `<rect x="${(dx + x * px).toFixed(1)}" y="${(dy + y * px).toFixed(1)}" width="${Math.ceil(px)}" height="${Math.ceil(px)}" fill="${outlineColor}" opacity="${dimRatio}"/>`;
        }
      }
    }
  }
  for (let y = 0; y < 8; y++) {
    const row = grid[y] || '........';
    for (let x = 0; x < 8; x++) {
      if (row[x] === '#') {
        const col = pickTopLitColor8x8(grid, x, y, model.color, model.accent);
        rects += `<rect x="${(dx + x * px).toFixed(1)}" y="${(dy + y * px).toFixed(1)}" width="${Math.ceil(px)}" height="${Math.ceil(px)}" fill="${col}" opacity="${dimRatio}"/>`;
      }
    }
  }
  return rects;
}

/**
 * Draws the 2x2 Anchor-Stone Monolith wireframe across four adjacent tile cells.
 */
export function drawAnchorStone2x2(ctx, monolithModel, startX, startY, tileSize = 32, outlineColor = '#090d16') {
  if (!ctx || !monolithModel || !monolithModel.wireframe2x2) return;
  const quadrants = [
    { key: 'topLeft', ox: 0, oy: 0 },
    { key: 'topRight', ox: 1, oy: 0 },
    { key: 'bottomLeft', ox: 0, oy: 1 },
    { key: 'bottomRight', ox: 1, oy: 1 },
  ];
  const px = tileSize / 8;
  for (const q of quadrants) {
    const grid = monolithModel.wireframe2x2[q.key] || [];
    const dx = startX + q.ox * tileSize;
    const dy = startY + q.oy * tileSize;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (outlineColor) {
      ctx.fillStyle = outlineColor;
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          if (isSilhouetteOutline8x8(grid, x, y)) {
            ctx.fillRect(dx + x * px, dy + y * px, Math.ceil(px), Math.ceil(px));
          }
        }
      }
    }
    for (let y = 0; y < 8; y++) {
      const row = grid[y] || '........';
      for (let x = 0; x < 8; x++) {
        if (row[x] === '#') {
          ctx.fillStyle = pickTopLitColor8x8(grid, x, y, monolithModel.color, monolithModel.accent);
          ctx.fillRect(dx + x * px, dy + y * px, Math.ceil(px), Math.ceil(px));
        }
      }
    }
    ctx.restore();
  }
}

/**
 * Renders the 2x2 Anchor-Stone Monolith quadrant for `(ox, oy)` (`0..1`, `0..1`) as an SVG rect group.
 */
export function renderAnchorStoneQuadrantSvg(monolithModel, ox, oy, dx, dy, tileSize = 32, outlineColor = '#090d16', dimRatio = 1.0) {
  if (!monolithModel || !monolithModel.wireframe2x2) return '';
  const key = oy === 0 ? (ox === 0 ? 'topLeft' : 'topRight') : (ox === 0 ? 'bottomLeft' : 'bottomRight');
  const grid = monolithModel.wireframe2x2[key] || [];
  const px = tileSize / 8;
  let rects = '';
  if (outlineColor) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (isSilhouetteOutline8x8(grid, x, y)) {
          rects += `<rect x="${(dx + x * px).toFixed(1)}" y="${(dy + y * px).toFixed(1)}" width="${Math.ceil(px)}" height="${Math.ceil(px)}" fill="${outlineColor}" opacity="${dimRatio}"/>`;
        }
      }
    }
  }
  for (let y = 0; y < 8; y++) {
    const row = grid[y] || '........';
    for (let x = 0; x < 8; x++) {
      if (row[x] === '#') {
        const col = pickTopLitColor8x8(grid, x, y, monolithModel.color, monolithModel.accent);
        rects += `<rect x="${(dx + x * px).toFixed(1)}" y="${(dy + y * px).toFixed(1)}" width="${Math.ceil(px)}" height="${Math.ceil(px)}" fill="${col}" opacity="${dimRatio}"/>`;
      }
    }
  }
  return rects;
}
