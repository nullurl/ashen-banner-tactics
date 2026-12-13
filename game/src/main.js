// Ashen Banner — turn-based tactics on the Ember Vale.
// Five heroes hold the west bank against Warlord Vex's Ember host.
import { COLS, ROWS, TILE, MAP, CLASSES, terrainAt, makeRoster } from "./data.js";
import { draw } from "./render.js";
import { sfx, setSound, soundOn } from "./audio.js";

const $ = id => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");
const key = (x, y) => x + "," + y;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const alive = side => G.units.filter(u => !u.dead && u.side === side);
const unitAt = (x, y) => G.units.find(u => !u.dead && u.x === x && u.y === y);

let G;
function newGame(scene) {
  G = {
    units: makeRoster(), round: 1, phase: "player", selected: null,
    reachable: null, rangeTiles: [], pathPreview: null,
    cursor: { x: 2, y: 4 }, hover: null, abilityArmed: false,
    undo: null, busy: false, over: false, floaters: [], log: [],
  };
  if (scene === "clash") setupClash();
  if (scene === "finale") setupFinale();
  log("The Ember host crosses at the bridge. Hold the vale, banner-bearers!", "sys");
  if (scene === "clash") log("Round 3 — Wren's volley is ready; Vex watches from the east fort road.", "sys");
  if (scene === "finale") log("Round 6 — Vex is cornered at the fort. Finish it!", "sys");
  const first = alive("hero").find(u => !u.acted);
  if (first) select(first);
  refresh();
}

function place(name, x, y, hp) {
  const u = G.units.find(v => v.name === name);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp) u.hp = hp;
  return u;
}
function setupClash() {
  G.round = 3;
  place("Ser Branna", 5, 3, 27); place("Wren", 4, 2, 24);
  place("Cinder Mae", 4, 5, 19); place("Brother Ansel", 3, 4, 26);
  place("Tomas Vale", 5, 5, 23);
  place("Ghor the Brute", 7, 3, 24); place("Ska Raider", 7, 5, 18);
  place("Mire Hexer", 9, 2, 22); place("Pell Bowman", 9, 6, 15);
  place("Udda Raider", 8, 7, 26); place("Karg Brute", 8, 1, 30);
  place("Warlord Vex", 10, 4, 44);
  G.units.find(u => u.name === "Wren").level = 2;
  G.units.find(u => u.name === "Ser Branna").level = 2;
  G.cursor = { x: 4, y: 2 };
}
function setupFinale() {
  G.round = 6;
  place("Ser Branna", 9, 4, 21); place("Wren", 8, 2, 18);
  place("Cinder Mae", 8, 6, 15); place("Brother Ansel", 8, 5, 20);
  place("Tomas Vale", 9, 5, 17);
  place("Ghor the Brute", 10, 3, 9); place("Mire Hexer", 11, 2, 8);
  place("Warlord Vex", 10, 4, 16);
  for (const n of ["Ska Raider", "Pell Bowman", "Udda Raider", "Karg Brute"]) {
    const u = G.units.find(v => v.name === n);
    u.dead = true; u.hp = 0;
  }
  for (const u of alive("hero")) u.level = 3;
  G.cursor = { x: 9, y: 4 };
}

// ---------- movement & range ----------
function reachableTiles(u, bonus = 0) {
  const budget = u.move + bonus;
  const seen = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, from: null }]]);
  const queue = [seen.get(key(u.x, u.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const step = terrainAt(x, y).cost;
      if (step > 50) continue;
      const occ = unitAt(x, y);
      if (occ && occ.side !== u.side) continue; // cannot pass through foes
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const prev = seen.get(key(x, y));
      if (!prev || cost < prev.cost) {
        const node = { x, y, cost, from: cur };
        seen.set(key(x, y), node);
        queue.push(node);
      }
    }
  }
  for (const [k, node] of seen) {
    const occ = unitAt(node.x, node.y);
    if (occ && occ !== u) seen.delete(k); // may pass allies, not stop on them
  }
  return seen;
}

function rangeOf(u, x = u.x, y = u.y) {
  let [lo, hi] = u.range;
  if (MAP[y][x] === "H" && hi >= 2) hi += 1; // high ground extends missile range
  return [lo, hi];
}
function tilesInRange(u, x = u.x, y = u.y) {
  const [lo, hi] = rangeOf(u, x, y);
  const out = [];
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= lo && d <= hi) out.push({ x: tx, y: ty });
    }
  return out;
}
const inRange = (u, target) => {
  const [lo, hi] = rangeOf(u);
  const d = dist(u, target);
  return d >= lo && d <= hi;
};

