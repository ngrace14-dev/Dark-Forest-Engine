/**
 * Grimdark ARPG 8-Bit Asset Library & Blueprint/Mesh Registry (75 Assets)
 * Generated for Cline / ARPG engine integration.
 * Each entry includes an 8x8 bit/pixel model grid, palette, collision/gameplay flags,
 * Meshy AI workflow metadata, and a helper to render an 8x8 pixel/bit matrix onto a 2D Canvas.
 */

export const GRIMDARK_ASSETS = [
  {
    "id": 1,
    "name": "Garrison Watchtower",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Sacred & Religious Structures",
    "workflow": "Meshy Ideal",
    "tile": "T",
    "color": "#64748b",
    "accent": "#94a3b8",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".######.",
      "..####..",
      "..####..",
      "..####..",
      "..####..",
      "..####.."
    ]
  },
  {
    "id": 2,
    "name": "Ruined Gothic Basilica Spire",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Sacred & Religious Structures",
    "workflow": "Meshy Ideal",
    "tile": "S",
    "color": "#475569",
    "accent": "#cbd5e1",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "...##...",
      "...##...",
      "..####..",
      "..####..",
      ".######.",
      ".######.",
      "########",
      "########"
    ]
  },
  {
    "id": 3,
    "name": "Iron Drawbridge Rampart",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Sacred & Religious Structures",
    "workflow": "Meshy + Setup",
    "tile": "D",
    "color": "#52525b",
    "accent": "#f59e0b",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "########",
      "#..##..#",
      "#..##..#",
      "########",
      ".#....#.",
      ".#....#.",
      ".#....#.",
      "########"
    ]
  },
  {
    "id": 4,
    "name": "Battlement Corner Bastion",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Sacred & Religious Structures",
    "workflow": "Meshy Ideal",
    "tile": "B",
    "color": "#334155",
    "accent": "#94a3b8",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "##.##.##",
      "########",
      "########",
      "########",
      "########",
      "########",
      "########",
      "########"
    ]
  },
  {
    "id": 5,
    "name": "Defiled Stained-Glass Archway",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Sacred & Religious Structures",
    "workflow": "Meshy Ideal",
    "tile": "A",
    "color": "#6b21a8",
    "accent": "#dc2626",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      ".##..##."
    ]
  },
  {
    "id": 6,
    "name": "Monolithic Flying Buttress",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Sacred & Religious Structures",
    "workflow": "Meshy Ideal",
    "tile": "F",
    "color": "#4b5563",
    "accent": "#9ca3af",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      ".....###",
      "....####",
      "...##.##",
      "..##..##",
      ".##...##",
      ".##...##",
      "###...##",
      "###...##"
    ]
  },
  {
    "id": 7,
    "name": "Stone Ossuary Vault Entrance",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Sacred & Religious Structures",
    "workflow": "Meshy Ideal",
    "tile": "V",
    "color": "#3f3f46",
    "accent": "#e4e4e7",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      ".######.",
      "########",
      "##....##",
      "##.##.##",
      "##....##",
      "##....##",
      "##....##",
      "##....##"
    ]
  },
  {
    "id": 8,
    "name": "Domed Mausoleum Tomb",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Civilian & Town Buildings",
    "workflow": "Meshy Ideal",
    "tile": "M",
    "color": "#57534e",
    "accent": "#a8a29e",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "########",
      "########",
      ".######.",
      ".##..##.",
      ".##..##.",
      "########"
    ]
  },
  {
    "id": 9,
    "name": "Timber Apothecary",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Civilian & Town Buildings",
    "workflow": "Meshy Ideal",
    "tile": "P",
    "color": "#78350f",
    "accent": "#22c55e",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "...##...",
      "..####..",
      ".######.",
      "########",
      ".##..##.",
      ".##.#.##",
      ".##..##.",
      ".######."
    ]
  },
  {
    "id": 10,
    "name": "Blacksmith Forge & Smelter",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Civilian & Town Buildings",
    "workflow": "Meshy Ideal",
    "tile": "K",
    "color": "#292524",
    "accent": "#f97316",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".##..##.",
      ".##..##.",
      "########",
      "##.##.##",
      "##....##",
      "########"
    ]
  },
  {
    "id": 11,
    "name": "Plague Infirmary",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Fortifications & Castles",
    "workflow": "Meshy Ideal",
    "tile": "I",
    "color": "#44403c",
    "accent": "#a3e635",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "########",
      "###..###",
      "###..###",
      "########",
      ".##..##.",
      ".######."
    ]
  },
  {
    "id": 12,
    "name": "Barbican Gatehouse",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Fortifications & Castles",
    "workflow": "Meshy Ideal",
    "tile": "G",
    "color": "#334155",
    "accent": "#cbd5e1",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "##.##.##",
      "########",
      "##....##",
      "##.##.##",
      "##.##.##",
      "##.##.##",
      "##.##.##",
      "##....##"
    ]
  },
  {
    "id": 13,
    "name": "Sunken Townhouse Facade",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Fortifications & Castles",
    "workflow": "Meshy Ideal",
    "tile": "H",
    "color": "#475569",
    "accent": "#78350f",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "........",
      "..####..",
      ".######.",
      "##.##.##",
      "##....##",
      "##.##.##",
      "########"
    ]
  },
  {
    "id": 14,
    "name": "Spiked Curtain Wall Segment",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Fortifications & Castles",
    "workflow": "Meshy + Setup",
    "tile": "W",
    "color": "#374151",
    "accent": "#ef4444",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      ".#.#.#.#",
      "########",
      "########",
      "########",
      "########",
      "########",
      "########",
      "########"
    ]
  },
  {
    "id": 15,
    "name": "Weathered Stone Watermill",
    "category": "1. Settlement & Monumental Architecture",
    "subcategory": "Fortifications & Castles",
    "workflow": "Meshy + Setup",
    "tile": "L",
    "color": "#57534e",
    "accent": "#38bdf8",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "########",
      "##..####",
      "##.######",
      "##..####",
      "##....##",
      "########"
    ]
  },
  {
    "id": 16,
    "name": "Subterranean Guard Alcove",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Catacomb Modules",
    "workflow": "Meshy Ideal",
    "tile": "1",
    "color": "#27272a",
    "accent": "#a1a1aa",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "########",
      "##....##",
      "##.##.##",
      "##.##.##",
      "##....##",
      "##....##",
      "##....##",
      "########"
    ]
  },
  {
    "id": 17,
    "name": "Wall Niche Burial Arch",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Catacomb Modules",
    "workflow": "Meshy + Setup",
    "tile": "2",
    "color": "#1e1b4b",
    "accent": "#e2e8f0",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "########",
      "##.####.",
      "##.##.##",
      "##.##.##",
      "##.##.##",
      "##.####.",
      "##....##",
      "########"
    ]
  },
  {
    "id": 18,
    "name": "Drainage Grate Floor Tile",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Catacomb Modules",
    "workflow": "Meshy + Setup",
    "tile": "3",
    "color": "#18181b",
    "accent": "#22d3ee",
    "solid": false,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "########",
      "#.#.#.#.",
      "########",
      "#.#.#.#.",
      "########",
      "#.#.#.#.",
      "########",
      "########"
    ]
  },
  {
    "id": 19,
    "name": "Vaulted Crypt Corner",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Catacomb Modules",
    "workflow": "Meshy + Setup",
    "tile": "4",
    "color": "#312e81",
    "accent": "#94a3b8",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "########",
      "##......",
      "##......",
      "##......",
      "##......",
      "##......",
      "##......",
      "##......"
    ]
  },
  {
    "id": 20,
    "name": "Raised Interrogation Platform",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Catacomb Modules",
    "workflow": "Meshy Ideal",
    "tile": "5",
    "color": "#450a0a",
    "accent": "#dc2626",
    "solid": false,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "........",
      ".######.",
      ".######.",
      ".######.",
      ".######.",
      ".######.",
      ".######.",
      "........"
    ]
  },
  {
    "id": 21,
    "name": "Statue Crypt Pillar",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Catacomb Modules",
    "workflow": "Meshy Ideal",
    "tile": "6",
    "color": "#52525b",
    "accent": "#d4d4d8",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "..####..",
      "..####..",
      "...##...",
      "..####..",
      "...##...",
      "...##...",
      "..####..",
      ".######."
    ]
  },
  {
    "id": 22,
    "name": "Spiral Stone Staircase",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Catacomb Modules",
    "workflow": "Meshy Ideal",
    "tile": "7",
    "color": "#3f3f46",
    "accent": "#fbbf24",
    "solid": false,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "########",
      "##...###",
      "##..####",
      "##.#####",
      "##.#####",
      "########"
    ]
  },
  {
    "id": 23,
    "name": "Sarcophagus Chamber Alcove",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Sewer & Aqueduct Infrastructure",
    "workflow": "Meshy Ideal",
    "tile": "8",
    "color": "#292524",
    "accent": "#eab308",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "########",
      "##....##",
      "##.####.",
      "##.##.##",
      "##.####.",
      "##....##",
      "##....##",
      "########"
    ]
  },
  {
    "id": 24,
    "name": "Vaulted Brick Drain Tunnel",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Sewer & Aqueduct Infrastructure",
    "workflow": "Meshy + Setup",
    "tile": "9",
    "color": "#431407",
    "accent": "#0284c7",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      ".######.",
      "########",
      "##....##",
      "##.##.##",
      "##.##.##",
      "##.##.##",
      "##....##",
      "########"
    ]
  },
  {
    "id": 25,
    "name": "Rusted Pipe Manifold",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Sewer & Aqueduct Infrastructure",
    "workflow": "Meshy + Setup",
    "tile": "0",
    "color": "#7c2d12",
    "accent": "#f97316",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..#..#..",
      "########",
      "..#..#..",
      "..####..",
      "..#..#..",
      "########",
      "..#..#..",
      "........"
    ]
  },
  {
    "id": 26,
    "name": "Aqueduct Pillar Arch",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Dungeon & Prison Modules",
    "workflow": "Meshy Ideal",
    "tile": "a",
    "color": "#475569",
    "accent": "#38bdf8",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "########",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##"
    ]
  },
  {
    "id": 27,
    "name": "Iron Cell Door Frame",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Dungeon & Prison Modules",
    "workflow": "Meshy + Setup",
    "tile": "b",
    "color": "#1f2937",
    "accent": "#9ca3af",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      ".######.",
      "##.#.#.#",
      "##.#.#.#",
      "##.#.#.#",
      "##.#.#.#",
      "##.#.#.#",
      "##.#.#.#",
      "##.#.#.#"
    ]
  },
  {
    "id": 28,
    "name": "Sluice Gate Control Frame",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Dungeon & Prison Modules",
    "workflow": "Meshy + Setup",
    "tile": "c",
    "color": "#334155",
    "accent": "#22d3ee",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "########",
      "##....##",
      "##.##.##",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "########"
    ]
  },
  {
    "id": 29,
    "name": "Damp Wall with Shackles",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Dungeon & Prison Modules",
    "workflow": "Meshy + Setup",
    "tile": "d",
    "color": "#1e293b",
    "accent": "#cbd5e1",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "########",
      "##.##.##",
      "##.##.##",
      "##.##.##",
      "##....##",
      "##....##",
      "##....##",
      "##....##"
    ]
  },
  {
    "id": 30,
    "name": "Slime Inspection Walkway",
    "category": "2. Subterranean & Dungeon Kits",
    "subcategory": "Dungeon & Prison Modules",
    "workflow": "Meshy Ideal",
    "tile": "e",
    "color": "#3f6212",
    "accent": "#84cc16",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      ".######.",
      "########",
      "########",
      "########",
      "########",
      ".######.",
      "........"
    ]
  },
  {
    "id": 31,
    "name": "Overhanging Cliff Facade",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Blighted Trees & Vegetation",
    "workflow": "Meshy Ideal",
    "tile": "f",
    "color": "#4b5563",
    "accent": "#9ca3af",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "########",
      "#######.",
      "######..",
      "#####...",
      "####....",
      "###.....",
      "##......",
      "#......."
    ]
  },
  {
    "id": 32,
    "name": "Gnarled Dead Oak",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Blighted Trees & Vegetation",
    "workflow": "Meshy Ideal",
    "tile": "g",
    "color": "#451a03",
    "accent": "#78350f",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      ".#....#.",
      "..#..#..",
      "...##...",
      "..####..",
      "...##...",
      "...##...",
      "...##...",
      "..####.."
    ]
  },
  {
    "id": 33,
    "name": "Weeping Willow with Lichen",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Blighted Trees & Vegetation",
    "workflow": "Meshy Ideal",
    "tile": "h",
    "color": "#365314",
    "accent": "#a3e635",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "#.####.#",
      "#.#..#.#",
      "..#..#..",
      "...##...",
      "...##...",
      "..####.."
    ]
  },
  {
    "id": 34,
    "name": "Fractured Cave Arch",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Blighted Trees & Vegetation",
    "workflow": "Meshy Ideal",
    "tile": "i",
    "color": "#374151",
    "accent": "#6b7280",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      ".######.",
      "##.##.##",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##"
    ]
  },
  {
    "id": 35,
    "name": "Crumbling Ledge Shelf",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Blighted Trees & Vegetation",
    "workflow": "Meshy + Setup",
    "tile": "j",
    "color": "#57534e",
    "accent": "#a8a29e",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "........",
      "........",
      "########",
      ".######.",
      "..####..",
      "...##...",
      "........"
    ]
  },
  {
    "id": 36,
    "name": "Twisted Bramble Thicket",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Blighted Trees & Vegetation",
    "workflow": "Meshy + Setup",
    "tile": "k",
    "color": "#3f2e21",
    "accent": "#dc2626",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      ".#.#.#.#",
      "..####..",
      ".######.",
      "##.##.##",
      ".######.",
      "..####..",
      ".#.#.#.#",
      "........"
    ]
  },
  {
    "id": 37,
    "name": "Hollow Burnt Stump Cluster",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Blighted Trees & Vegetation",
    "workflow": "Meshy + Setup",
    "tile": "l",
    "color": "#1c1917",
    "accent": "#f97316",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".##..##.",
      ".##..##.",
      ".######.",
      "##.##.##",
      "########",
      "........"
    ]
  },
  {
    "id": 38,
    "name": "Bioluminescent Mushrooms",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Roads & Ground Terrain",
    "workflow": "Meshy + Setup",
    "tile": "m",
    "color": "#0891b2",
    "accent": "#67e8f9",
    "solid": false,
    "destructible": true,
    "interactive": true,
    "pixelGrid8x8": [
      "........",
      "..###...",
      ".#####..",
      "...#....",
      ".....##.",
      "....###.",
      "......#.",
      "........"
    ]
  },
  {
    "id": 39,
    "name": "Muddy Cart Track Segment",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Roads & Ground Terrain",
    "workflow": "Meshy + Setup",
    "tile": "n",
    "color": "#451a03",
    "accent": "#92400e",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      "........"
    ]
  },
  {
    "id": 40,
    "name": "Cracked Flagstone Paving",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Roads & Ground Terrain",
    "workflow": "Meshy + Setup",
    "tile": "o",
    "color": "#475569",
    "accent": "#94a3b8",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "###.###.",
      "###.###.",
      "........",
      ".####.##",
      ".####.##",
      "........",
      "##.#####",
      "##.#####"
    ]
  },
  {
    "id": 41,
    "name": "Broken Cobblestone Junction",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Rocks & Landforms",
    "workflow": "Meshy + Setup",
    "tile": "p",
    "color": "#334155",
    "accent": "#64748b",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "##....##",
      "###..###",
      "........",
      "###..###",
      "###..###",
      "........",
      "##....##",
      "###..###"
    ]
  },
  {
    "id": 42,
    "name": "Razor-Edged Slate Spire",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Rocks & Landforms",
    "workflow": "Meshy Ideal",
    "tile": "q",
    "color": "#1e293b",
    "accent": "#94a3b8",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "...##...",
      "..###...",
      "..####..",
      ".#####..",
      ".######.",
      "#######.",
      "########",
      "########"
    ]
  },
  {
    "id": 43,
    "name": "Sludge Puddle Overlay",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Rocks & Landforms",
    "workflow": "Engine Native",
    "tile": "r",
    "color": "#14532d",
    "accent": "#4ade80",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".######.",
      ".######.",
      "..#####.",
      "...###..",
      "........",
      "........"
    ]
  },
  {
    "id": 44,
    "name": "Mossy Boulder Cluster",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Rocks & Landforms",
    "workflow": "Meshy Ideal",
    "tile": "s",
    "color": "#4b5563",
    "accent": "#22c55e",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".######.",
      "########",
      "##..####",
      "##.#####",
      "########",
      "........"
    ]
  },
  {
    "id": 45,
    "name": "Blackened Ash Soil Patch",
    "category": "3. Environment, Geology & Foliage",
    "subcategory": "Rocks & Landforms",
    "workflow": "Meshy + Setup",
    "tile": "t",
    "color": "#18181b",
    "accent": "#52525b",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".######.",
      "########",
      ".######.",
      "..####..",
      "........",
      "........"
    ]
  },
  {
    "id": 46,
    "name": "Gargoyle Sanguine Spout",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy Ideal",
    "tile": "u",
    "color": "#450a0a",
    "accent": "#ef4444",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      "##.##.##",
      "########",
      "...##...",
      "...##...",
      "...##...",
      "...##..."
    ]
  },
  {
    "id": 47,
    "name": "Spiked Kneeling Bench",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy + Setup",
    "tile": "v",
    "color": "#3f3f46",
    "accent": "#dc2626",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "........",
      ".#.#.#.#",
      "########",
      ".##..##.",
      ".##..##.",
      ".##..##.",
      "........"
    ]
  },
  {
    "id": 48,
    "name": "Blindfolded Saint Effigy",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy Ideal",
    "tile": "w",
    "color": "#9ca3af",
    "accent": "#f8fafc",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..####..",
      ".######.",
      ".######.",
      "..####..",
      ".######.",
      "..####..",
      "..####..",
      ".######."
    ]
  },
  {
    "id": 49,
    "name": "Interlocked Jaw Balustrade",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy + Setup",
    "tile": "x",
    "color": "#e5e7eb",
    "accent": "#991b1b",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      ".#.#.#.#",
      "#.#.#.#.",
      "########",
      ".#.#.#.#",
      "#.#.#.#.",
      "########",
      "........",
      "........"
    ]
  },
  {
    "id": 50,
    "name": "Relic Wall Panel",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy Ideal",
    "tile": "y",
    "color": "#78350f",
    "accent": "#facc15",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "########",
      "##....##",
      "##.##.##",
      "##.####.",
      "##.##.##",
      "##....##",
      "########",
      "........"
    ]
  },
  {
    "id": 51,
    "name": "Penitential Pillar",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy + Setup",
    "tile": "z",
    "color": "#374151",
    "accent": "#ef4444",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "..####..",
      "..####..",
      "..####..",
      "..####..",
      "..####..",
      "..####..",
      "..####..",
      ".######."
    ]
  },
  {
    "id": 52,
    "name": "Runic Obsidian Altar",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy + Setup",
    "tile": "!",
    "color": "#090d16",
    "accent": "#a855f7",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "........",
      ".######.",
      "##.##.##",
      "##....##",
      "##....##",
      "########",
      ".######.",
      "........"
    ]
  },
  {
    "id": 53,
    "name": "Charcoal Sacrifice Pit",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Fanatical Shrines & Altars",
    "workflow": "Meshy Ideal",
    "tile": "@",
    "color": "#18181b",
    "accent": "#f97316",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".######.",
      "##.##.##",
      "##.##.##",
      ".######.",
      "..####..",
      "........"
    ]
  },
  {
    "id": 54,
    "name": "Chitinous Door Overgrowth",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Eldritch Corruption & Hazards",
    "workflow": "Meshy + Setup",
    "tile": "$",
    "color": "#4c1d95",
    "accent": "#c084fc",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "########",
      "##.###.#",
      "###..###",
      "##.###.#",
      "###..###",
      "##.###.#",
      "##...###",
      "########"
    ]
  },
  {
    "id": 55,
    "name": "Black Sludge Vein Overlay",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Eldritch Corruption & Hazards",
    "workflow": "Engine Native",
    "tile": "%",
    "color": "#09090b",
    "accent": "#22d3ee",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "...##...",
      "..##....",
      "...##...",
      "....##..",
      "...##...",
      "..##....",
      "...##...",
      "........"
    ]
  },
  {
    "id": 56,
    "name": "Fleshy Spore Pod Cluster",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Eldritch Corruption & Hazards",
    "workflow": "Meshy Ideal",
    "tile": "^",
    "color": "#881337",
    "accent": "#fb7185",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..##..##",
      ".####.##",
      ".####.##",
      "########",
      "########",
      "########",
      "........"
    ]
  },
  {
    "id": 57,
    "name": "Skull-Fused Pillar Column",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Necrotic Architecture",
    "workflow": "Meshy Ideal",
    "tile": "&",
    "color": "#52525b",
    "accent": "#f8fafc",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "..####..",
      "##.##.##",
      "..####..",
      "##.##.##",
      "..####..",
      "##.##.##",
      "..####..",
      ".######."
    ]
  },
  {
    "id": 58,
    "name": "Floating Obsidian Monolith",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Necrotic Architecture",
    "workflow": "Meshy Ideal",
    "tile": "*",
    "color": "#090d16",
    "accent": "#38bdf8",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "...##...",
      "..####..",
      "..####..",
      "..####..",
      "..####..",
      "...##...",
      "........",
      "..####.."
    ]
  },
  {
    "id": 59,
    "name": "Bone Vaulting Archway",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Necrotic Architecture",
    "workflow": "Meshy Ideal",
    "tile": "(",
    "color": "#e7e5e4",
    "accent": "#78716c",
    "solid": true,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      ".######.",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##",
      "##....##"
    ]
  },
  {
    "id": 60,
    "name": "Corrupted Tendril Root",
    "category": "4. Grimdark Reliquaries & Macabre Props",
    "subcategory": "Necrotic Architecture",
    "workflow": "Meshy + Setup",
    "tile": ")",
    "color": "#581c87",
    "accent": "#e879f9",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "...##...",
      "..###...",
      ".###....",
      "..###...",
      "...###..",
      "....###.",
      "...###..",
      "..##...."
    ]
  },
  {
    "id": 61,
    "name": "Brittle Skeletal Remains",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Loot & Containers",
    "workflow": "Meshy + Setup",
    "tile": "-",
    "color": "#d6d3d1",
    "accent": "#fafaf9",
    "solid": false,
    "destructible": true,
    "interactive": true,
    "pixelGrid8x8": [
      "........",
      "........",
      "..##....",
      ".####..#",
      "..##.#..",
      ".#..###.",
      "........",
      "........"
    ]
  },
  {
    "id": 62,
    "name": "Rusted Iron-Bound Chest",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Loot & Containers",
    "workflow": "Meshy + Setup",
    "tile": "=",
    "color": "#7c2d12",
    "accent": "#fbbf24",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".######.",
      "#.####.#",
      "########",
      "##.##.##",
      "########",
      "........"
    ]
  },
  {
    "id": 63,
    "name": "Rotten Cargo Crate",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Loot & Containers",
    "workflow": "Meshy + Setup",
    "tile": "[",
    "color": "#713f12",
    "accent": "#84cc16",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      ".######.",
      "##.##.##",
      "##....##",
      "##.##.##",
      ".######.",
      "........",
      "........"
    ]
  },
  {
    "id": 64,
    "name": "Ornate Stone Sarcophagus",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Loot & Containers",
    "workflow": "Meshy + Setup",
    "tile": "]",
    "color": "#57534e",
    "accent": "#eab308",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "........",
      ".######.",
      "########",
      "##.##.##",
      "##.##.##",
      "########",
      ".######.",
      "........"
    ]
  },
  {
    "id": 65,
    "name": "Dry Timber Barricade",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Loot & Containers",
    "workflow": "Meshy + Setup",
    "tile": "{",
    "color": "#92400e",
    "accent": "#d97706",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      ".#.#.#.#",
      "########",
      "########",
      ".#.#.#.#",
      "########",
      "........",
      "........"
    ]
  },
  {
    "id": 66,
    "name": "Rotten Wooden Storage Cask",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Loot & Containers",
    "workflow": "Meshy Ideal",
    "tile": "}",
    "color": "#451a03",
    "accent": "#65a30d",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..####..",
      ".######.",
      "########",
      "########",
      ".######.",
      "..####..",
      "........"
    ]
  },
  {
    "id": 67,
    "name": "Carved Bone Urn",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Loot & Containers",
    "workflow": "Meshy Ideal",
    "tile": ";",
    "color": "#e7e5e4",
    "accent": "#a8a29e",
    "solid": true,
    "destructible": true,
    "interactive": true,
    "pixelGrid8x8": [
      "........",
      "...##...",
      "..####..",
      ".######.",
      "..####..",
      "...##...",
      "..####..",
      "........"
    ]
  },
  {
    "id": 68,
    "name": "Iron Vault Locker",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Lighting & Waypoint Anchors",
    "workflow": "Meshy + Setup",
    "tile": ":",
    "color": "#334155",
    "accent": "#94a3b8",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "..####..",
      "########",
      "##....##",
      "##.##.##",
      "##....##",
      "##....##",
      "########",
      "........"
    ]
  },
  {
    "id": 69,
    "name": "Iron Brazier",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Lighting & Waypoint Anchors",
    "workflow": "Meshy + Setup",
    "tile": "'",
    "color": "#27272a",
    "accent": "#f97316",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "...##...",
      "..####..",
      ".######.",
      "########",
      ".######.",
      "..####..",
      "...##...",
      "..####.."
    ]
  },
  {
    "id": 70,
    "name": "Hanging Cage Torch Sconce",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Lighting & Waypoint Anchors",
    "workflow": "Meshy + Setup",
    "tile": "\"",
    "color": "#451a03",
    "accent": "#fbbf24",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "...##...",
      "..####..",
      ".######.",
      ".##..##.",
      ".######.",
      "...##...",
      "...##...",
      "........"
    ]
  },
  {
    "id": 71,
    "name": "Runic Waypoint Obelisk",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Lighting & Waypoint Anchors",
    "workflow": "Meshy Ideal",
    "tile": "<",
    "color": "#1e1b4b",
    "accent": "#22d3ee",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "...##...",
      "..####..",
      "..####..",
      "..#..#..",
      "..####..",
      "..####..",
      ".######.",
      "########"
    ]
  },
  {
    "id": 72,
    "name": "Fragile Clay Amphora",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Destructible Props",
    "workflow": "Meshy + Setup",
    "tile": ">",
    "color": "#b45309",
    "accent": "#f59e0b",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..####..",
      "...##...",
      "..####..",
      ".######.",
      "..####..",
      "...##...",
      "........"
    ]
  },
  {
    "id": 73,
    "name": "Dripping Candle Cluster",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Destructible Props",
    "workflow": "Meshy + Setup",
    "tile": ",",
    "color": "#fef3c7",
    "accent": "#fb923c",
    "solid": false,
    "destructible": false,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      "..#...#.",
      "..#.#.#.",
      "..#####.",
      "..#####.",
      "..#####.",
      ".#######",
      "........"
    ]
  },
  {
    "id": 74,
    "name": "Stacked Wine Barrels",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Destructible Props",
    "workflow": "Meshy + Setup",
    "tile": ".",
    "color": "#78350f",
    "accent": "#b45309",
    "solid": true,
    "destructible": true,
    "interactive": false,
    "pixelGrid8x8": [
      "........",
      ".####...",
      "######..",
      "######.#",
      ".####.##",
      "......##",
      "......##",
      ".......#"
    ]
  },
  {
    "id": 75,
    "name": "Weathered Street Lamp Post",
    "category": "5. Gameplay, Props & Interactive Assets",
    "subcategory": "Destructible Props",
    "workflow": "Meshy + Setup",
    "tile": "/",
    "color": "#27272a",
    "accent": "#fde047",
    "solid": true,
    "destructible": false,
    "interactive": true,
    "pixelGrid8x8": [
      "...##...",
      "..####..",
      "..####..",
      "...##...",
      "...##...",
      "...##...",
      "...##...",
      "..####.."
    ]
  }
];

