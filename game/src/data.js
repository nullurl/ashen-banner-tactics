// Ashen Banner — map, terrain and roster definitions.
export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;

// Terrain codes: . plain  F forest  H hill  ~ river  = bridge  T fort  R road
export const MAP = [
  "..F...~~..F.",
  ".F....~~.H..",
  "...HH.~~..T.",
  "..F...==....",
  ".R.RR.~~.F..",
  "..F...~~....",
  ".H....~~.F..",
  "....F.~~..H.",
  ".T....~~...F",
];

export const TERRAIN = {
  ".": { name: "Plain", cost: 1, def: 0, avoid: 0 },
  R: { name: "Road", cost: 1, def: 0, avoid: 0 },
  F: { name: "Forest", cost: 2, def: 2, avoid: 20 },
  H: { name: "Hill", cost: 2, def: 1, avoid: 10 },
  "~": { name: "River", cost: 99, def: 0, avoid: 0 },
  "=": { name: "Bridge", cost: 1, def: 0, avoid: 0 },
  T: { name: "Fort", cost: 1, def: 3, avoid: 15 },
};

export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];

export const CLASSES = {
  knight: { label: "Knight", glyph: "♞", weapon: "Oathblade", ability: "Power Strike", abilityText: "+7 damage on the next attack" },
  archer: { label: "Archer", glyph: "➶", weapon: "Yew Longbow", ability: "Volley", abilityText: "shoot every foe in range for 60%" },
  mage: { label: "Ember Mage", glyph: "✦", weapon: "Cinder Staff", ability: "Ember Nova", abilityText: "blast a foe and its neighbours" },
  cleric: { label: "Cleric", glyph: "✚", weapon: "Dawn Mace", ability: "Mend", abilityText: "restore 14 HP to an ally in range 2" },
  lancer: { label: "Lancer", glyph: "♜", weapon: "Ash Lance", ability: "Lance Charge", abilityText: "+3 move, then strike for +5" },
  brute: { label: "Brute", glyph: "♟", weapon: "War Maul", ability: "—", abilityText: "" },
  raider: { label: "Raider", glyph: "♟", weapon: "Hook Axe", ability: "—", abilityText: "" },
  hexer: { label: "Hexer", glyph: "☾", weapon: "Hex Bolt", ability: "—", abilityText: "" },
  bowman: { label: "Bowman", glyph: "➶", weapon: "Short Bow", ability: "—", abilityText: "" },
  warlord: { label: "Warlord", glyph: "♛", weapon: "Vexbrand", ability: "—", abilityText: "" },
};

let nextId = 1;
function unit(name, side, cls, x, y, hp, move, range, atk, def, spd) {
  return {
    id: nextId++, name, side, cls, x, y,
    hp, maxHp: hp, move, range, atk, def, spd,
    level: 1, xp: 0, acted: false, moved: false, cooldown: 0,
    px: x, py: y, flash: 0, dead: false,
  };
}

export function makeRoster() {
  nextId = 1;
  return [
    // The Ashen Banner — five heroes holding the west bank.
    unit("Ser Branna", "hero", "knight", 2, 4, 34, 4, [1, 1], 11, 6, 7),
    unit("Wren", "hero", "archer", 1, 2, 24, 5, [2, 3], 10, 3, 11),
    unit("Cinder Mae", "hero", "mage", 1, 6, 22, 4, [1, 2], 12, 2, 9),
    unit("Brother Ansel", "hero", "cleric", 0, 4, 26, 4, [1, 1], 7, 4, 8),
    unit("Tomas Vale", "hero", "lancer", 3, 6, 30, 6, [1, 1], 10, 5, 10),
    // The Ember host — seven foes east of the river.
    unit("Ghor the Brute", "foe", "brute", 8, 3, 36, 4, [1, 1], 11, 4, 5),
    unit("Ska Raider", "foe", "raider", 9, 5, 26, 6, [1, 1], 10, 3, 10),
    unit("Mire Hexer", "foe", "hexer", 10, 2, 22, 4, [1, 2], 11, 2, 8),
    unit("Pell Bowman", "foe", "bowman", 10, 6, 23, 5, [2, 3], 9, 3, 9),
    unit("Udda Raider", "foe", "raider", 8, 7, 26, 6, [1, 1], 10, 3, 10),
    unit("Karg Brute", "foe", "brute", 9, 1, 36, 4, [1, 1], 11, 4, 5),
    unit("Warlord Vex", "foe", "warlord", 10, 4, 44, 5, [1, 1], 13, 7, 9),
  ];
}