// ---------- combat ----------
function forecast(att, def, bonusDmg = 0) {
  const terr = terrainAt(def.x, def.y);
  const dmg = Math.max(1, att.atk + bonusDmg - def.def - terr.def);
  const hit = Math.max(35, Math.min(100, 92 - terr.avoid - (def.spd - att.spd) * 2));
  let counter = null;
  if (inRange(def, att)) {
    const at = terrainAt(att.x, att.y);
    counter = {
      dmg: Math.max(1, def.atk - att.def - at.def),
      hit: Math.max(35, Math.min(100, 92 - at.avoid - (att.spd - def.spd) * 2)),
    };
  }
  return { dmg, hit, counter };
}

function floater(u, text, color) {
  G.floaters.push({ x: u.x, y: u.y, text, color, age: 0 });
}
function gainXp(u, amount) {
  if (u.side !== "hero" || u.dead) return;
  u.xp += amount;
  while (u.xp >= 100) {
    u.xp -= 100; u.level += 1;
    u.atk += 2; u.def += 1; u.maxHp += 4; u.hp = Math.min(u.maxHp, u.hp + 6);
    floater(u, "LEVEL " + u.level + "!", "#ffd94d");
    log(`${u.name} reaches level ${u.level}!`, "good");
    sfx.level();
  }
}
function strike(att, def, bonusDmg = 0, scale = 1) {
  const f = forecast(att, def, bonusDmg);
  if (Math.random() * 100 > f.hit) {
    floater(def, "MISS", "#cfd8e3");
    log(`${att.name} swings at ${def.name} — and misses.`, att.side === "hero" ? "bad" : "good");
    sfx.miss();
    gainXp(att, 12);
    return false;
  }
  const dmg = Math.max(1, Math.round((f.dmg + Math.floor(Math.random() * 3)) * scale));
  def.hp -= dmg;
  def.flash = 1;
  floater(def, "-" + dmg, def.side === "hero" ? "#ff9a8a" : "#ffe98a");
  log(`${att.name} hits ${def.name} for ${dmg}${def.hp <= 0 ? " — slain!" : ` (${Math.max(0, def.hp)} HP left)`}.`,
      att.side === "hero" ? "good" : "bad");
  sfx.hit();
  gainXp(att, def.hp <= 0 ? 60 : 30);
  if (def.hp <= 0) kill(def);
  return true;
}
function kill(u) {
  u.hp = 0; u.dead = true;
  floater(u, "✝", "#ffffff");
  sfx.death();
  if (G.selected === u) G.selected = null;
  checkEnd();
}
function attack(att, def, bonusDmg = 0) {
  const hit = strike(att, def, bonusDmg);
  if (hit && !def.dead && !att.dead && inRange(def, att) && !G.over) {
    setTimeout(() => { if (!att.dead && !def.dead) strike(def, att); refresh(); }, 420);
  }
}

// ---------- selection & actions ----------
function select(u) {
  G.selected = u;
  G.abilityArmed = false;
  G.reachable = u && !u.moved && !u.acted ? reachableTiles(u) : null;
  G.rangeTiles = u ? tilesInRange(u) : [];
  G.cursor = u ? { x: u.x, y: u.y } : G.cursor;
  sfx.select();
  refresh();
}
function deselect() {
  G.selected = null; G.reachable = null; G.rangeTiles = [];
  G.pathPreview = null; G.abilityArmed = false;
  refresh();
}
function finishUnit(u) {
  u.acted = true;
  G.undo = null;
  const next = alive("hero").find(h => !h.acted);
  if (next) select(next);
  else { deselect(); log("All heroes have acted — press End Turn.", "sys"); refresh(); }
}