export const GRIMDARK_ASSET_BY_ID = Object.freeze(
  Object.fromEntries(GRIMDARK_ASSETS.map((asset) => [asset.id, asset]))
);

export const GRIMDARK_ASSET_BY_TILE = Object.freeze(
  Object.fromEntries(GRIMDARK_ASSETS.map((asset) => [asset.tile, asset]))
);

export function getAssetsByCategory(category) {
  return GRIMDARK_ASSETS.filter((asset) => asset.category === category);
}

export function getAssetsByWorkflow(workflow) {
  return GRIMDARK_ASSETS.filter((asset) => asset.workflow === workflow);
}

/**
 * Converts an 8x8 bit model (array of 8 strings of '#' and '.') into a numeric 0/1 bitmask matrix.
 */
export function toBitMatrix8x8(asset) {
  return asset.pixelGrid8x8.map((row) =>
    row.split('').map((ch) => (ch === '#' ? 1 : 0))
  );
}

/**
 * Helper: checks if (x, y) in an 8x8 grid is an empty ('.') neighbor of at least one filled ('#') pixel.
 */
export function isSilhouetteOutlinePixel8x8(grid, x, y) {
  const row = grid[y] || '........';
  if (row[x] === '#') return false;
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];
  for (let i = 0; i < dirs.length; i++) {
    const nx = x + dirs[i][0];
    const ny = y + dirs[i][1];
    if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) {
      if ((grid[ny] || '........')[nx] === '#') return true;
    }
  }
  return false;
}

