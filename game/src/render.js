// Canvas rendering: terrain, highlights, units, cursor and effects.
import { COLS, ROWS, TILE, MAP, CLASSES } from "./data.js";

const hash = (x, y, n) => {
  let h = (x * 374761393 + y * 668265263 + n * 974711) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};

function tileBase(ctx, x, y, code, time) {
  const px = x * TILE, py = y * TILE;
  const checker = (x + y) % 2 === 0;
  if (code === "~") {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, "#2b6ea8"); g.addColorStop(1, "#1d4e7d");
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "rgba(190,230,255,.55)"; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 480 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6, wy);
      ctx.quadraticCurveTo(px + 20, wy - 5, px + 34, wy);
      ctx.quadraticCurveTo(px + 48, wy + 5, px + 58, wy);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = checker ? "#5d7d3a" : "#547335";
  if (code === "F") ctx.fillStyle = checker ? "#46652f" : "#3f5c2b";
  if (code === "H") ctx.fillStyle = checker ? "#8a7a4a" : "#7d6e42";
  if (code === "R" || code === "=") ctx.fillStyle = "#a98a5c";
  if (code === "T") ctx.fillStyle = "#7d7466";
  ctx.fillRect(px, py, TILE, TILE);
  // scattered grass / pebbles for texture
  ctx.fillStyle = "rgba(0,0,0,.13)";
  for (let i = 0; i < 4; i++) {
    const gx = px + 6 + hash(x, y, i) * 50, gy = py + 6 + hash(y, x, i + 9) * 50;
    ctx.fillRect(gx, gy, 3, 2);
  }
  if (code === "F") {
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + hash(x, y, i + 20) * 32, ty = py + 20 + hash(y, x, i + 30) * 30;
      ctx.fillStyle = "#5a3d1e"; ctx.fillRect(tx - 2, ty + 8, 4, 8);
      ctx.fillStyle = i ? "#2e5626" : "#38652c";
      ctx.beginPath();
      ctx.moveTo(tx, ty - 18); ctx.lineTo(tx + 13, ty + 10); ctx.lineTo(tx - 13, ty + 10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,200,.16)";
      ctx.beginPath();
      ctx.moveTo(tx, ty - 18); ctx.lineTo(tx + 6, ty + 2); ctx.lineTo(tx - 2, ty + 2);
      ctx.closePath(); ctx.fill();
    }
  } else if (code === "H") {
    ctx.fillStyle = "#6e5c38";
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 50); ctx.lineTo(px + 26, py + 18); ctx.lineTo(px + 40, py + 50);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#96824f";
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 50); ctx.lineTo(px + 47, py + 26); ctx.lineTo(px + 59, py + 50);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8e0c8";
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 18); ctx.lineTo(px + 31, py + 26); ctx.lineTo(px + 21, py + 26);
    ctx.closePath(); ctx.fill();
  } else if (code === "=") {
    ctx.fillStyle = "#7d5c33";
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 2, py + 4 + i * 12, TILE - 4, 8);
    ctx.fillStyle = "#5f4423";
    ctx.fillRect(px + 4, py, 5, TILE); ctx.fillRect(px + TILE - 9, py, 5, TILE);
  } else if (code === "T") {
    ctx.fillStyle = "#948a78"; ctx.fillRect(px + 10, py + 14, 44, 40);
    ctx.fillStyle = "#6f6656";
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 12, py + 6, 8, 10);
    ctx.fillStyle = "#3d362b"; ctx.fillRect(px + 26, py + 32, 12, 22);
    ctx.fillStyle = "#c8433a";
    ctx.beginPath();
    ctx.moveTo(px + 32, py + 2); ctx.lineTo(px + 46, py + 7); ctx.lineTo(px + 32, py + 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#3d362b"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 32, py + 2); ctx.lineTo(px + 32, py + 16); ctx.stroke();
  } else if (code === "R") {
    ctx.fillStyle = "rgba(0,0,0,.16)";
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 8 + hash(x, y, i + 40) * 44, py + 8 + hash(y, x, i + 50) * 44, 6, 4);
  }
}