function animateMove(u, path, done) {
  G.busy = true;
  let i = 0;
  const step = () => {
    if (i >= path.length) { G.busy = false; done && done(); refresh(); return; }
    const target = path[i++];
    const fromX = u.px, fromY = u.py, t0 = performance.now();
    const glide = now => {
      const t = Math.min(1, (now - t0) / 130);
      u.px = fromX + (target.x - fromX) * t;
      u.py = fromY + (target.y - fromY) * t;
      if (t < 1) requestAnimationFrame(glide);
      else { u.x = target.x; u.y = target.y; u.px = target.x; u.py = target.y; step(); }
    };
    requestAnimationFrame(glide);
  };
  sfx.move();
  step();
}
function pathTo(node) {
  const path = [];
  for (let n = node; n && n.from; n = n.from) path.unshift({ x: n.x, y: n.y });
  return path;
}

function moveSelectedTo(x, y) {
  const u = G.selected;
  const node = G.reachable && G.reachable.get(key(x, y));
  if (!u || !node || G.busy) return false;
  G.undo = { unit: u, x: u.x, y: u.y };
  u.moved = true;
  G.reachable = null; G.pathPreview = null;
  animateMove(u, pathTo(node), () => {
    G.rangeTiles = tilesInRange(u);
    log(`${u.name} moves to the ${terrainAt(u.x, u.y).name.toLowerCase()}. Now strike, use an ability, or wait.`);
    refresh();
  });
  return true;
}

function useAbility(u, target) {
  const cls = CLASSES[u.cls];
  u.cooldown = 3;
  G.abilityArmed = false;
  if (u.cls === "knight" && target) {
    log(`${u.name} unleashes Power Strike!`, "sys");
    attack(u, target, 7);
    finishUnit(u);
  } else if (u.cls === "lancer" && target) {
    log(`${u.name} charges with the Ash Lance!`, "sys");
    attack(u, target, 5);
    finishUnit(u);
  } else if (u.cls === "mage" && target) {
    log(`${u.name} calls an Ember Nova on ${target.name}!`, "sys");
    sfx.nova();
    const victims = alive("foe").filter(f => dist(f, target) <= 1);
    for (const v of victims) strike(u, v, 3, v === target ? 1 : 0.6);
    finishUnit(u);
  } else if (u.cls === "cleric" && target) {
    const healed = Math.min(14, target.maxHp - target.hp);
    target.hp += healed;
    floater(target, "+" + healed, "#8ae68a");
    log(`${u.name} mends ${target.name} for ${healed} HP.`, "good");
    sfx.heal();
    gainXp(u, 35);
    finishUnit(u);
  } else if (u.cls === "archer") {
    const victims = alive("foe").filter(f => inRange(u, f));
    if (!victims.length) { u.cooldown = 0; log("No foe in bow range for a Volley.", "bad"); refresh(); return; }
    log(`${u.name} looses a Volley at ${victims.length} foe${victims.length > 1 ? "s" : ""}!`, "sys");
    for (const v of victims) strike(u, v, 0, 0.6);
    finishUnit(u);
  }
  void cls;
  refresh();
}

function abilityTargets(u) {
  if (u.cls === "cleric") return alive("hero").filter(h => h !== u && dist(u, h) <= 2 && h.hp < h.maxHp);
  if (u.cls === "archer") return alive("foe").filter(f => inRange(u, f));
  return alive("foe").filter(f => inRange(u, f));
}

function clickTile(x, y) {
  if (G.busy || G.over || G.phase !== "player") return;
  G.cursor = { x, y };
  const clicked = unitAt(x, y);
  const u = G.selected;

  if (u && !u.acted && G.abilityArmed) {
    if (u.cls === "archer") { useAbility(u, null); return; }
    if (clicked && abilityTargets(u).includes(clicked)) { useAbility(u, clicked); return; }
    G.abilityArmed = false; refresh(); return;
  }
  if (clicked && clicked.side === "hero" && !clicked.acted) { select(clicked); return; }
  if (u && !u.acted && clicked && clicked.side === "foe" && inRange(u, clicked)) {
    attack(u, clicked);
    finishUnit(u);
    return;
  }
  if (u && !u.moved && !u.acted && moveSelectedTo(x, y)) return;
  if (clicked) { // inspect any unit
    G.selected = clicked.side === "hero" && !clicked.acted ? clicked : G.selected;
    showUnit(clicked);
    if (clicked.side === "hero" && !clicked.acted) select(clicked);
    refresh();
    return;
  }
  deselect();
}