/**
 * Helper: picks top-lit pixel color (top edge of a filled '#' column gets `accent`, interior gets `color`)
 * eliminating the noisy `(x + y) % 3 === 0` diagonal static stripe pattern.
 */
export function pickPixelLitColor8x8(grid, x, y, baseColor, accentColor) {
  const aboveFilled = y > 0 && (grid[y - 1] || '........')[x] === '#';
  return !aboveFilled ? (accentColor || baseColor) : (baseColor || accentColor);
}

/**
 * Draws an 8x8 bit/pixel model onto a CanvasRenderingContext2D at (dx, dy) with a given target size.
 * Pass 2 Silhouette Renderer: traces a 1px `#090d16` silhouette outline around filled (`#`) pixels
 * and leaves remaining `.` pixels transparent so Pass 1 ground shows cleanly underneath.
 */
export function drawAsset8x8(ctx, asset, dx, dy, size = 32, outlineColor = '#090d16') {
  if (!ctx || !asset || !Array.isArray(asset.pixelGrid8x8)) return;
  const grid = asset.pixelGrid8x8;
  const px = size / 8;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Sub-pass 2A: non-overlapping exterior 1px silhouette outline on empty ('.') neighbors
  if (outlineColor) {
    ctx.fillStyle = outlineColor;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (isSilhouetteOutlinePixel8x8(grid, x, y)) {
          ctx.fillRect(dx + x * px, dy + y * px, Math.ceil(px), Math.ceil(px));
        }
      }
    }
  }
  // Sub-pass 2B: crisp top-lit interior ('#') pixels (zero diagonal static stripes)
  for (let y = 0; y < 8; y++) {
    const row = grid[y] || '........';
    for (let x = 0; x < 8; x++) {
      if (row[x] === '#') {
        ctx.fillStyle = pickPixelLitColor8x8(grid, x, y, asset.color, asset.accent);
        ctx.fillRect(dx + x * px, dy + y * px, Math.ceil(px), Math.ceil(px));
      }
    }
  }
  ctx.restore();
}