const BODY = {
  hero: ["#2f6fd0", "#1d4d96", "#ffd98a"],
  foe: ["#c0392b", "#7e2118", "#ffb199"],
};

function drawUnit(ctx, u, time, selected) {
  const cx = u.px * TILE + TILE / 2;
  const bob = u.acted ? 0 : Math.sin(time / 420 + u.id * 1.7) * 1.6;
  const cy = u.py * TILE + TILE / 2 + 4 + bob;
  const [main, dark, trim] = BODY[u.side];
  const boss = u.cls === "warlord";
  const s = boss ? 1.22 : 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  if (u.acted && u.side === "hero") ctx.globalAlpha = 0.55;
  // shadow + team ring
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(0, 22, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = selected ? 4 : 3;
  ctx.strokeStyle = selected ? "#ffd94d" : u.side === "hero" ? "#7cc0ff" : "#ff8a7a";
  ctx.beginPath(); ctx.ellipse(0, 21, 20, 7, 0, 0, Math.PI * 2); ctx.stroke();
  // cloak / body
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-14, 21); ctx.quadraticCurveTo(-16, -4, -7, -12);
  ctx.lineTo(7, -12); ctx.quadraticCurveTo(16, -4, 14, 21);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-11, 21); ctx.quadraticCurveTo(-12, -2, -5, -11);
  ctx.lineTo(5, -11); ctx.quadraticCurveTo(12, -2, 11, 21);
  ctx.closePath(); ctx.fill();
  // belt + emblem
  ctx.fillStyle = trim; ctx.fillRect(-10, 8, 20, 3);
  ctx.font = "bold 15px Georgia"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff6dd";
  ctx.fillText(CLASSES[u.cls].glyph, 0, 1);
  // head + helm / hood
  ctx.fillStyle = "#f0c49a";
  ctx.beginPath(); ctx.arc(0, -18, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = u.cls === "mage" || u.cls === "hexer" ? dark : "#9aa3ad";
  ctx.beginPath(); ctx.arc(0, -20, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  if (boss) {
    ctx.fillStyle = "#e8b64c";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6 - 3, -26); ctx.lineTo(i * 6, -36); ctx.lineTo(i * 6 + 3, -26);
      ctx.closePath(); ctx.fill();
    }
  } else if (u.cls === "knight" || u.cls === "brute") {
    ctx.fillStyle = trim; ctx.fillRect(-1.5, -32, 3, 8);
  }
  // weapon, by class
  ctx.strokeStyle = "#e8e2d2"; ctx.lineWidth = 3; ctx.lineCap = "round";
  const dir = u.side === "hero" ? 1 : -1;
  ctx.beginPath();
  if (u.cls === "archer" || u.cls === "bowman") {
    ctx.strokeStyle = "#7d5c33";
    ctx.arc(dir * 13, -4, 13, -1.2, 1.2, dir < 0);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dir * 13 + Math.cos(-1.2) * 13 * dir, -4 + Math.sin(-1.2) * 13);
    ctx.lineTo(dir * 13 + Math.cos(1.2) * 13 * dir, -4 + Math.sin(1.2) * 13);
    ctx.stroke();
  } else if (u.cls === "mage" || u.cls === "hexer" || u.cls === "cleric") {
    ctx.strokeStyle = "#6b4a2a";
    ctx.moveTo(dir * 13, 18); ctx.lineTo(dir * 15, -24); ctx.stroke();
    ctx.fillStyle = u.cls === "cleric" ? "#ffe98a" : "#ff9a3d";
    ctx.beginPath(); ctx.arc(dir * 15, -27, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,200,90,.35)";
    ctx.beginPath(); ctx.arc(dir * 15, -27, 9, 0, Math.PI * 2); ctx.fill();
  } else {
    const len = u.cls === "lancer" ? 34 : 24;
    ctx.moveTo(dir * 11, 6); ctx.lineTo(dir * (11 + len * 0.55), 6 - len * 0.8); ctx.stroke();
    ctx.strokeStyle = trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(dir * 8, 2); ctx.lineTo(dir * 15, 9); ctx.stroke();
  }
  if (u.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, u.flash);
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(0, -4, 24, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // name + HP bar
  const w = boss ? 58 : 50;
  const bx = cx - w / 2, by = u.py * TILE + 3;
  ctx.font = "bold 10px Georgia"; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(0,0,0,.55)";
  const label = u.name.split(" ").slice(-1)[0];
  ctx.fillRect(cx - ctx.measureText(label).width / 2 - 4, by - 1, ctx.measureText(label).width + 8, 12);
  ctx.fillStyle = "#fff3d6";
  ctx.fillText(label, cx, by + 8);
  ctx.fillStyle = "#1a1208"; ctx.fillRect(bx - 1, by + 13, w + 2, 7);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#63d14d" : frac > 0.25 ? "#e8b64c" : "#e04a3a";
  ctx.fillRect(bx, by + 14, w * frac, 5);
  ctx.font = "bold 9px Georgia"; ctx.fillStyle = "#fff";
  ctx.fillText(`${u.hp}`, cx, by + 19.5);
  if (u.level > 1) {
    ctx.fillStyle = "#ffd94d"; ctx.font = "bold 10px Georgia"; ctx.textAlign = "left";
    ctx.fillText("Lv" + u.level, bx + w + 3, by + 19);
  }
}