// ---------- enemy phase ----------
function enemyAct(u, done) {
  if (u.dead || G.over) return done();
  const heroes = alive("hero");
  if (!heroes.length) return done();
  // Prefer a hero already in range (weakest first), else advance on the nearest.
  let targets = heroes.filter(h => inRange(u, h)).sort((a, b) => a.hp - b.hp);
  const finish = () => {
    targets = alive("hero").filter(h => inRange(u, h)).sort((a, b) => a.hp - b.hp);
    if (targets.length && !u.dead) {
      setTimeout(() => { attack(u, targets[0]); setTimeout(done, 480); }, 260);
    } else done();
  };
  if (targets.length) return finish();
  const reach = reachableTiles(u);
  let best = null, bestScore = 1e9;
  for (const node of reach.values()) {
    for (const h of heroes) {
      const d = Math.abs(node.x - h.x) + Math.abs(node.y - h.y);
      const [lo, hi] = rangeOf(u, node.x, node.y);
      const canHit = d >= lo && d <= hi ? 0 : 100;
      const score = canHit + d * 4 + node.cost - terrainAt(node.x, node.y).def * 2;
      if (score < bestScore) { bestScore = score; best = node; }
    }
  }
  if (!best || (best.x === u.x && best.y === u.y)) return finish();
  animateMove(u, pathTo(best), finish);
}

function endTurn() {
  if (G.busy || G.over || G.phase !== "player") return;
  G.phase = "enemy";
  deselect();
  log(`— Enemy phase, round ${G.round} —`, "sys");
  sfx.turn();
  refresh();
  const foes = alive("foe").sort((a, b) => b.spd - a.spd);
  let i = 0;
  const next = () => {
    if (G.over) return;
    if (i >= foes.length) return startRound();
    const foe = foes[i++];
    foe.acted = true;
    refresh();
    setTimeout(() => enemyAct(foe, next), 240);
  };
  setTimeout(next, 420);
}

function startRound() {
  G.round += 1;
  G.phase = "player";
  for (const u of G.units) {
    u.acted = false; u.moved = false;
    if (u.cooldown > 0) u.cooldown -= 1;
    if (!u.dead && MAP[u.y][u.x] === "T" && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      floater(u, "+" + healed, "#8ae68a");
      log(`${u.name} recovers ${healed} HP at the fort.`, u.side === "hero" ? "good" : "bad");
    }
  }
  log(`— Round ${G.round}: your move —`, "sys");
  sfx.turn();
  const first = alive("hero")[0];
  if (first) select(first);
  refresh();
}

function checkEnd() {
  if (G.over) return;
  const heroes = alive("hero").length, foes = alive("foe").length;
  if (foes === 0 || heroes === 0) {
    G.over = true;
    const won = foes === 0;
    $("bannerTitle").textContent = won ? "VICTORY" : "DEFEAT";
    $("bannerText").textContent = won
      ? `The Ember host is broken in ${G.round} rounds. The Ashen Banner still flies over Ember Vale.`
      : "The banner falls in the river mist. Ember Vale burns — rally and try again.";
    $("banner").classList.remove("hidden");
    log(won ? "Victory! The vale is yours." : "Defeat. The banner has fallen.", "sys");
    won ? sfx.win() : sfx.lose();
    refresh();
  }
}