/**
 * Renders an 8x8 bit/pixel model as an inline SVG `<g>` group at (dx, dy) with a given cell size.
 * Uses non-overlapping silhouette outline + top-edge highlight (no solid black box background).
 */
export function renderAsset8x8Svg(asset, dx, dy, size = 32, outlineColor = '#090d16', dimRatio = 1.0) {
  if (!asset || !Array.isArray(asset.pixelGrid8x8)) return '';
  const grid = asset.pixelGrid8x8;
  const px = size / 8;
  let rects = '';
  if (outlineColor) {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (isSilhouetteOutlinePixel8x8(grid, x, y)) {
          rects += `<rect x="${(dx + x * px).toFixed(1)}" y="${(dy + y * px).toFixed(1)}" width="${Math.ceil(px)}" height="${Math.ceil(px)}" fill="${outlineColor}" opacity="${dimRatio}"/>`;
        }
      }
    }
  }
  for (let y = 0; y < 8; y++) {
    const row = grid[y] || '........';
    for (let x = 0; x < 8; x++) {
      if (row[x] === '#') {
        const col = pickPixelLitColor8x8(grid, x, y, asset.color, asset.accent);
        rects += `<rect x="${(dx + x * px).toFixed(1)}" y="${(dy + y * px).toFixed(1)}" width="${Math.ceil(px)}" height="${Math.ceil(px)}" fill="${col}" opacity="${dimRatio}"/>`;
      }
    }
  }
  return rects;
}