export function draw(ctx, G, time) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) tileBase(ctx, x, y, MAP[y][x], time);

  // movement tiles
  if (G.reachable && G.phase === "player") {
    for (const key of G.reachable.keys()) {
      const [x, y] = key.split(",").map(Number);
      ctx.fillStyle = "rgba(70,150,255,.42)";
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(170,215,255,.85)"; ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  // weapon-range ring tiles around selected unit
  if (G.selected && !G.selected.acted && G.phase === "player") {
    for (const t of G.rangeTiles) {
      ctx.fillStyle = "rgba(255,70,50,.10)";
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(255,110,90,.75)"; ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 4, t.y * TILE + 4, TILE - 8, TILE - 8);
    }
  }
  // path preview
  if (G.pathPreview && G.pathPreview.length > 1) {
    ctx.strokeStyle = "#ffe98a"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.setLineDash([2, 9]);
    ctx.beginPath();
    G.pathPreview.forEach((p, i) => {
      const px = p.x * TILE + 32, py = p.y * TILE + 32;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // grid lines
  ctx.strokeStyle = "rgba(20,14,6,.35)"; ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * TILE + .5, 0); ctx.lineTo(x * TILE + .5, ROWS * TILE); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * TILE + .5); ctx.lineTo(COLS * TILE, y * TILE + .5); ctx.stroke(); }

  const sorted = [...G.units].filter(u => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, time, G.selected === u);

  // floating combat text
  ctx.textAlign = "center";
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
    ctx.font = "bold 21px Georgia";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.75)";
    const fx = f.x * TILE + 32, fy = f.y * TILE + 18 - f.age / 28;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  }
  // cursor
  const pulse = 2 + Math.sin(time / 180) * 1.2;
  ctx.strokeStyle = "#ffe98a"; ctx.lineWidth = 3;
  const cx = G.cursor.x * TILE, cy = G.cursor.y * TILE;
  const L = 15, o = pulse;
  ctx.beginPath();
  ctx.moveTo(cx + o, cy + o + L); ctx.lineTo(cx + o, cy + o); ctx.lineTo(cx + o + L, cy + o);
  ctx.moveTo(cx + TILE - o - L, cy + o); ctx.lineTo(cx + TILE - o, cy + o); ctx.lineTo(cx + TILE - o, cy + o + L);
  ctx.moveTo(cx + TILE - o, cy + TILE - o - L); ctx.lineTo(cx + TILE - o, cy + TILE - o); ctx.lineTo(cx + TILE - o - L, cy + TILE - o);
  ctx.moveTo(cx + o + L, cy + TILE - o); ctx.lineTo(cx + o, cy + TILE - o); ctx.lineTo(cx + o, cy + TILE - o - L);
  ctx.stroke();
  // vignette
  const v = ctx.createRadialGradient(384, 288, 300, 384, 288, 620);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(10,6,2,.38)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}