// ---------- UI ----------
function log(text, kind = "") {
  G.log.unshift({ text, kind });
  G.log = G.log.slice(0, 9);
}
function showUnit(u) {
  const cls = CLASSES[u.cls];
  const [lo, hi] = rangeOf(u);
  $("unitName").textContent = `${cls.glyph} ${u.name} — ${cls.label}${u.level > 1 ? " · Lv" + u.level : ""}`;
  $("unitStats").innerHTML =
    `<div class="hpbar${u.hp / u.maxHp < 0.35 ? " low" : ""}"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i></div>` +
    `<table>
      <tr><td>Health</td><td><b>${Math.max(0, u.hp)} / ${u.maxHp}</b>${u.side === "hero" ? ` · XP ${u.xp}/100` : ""}</td></tr>
      <tr><td>Weapon</td><td>${cls.weapon} · range ${lo}–${hi}</td></tr>
      <tr><td>Move / Speed</td><td>${u.move} tiles · speed ${u.spd}</td></tr>
      <tr><td>Attack / Defence</td><td>${u.atk} / ${u.def} (+${terrainAt(u.x, u.y).def} ${terrainAt(u.x, u.y).name.toLowerCase()})</td></tr>
      ${u.side === "hero" ? `<tr><td>Ability</td><td><b>${cls.ability}</b> — ${cls.abilityText}${u.cooldown ? ` (ready in ${u.cooldown})` : ""}</td></tr>` : ""}
    </table>`;
}
function showForecast() {
  const u = G.selected, box = $("forecast");
  const hover = G.hover && unitAt(G.hover.x, G.hover.y);
  if (!u || u.acted || !hover || hover.side !== "foe" || !inRange(u, hover)) {
    if (u && G.abilityArmed) {
      box.innerHTML = `<div class="fc"><b>${CLASSES[u.cls].ability} armed.</b> ${u.cls === "archer" ? "Click anywhere to loose the volley." : "Click a highlighted target."}</div>`;
    } else if (u && !u.acted) {
      const foes = alive("foe").filter(f => inRange(u, f));
      box.innerHTML = foes.length
        ? `<div class="fc">In range: ${foes.map(f => `<b>${f.name}</b> (${f.hp} HP)`).join(", ")}. Hover a foe for the forecast, click to attack.</div>`
        : `<div class="fc">No foe in weapon range yet — move on a blue tile, then strike.</div>`;
    } else box.innerHTML = "";
    return;
  }
  const bonus = G.abilityArmed && (u.cls === "knight" ? 7 : u.cls === "lancer" ? 5 : u.cls === "mage" ? 3 : 0);
  const f = forecast(u, hover, bonus || 0);
  box.innerHTML = `<div class="fc"><b>Forecast:</b> ${u.name} → ${hover.name}<br>` +
    `Damage <b>${f.dmg}–${f.dmg + 2}</b> · hit <b>${f.hit}%</b>` +
    (f.counter ? `<br>Counter: <b>${f.counter.dmg}–${f.counter.dmg + 2}</b> · hit <b>${f.counter.hit}%</b>` : "<br>No counterattack — out of their reach.") +
    `</div>`;
}
function refresh() {
  $("roundLabel").textContent = "Round " + G.round;
  const phase = $("phaseLabel");
  phase.textContent = G.over ? "BATTLE OVER" : G.phase === "player" ? "PLAYER PHASE" : "ENEMY PHASE";
  phase.className = G.phase === "enemy" ? "enemy" : "";
  const order = [...G.units].filter(u => !u.dead).sort((a, b) => b.spd - a.spd || a.id - b.id);
  $("turnOrder").innerHTML = order.map(u =>
    `<li class="${u.side}${u.acted ? " done" : ""}${G.selected === u ? " active" : ""}">` +
    `<span class="pip">${CLASSES[u.cls].glyph}</span>${u.name.split(" ").slice(-1)[0]} ${u.hp}♥</li>`).join("");
  const heroes = alive("hero"), foes = alive("foe");
  $("heroCount").textContent = `${heroes.length} hero${heroes.length === 1 ? "" : "es"} · ${heroes.filter(h => !h.acted).length} to act`;
  $("foeCount").textContent = `${foes.length} enem${foes.length === 1 ? "y" : "ies"}${foes.some(f => f.cls === "warlord") ? " · Vex lives" : ""}`;
  $("heroHp").textContent = heroes.reduce((s, u) => s + u.hp, 0) + " HP";
  $("foeHp").textContent = foes.reduce((s, u) => s + u.hp, 0) + " HP";
  const u = G.selected;
  if (u) showUnit(u);
  showForecast();
  const canAct = u && u.side === "hero" && !u.acted && G.phase === "player" && !G.busy && !G.over;
  $("abilityBtn").disabled = !canAct || u.cooldown > 0;
  $("abilityBtn").textContent = u && u.side === "hero"
    ? `${CLASSES[u.cls].ability}${u.cooldown ? ` (${u.cooldown})` : " (Q)"}` : "Ability (Q)";
  $("abilityBtn").className = G.abilityArmed ? "armed" : "";
  $("waitBtn").disabled = !canAct;
  $("undoBtn").disabled = !(canAct && G.undo && G.undo.unit === u);
  $("endBtn").disabled = G.phase !== "player" || G.busy || G.over;
  $("log").innerHTML = G.log.map(e => `<li class="${e.kind}">${e.text}</li>`).join("");
}

// ---------- input ----------
function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / r.width * COLS);
  const y = Math.floor((e.clientY - r.top) / r.height * ROWS);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}