/**
 * Renders a blueprint/world grid string array where characters map to GRIMDARK_ASSET_BY_TILE
 * using Two-Pass Figure-Ground Rendering (Pass 1: muted walkable floor; Pass 2: silhouette-outlined sprite).
 */
export function renderBlueprintGrid(ctx, gridRows, tileSize = 32, floorColor = '#131822') {
  if (!ctx || !Array.isArray(gridRows)) return;
  ctx.imageSmoothingEnabled = false;
  for (let row = 0; row < gridRows.length; row++) {
    const line = gridRows[row];
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const dx = col * tileSize;
      const dy = row * tileSize;
      // Pass 1: Muted Walkable Ground with subtle 1-2px mortar/grass fleck (<25% luminance)
      ctx.fillStyle = floorColor;
      ctx.fillRect(dx, dy, tileSize, tileSize);
      ctx.fillStyle = '#1c2230';
      ctx.fillRect(dx + ((col * 7 + row * 13) % (tileSize - 4)) + 2, dy + ((row * 11 + col * 5) % (tileSize - 4)) + 2, 2, 2);
      // Pass 2: Silhouette-outlined 8x8 asset
      const asset = GRIMDARK_ASSET_BY_TILE[ch];
      if (asset) {
        drawAsset8x8(ctx, asset, dx, dy, tileSize, '#090d16');
      }
    }
  }
}

export { PLAYER_SURVIVOR_BASE, FLAGSHIP_CAST_SPRITES } from './player_survivor_sheet.js';