canvas.addEventListener("click", e => {
  canvas.focus();
  const t = tileFromEvent(e);
  if (t) clickTile(t.x, t.y);
});
canvas.addEventListener("mousemove", e => {
  const t = tileFromEvent(e);
  G.hover = t;
  if (t && G.selected && G.reachable && !G.selected.moved) {
    const node = G.reachable.get(key(t.x, t.y));
    G.pathPreview = node ? [{ x: G.selected.x, y: G.selected.y }, ...pathTo(node)] : null;
  } else G.pathPreview = null;
  showForecast();
});
canvas.addEventListener("mouseleave", () => { G.hover = null; G.pathPreview = null; showForecast(); });

function cycleHero() {
  const ready = alive("hero").filter(h => !h.acted);
  if (!ready.length) return;
  const idx = ready.indexOf(G.selected);
  select(ready[(idx + 1) % ready.length]);
}
function armAbility() {
  const u = G.selected;
  if (!u || u.side !== "hero" || u.acted || u.cooldown > 0 || G.phase !== "player" || G.busy) return;
  if (u.cls === "lancer" && !u.moved) {
    // Lance Charge grants +3 movement before the strike.
    G.reachable = reachableTiles(u, 3);
    log("Lance Charge: Tomas may move 3 extra tiles this turn.", "sys");
  }
  G.abilityArmed = !G.abilityArmed;
  if (G.abilityArmed && u.cls === "archer" && !abilityTargets(u).length)
    log("No foe in bow range — move first, then volley.", "bad");
  refresh();
}
$("abilityBtn").addEventListener("click", armAbility);
$("waitBtn").addEventListener("click", () => { if (G.selected) { log(`${G.selected.name} waits.`); finishUnit(G.selected); } });
$("undoBtn").addEventListener("click", () => {
  const u = G.selected;
  if (!u || !G.undo || G.undo.unit !== u || G.busy) return;
  u.x = G.undo.x; u.y = G.undo.y; u.px = u.x; u.py = u.y;
  u.moved = false; G.undo = null;
  select(u);
});
$("endBtn").addEventListener("click", endTurn);
$("restartBtn").addEventListener("click", () => { $("banner").classList.add("hidden"); newGame(); });
$("bannerBtn").addEventListener("click", () => { $("banner").classList.add("hidden"); newGame(); });
$("soundBtn").addEventListener("click", e => {
  setSound(!soundOn());
  e.target.textContent = "Sound: " + (soundOn() ? "on" : "off");
});
$("helpBtn").addEventListener("click", () => $("help").classList.remove("hidden"));
$("helpClose").addEventListener("click", () => $("help").classList.add("hidden"));

document.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    G.cursor.x = Math.max(0, Math.min(COLS - 1, G.cursor.x + moves[k][0]));
    G.cursor.y = Math.max(0, Math.min(ROWS - 1, G.cursor.y + moves[k][1]));
    G.hover = { ...G.cursor };
    if (G.selected && G.reachable && !G.selected.moved) {
      const node = G.reachable.get(key(G.cursor.x, G.cursor.y));
      G.pathPreview = node ? [{ x: G.selected.x, y: G.selected.y }, ...pathTo(node)] : null;
    }
    showForecast();
    e.preventDefault();
  } else if (k === "enter" || k === " ") {
    if (document.activeElement === canvas || k === "enter") { clickTile(G.cursor.x, G.cursor.y); e.preventDefault(); }
  } else if (k === "tab") { cycleHero(); e.preventDefault(); }
  else if (k === "q") armAbility();
  else if (k === "e") endTurn();
  else if (k === "escape") { G.abilityArmed = false; deselect(); $("help").classList.add("hidden"); }
});

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = now - last;
  last = now;
  for (const f of G.floaters) f.age += dt;
  G.floaters = G.floaters.filter(f => f.age < 1150);
  for (const u of G.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 380);
  draw(ctx, G, now);
  requestAnimationFrame(frame);
}

const scene = location.hash.replace("#", "");
newGame(["clash", "finale"].includes(scene) ? scene : null);
if (scene === "clash") select(G.units.find(u => u.name === "Wren"));
if (scene === "finale") select(G.units.find(u => u.name === "Ser Branna"));
canvas.focus();
requestAnimationFrame(frame);
