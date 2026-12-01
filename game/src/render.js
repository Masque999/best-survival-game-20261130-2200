// Emberwild — drawing. One clear job: everything the player sees, from the valley floor
// to the HUD. It never changes the world; it reads the state and paints one frame.
import { WORLD_W, WORLD_H, VIEW_W, VIEW_H, PLAYER, CRAFT, WOLF } from './config.js';
import { daylight, dayFraction, isNight } from './world.js';
import { noise2 } from './random.js';

/** Pre-rendered valley floor, drawn once per world so the loop stays cheap. */
export function buildTerrain(state) {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const g = c.getContext('2d');
  g.fillStyle = '#5d8a48';
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  for (let x = 0; x < WORLD_W; x += 90) {
    for (let y = 0; y < WORLD_H; y += 90) {
      const n = noise2(x * 0.01, y * 0.01, state.seed);
      g.fillStyle = n > 0.62 ? 'rgba(70,110,52,0.28)' : n > 0.5 ? 'rgba(140,170,80,0.16)' : 'rgba(90,140,66,0.14)';
      g.fillRect(x, y, 90, 90);
    }
  }
  // The pond and its sandy shore.
  const pond = state.pond;
  g.fillStyle = '#c9b183';
  g.beginPath();
  g.ellipse(pond.x, pond.y, pond.rx + 22, pond.ry + 18, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#4f8fb5';
  g.beginPath();
  g.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.ellipse(pond.x - 40, pond.y - 30, pond.rx * 0.55, pond.ry * 0.4, -0.3, 0, Math.PI * 2);
  g.fill();
  // Flowers.
  for (const f of state.flowers) {
    g.fillStyle = f.hue;
    g.beginPath();
    g.arc(f.x, f.y, 3, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function camera(state) {
  const p = state.player;
  const x = Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2));
  const y = Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2));
  return { x, y };
}

function drawTree(g, t, time) {
  const sway = Math.sin(time * 1.2 + t.sway) * 2;
  g.fillStyle = '#6b4a2f';
  g.fillRect(t.x - 4, t.y - 6, 8, 22);
  g.fillStyle = '#2f6b34';
  for (let i = 0; i < 3; i += 1) {
    const w = 44 - i * 11;
    const y = t.y - 8 - i * 20;
    g.beginPath();
    g.moveTo(t.x + sway * (i + 1) * 0.4 - w / 2, y);
    g.lineTo(t.x + sway * (i + 1) * 0.4, y - 26);
    g.lineTo(t.x + sway * (i + 1) * 0.4 + w / 2, y);
    g.closePath();
    g.fill();
  }
  if (t.hp < t.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(t.x - 16, t.y - 58, 32, 5);
    g.fillStyle = '#ffd23f';
    g.fillRect(t.x - 16, t.y - 58, 32 * (t.hp / t.maxHp), 5);
  }
}

function drawRock(g, r) {
  g.save();
  g.translate(r.x, r.y);
  g.rotate(r.rot);
  g.fillStyle = '#9aa0a8';
  g.beginPath();
  g.moveTo(-18, 8);
  g.lineTo(-12, -12);
  g.lineTo(6, -16);
  g.lineTo(18, -2);
  g.lineTo(12, 10);
  g.closePath();
  g.fill();
  g.fillStyle = '#c3c8cf';
  g.beginPath();
  g.moveTo(-12, -12);
  g.lineTo(6, -16);
  g.lineTo(10, -4);
  g.lineTo(-6, -2);
  g.closePath();
  g.fill();
  g.restore();
  if (r.hp < r.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(r.x - 16, r.y - 26, 32, 5);
    g.fillStyle = '#ffd23f';
    g.fillRect(r.x - 16, r.y - 26, 32 * (r.hp / r.maxHp), 5);
  }
}

function drawBush(g, b) {
  g.fillStyle = '#3f7d3a';
  g.beginPath();
  g.arc(b.x - 10, b.y, 12, 0, Math.PI * 2);
  g.arc(b.x + 10, b.y, 12, 0, Math.PI * 2);
  g.arc(b.x, b.y - 8, 13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e86a8a';
  for (let i = 0; i < b.berries; i += 1) {
    g.beginPath();
    g.arc(b.x - 10 + i * 10, b.y - 6 + (i % 2) * 8, 3.4, 0, Math.PI * 2);
    g.fill();
  }
}

function drawTuft(g, t, time) {
  const sway = Math.sin(time * 2 + t.x * 0.05) * 2;
  g.strokeStyle = '#cfe08a';
  g.lineWidth = 2;
  for (let i = -1; i <= 1; i += 1) {
    g.beginPath();
    g.moveTo(t.x + i * 5, t.y);
    g.quadraticCurveTo(t.x + i * 5 + sway, t.y - 8, t.x + i * 6 + sway * 1.6, t.y - 14);
    g.stroke();
  }
}

function drawFire(g, f, time) {
  g.fillStyle = '#7a7d84';
  g.beginPath();
  g.arc(f.x, f.y + 4, 16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#5d6167';
  g.beginPath();
  g.arc(f.x - 8, f.y, 8, 0, Math.PI * 2);
  g.arc(f.x + 9, f.y, 8, 0, Math.PI * 2);
  g.fill();
  const fl = 1 + Math.sin(time * 9 + f.x) * 0.16;
  g.fillStyle = '#ff7a1a';
  g.beginPath();
  g.moveTo(f.x - 10 * fl, f.y + 4);
  g.quadraticCurveTo(f.x - 12 * fl, f.y - 16 * fl, f.x, f.y - 26 * fl);
  g.quadraticCurveTo(f.x + 12 * fl, f.y - 16 * fl, f.x + 10 * fl, f.y + 4);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffd23f';
  g.beginPath();
  g.moveTo(f.x - 5 * fl, f.y + 4);
  g.quadraticCurveTo(f.x - 6 * fl, f.y - 8 * fl, f.x, f.y - 15 * fl);
  g.quadraticCurveTo(f.x + 6 * fl, f.y - 8 * fl, f.x + 5 * fl, f.y + 4);
  g.closePath();
  g.fill();
}

function drawSpikes(g, s) {
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  g.fillStyle = '#8a6a42';
  g.fillRect(-26, -5, 52, 10);
  g.fillStyle = '#c9a06a';
  for (let i = -2; i <= 2; i += 1) {
    g.beginPath();
    g.moveTo(i * 11 - 4, -5);
    g.lineTo(i * 11, -20);
    g.lineTo(i * 11 + 4, -5);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawWolf(g, w, time) {
  const bob = Math.sin(time * 7 + w.phase) * 2;
  g.save();
  g.translate(w.x, w.y + bob * 0.4);
  if (w.flash > 0) g.globalAlpha = 0.75;
  g.fillStyle = '#3a3f4a';
  g.beginPath();
  g.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(18, -6, 9, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(12, -13);
  g.lineTo(15, -21);
  g.lineTo(19, -13);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(20, -14);
  g.lineTo(23, -22);
  g.lineTo(26, -13);
  g.closePath();
  g.fill();
  g.fillStyle = '#2c3038';
  g.beginPath();
  g.moveTo(-18, -2);
  g.quadraticCurveTo(-32, -10 + bob, -30, 2);
  g.quadraticCurveTo(-24, -2, -18, 4);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffd23f';
  g.beginPath();
  g.arc(20, -8, 2.2, 0, Math.PI * 2);
  g.arc(24, -6, 2.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawPlayer(g, p, time) {
  const bob = p.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2) * 1;
  g.save();
  g.translate(p.x, p.y + bob * 0.3);
  if (p.hurtT > 0) g.globalAlpha = 0.55 + 0.45 * Math.sin(time * 30);
  // Cloak.
  g.fillStyle = '#7a5a34';
  g.beginPath();
  g.moveTo(0, -20);
  g.quadraticCurveTo(14, -6, 12, 12);
  g.lineTo(-12, 12);
  g.quadraticCurveTo(-14, -6, 0, -20);
  g.closePath();
  g.fill();
  // Hood and face.
  g.fillStyle = '#8a6a42';
  g.beginPath();
  g.arc(0, -14, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f2c89b';
  g.beginPath();
  g.arc(0, -12, 6.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2c2118';
  g.beginPath();
  g.arc(-2.4, -13, 1.4, 0, Math.PI * 2);
  g.arc(2.4, -13, 1.4, 0, Math.PI * 2);
  g.fill();
  // The tool in hand swings when the player works.
  const swing = p.swing > 0 ? Math.sin((1 - p.swing / PLAYER.swingTime) * Math.PI) * 1.1 : 0.15;
  const armA = p.dir + swing - 0.5;
  g.strokeStyle = '#5d4630';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(Math.cos(p.dir) * 8, -4);
  g.lineTo(Math.cos(armA) * 24, -4 + Math.sin(armA) * 24);
  g.stroke();
  if (p.hasSpear) {
    g.strokeStyle = '#c9a06a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(Math.cos(armA) * 12, -4 + Math.sin(armA) * 12);
    g.lineTo(Math.cos(armA) * 34, -4 + Math.sin(armA) * 34);
    g.stroke();
    g.fillStyle = '#d8e6ff';
    g.beginPath();
    g.moveTo(Math.cos(armA) * 34, -4 + Math.sin(armA) * 34);
    g.lineTo(Math.cos(armA) * 42, -4 + Math.sin(armA) * 42);
    g.lineTo(Math.cos(armA) * 34 + 4, -4 + Math.sin(armA) * 34 + 2);
    g.closePath();
    g.fill();
  }
  g.restore();
  // Torch glow marker is painted by the lighting pass; the flame is drawn here.
  if (p.hasTorch) {
    g.fillStyle = '#ffb347';
    g.beginPath();
    g.arc(p.x + Math.cos(p.dir) * 22, p.y - 16 + Math.sin(time * 9) * 2, 5, 0, Math.PI * 2);
    g.fill();
  }
}

function bar(g, x, y, w, h, frac, fill, label) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle = '#222';
  g.fillRect(x, y, w, h);
  g.fillStyle = fill;
  g.fillRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h);
  g.fillStyle = '#fff';
  g.font = 'bold 12px system-ui, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(label, x + 6, y + h / 2 + 0.5);
}

function slotIcon(g, kind, x, y) {
  if (kind === 'wood') {
    g.fillStyle = '#8a6a42';
    g.fillRect(x - 8, y - 3, 16, 6);
    g.fillStyle = '#c9a06a';
    g.fillRect(x - 8, y - 3, 4, 6);
  } else if (kind === 'stone') {
    g.fillStyle = '#9aa0a8';
    g.beginPath();
    g.moveTo(x - 8, y + 5);
    g.lineTo(x - 4, y - 6);
    g.lineTo(x + 6, y - 5);
    g.lineTo(x + 8, y + 5);
    g.closePath();
    g.fill();
  } else if (kind === 'berry') {
    g.fillStyle = '#e86a8a';
    g.beginPath();
    g.arc(x - 3, y + 2, 4, 0, Math.PI * 2);
    g.arc(x + 4, y - 1, 4, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'fiber') {
    g.strokeStyle = '#cfe08a';
    g.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      g.beginPath();
      g.moveTo(x + i * 5, y + 7);
      g.lineTo(x + i * 6, y - 7);
      g.stroke();
    }
  } else if (kind === 'pelt') {
    g.fillStyle = '#3a3f4a';
    g.beginPath();
    g.ellipse(x, y, 10, 6, 0.3, 0, Math.PI * 2);
    g.fill();
  }
}

/** Where the craft panel's buttons sit; also the click test for them. */
export function craftLayout() {
  const ids = Object.keys(CRAFT);
  const tab = { x: VIEW_W - 190, y: VIEW_H - 56, w: 172, h: 38 };
  const panel = { x: VIEW_W - 190, y: tab.y - (ids.length * 42 + 44), w: 172, h: ids.length * 42 + 44 };
  const buttons = ids.map((id, i) => ({
    id,
    x: panel.x + 10,
    y: panel.y + 34 + i * 42,
    w: panel.w - 20,
    h: 34,
  }));
  return { panel, buttons, tab };
}

export function craftButtonAt(x, y, craftOpen) {
  const { buttons, tab } = craftLayout();
  if (x >= tab.x && x <= tab.x + tab.w && y >= tab.y && y <= tab.y + tab.h) return 'tab';
  if (!craftOpen) return null;
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function drawHud(g, state) {
  const p = state.player;
  bar(g, 20, 20, 230, 18, p.hp / PLAYER.maxHp, '#d94f3d', `Health ${Math.ceil(p.hp)}`);
  bar(g, 20, 46, 230, 18, p.hunger / PLAYER.maxHunger, '#e8a13c', `Hunger ${Math.ceil(p.hunger)}`);
  // Day and the sun dial.
  const f = dayFraction(state);
  const cx = VIEW_W / 2;
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath();
  g.arc(cx, 44, 26, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#ffd97a';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, 44, 26, 0, Math.PI * 2);
  g.stroke();
  const ang = -Math.PI / 2 + f * Math.PI * 2;
  const sunX = cx + Math.cos(ang) * 18;
  const sunY = 44 + Math.sin(ang) * 18;
  g.fillStyle = isNight(state) ? '#dfe8ff' : '#ffd23f';
  g.beginPath();
  g.arc(sunX, sunY, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff';
  g.font = 'bold 15px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(`Day ${state.day}${isNight(state) ? ' — Night' : ''}`, cx, 84);
  g.textAlign = 'right';
  g.font = 'bold 16px system-ui, sans-serif';
  g.fillText(`Score ${state.score}`, VIEW_W - 20, 30);
  g.font = '13px system-ui, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText(`Gathered ${state.gathered} · Crafted ${state.crafted} · Wolves ${state.kills}`, VIEW_W - 20, 52);
  // Objective toast.
  if (state.msgT > 0) {
    g.textAlign = 'center';
    g.font = '15px system-ui, sans-serif';
    g.fillStyle = 'rgba(0,0,0,0.55)';
    const w = g.measureText(state.msg).width + 28;
    g.fillRect(cx - w / 2, 100, w, 28);
    g.fillStyle = '#ffe9a8';
    g.fillText(state.msg, cx, 115);
  }
  // Inventory.
  const items = [['wood', 'Wood'], ['stone', 'Stone'], ['berry', 'Berry'], ['fiber', 'Fiber'], ['pelt', 'Pelt']];
  items.forEach(([kind, label], i) => {
    const x = 30 + i * 64;
    const y = VIEW_H - 64;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x, y, 54, 44);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, 54, 44);
    slotIcon(g, kind, x + 27, y + 15);
    g.fillStyle = '#fff';
    g.font = 'bold 13px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(String(state.inv[kind] || 0), x + 27, y + 36);
  });
  g.textAlign = 'left';
  // Craft panel.
  const { panel, buttons, tab } = craftLayout();
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(tab.x, tab.y, tab.w, tab.h);
  g.fillStyle = '#ffd97a';
  g.font = 'bold 14px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(state.craftOpen ? 'Craft  [B] — close' : 'Craft  [B]', tab.x + tab.w / 2, tab.y + 20);
  if (state.craftOpen) {
    g.fillStyle = 'rgba(0,0,0,0.72)';
    g.fillRect(panel.x, panel.y, panel.w, panel.h);
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.strokeRect(panel.x + 0.5, panel.y + 0.5, panel.w, panel.h);
    g.fillStyle = '#fff';
    g.font = 'bold 13px system-ui, sans-serif';
    g.fillText('Craft', panel.x + panel.w / 2, panel.y + 20);
    buttons.forEach((b) => {
      const recipe = CRAFT[b.id];
      const afford = Object.entries(recipe.cost).every(([k, v]) => (state.inv[k] || 0) >= v);
      g.fillStyle = afford ? 'rgba(255,217,122,0.22)' : 'rgba(255,255,255,0.08)';
      g.fillRect(b.x, b.y, b.w, b.h);
      g.strokeStyle = afford ? '#ffd97a' : 'rgba(255,255,255,0.25)';
      g.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
      g.fillStyle = afford ? '#fff' : 'rgba(255,255,255,0.55)';
      g.font = 'bold 13px system-ui, sans-serif';
      g.textAlign = 'left';
      const cost = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      g.fillText(`${recipe.label}  [${recipe.key}]`, b.x + 8, b.y + 14);
      g.font = '11px system-ui, sans-serif';
      g.fillText(cost, b.x + 8, b.y + 27);
    });
  }
}

/** The play screen: world, entities, night light, rain and HUD. */
export function drawPlay(ctx, state, time) {
  const g = ctx;
  const cam = camera(state);
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
  if (!state._terrain) state._terrain = buildTerrain(state);
  g.save();
  g.translate(-cam.x + shakeX, -cam.y + shakeY);
  g.drawImage(state._terrain, 0, 0);
  for (const t of state.tufts) drawTuft(g, t, time);
  for (const b of state.bushes) drawBush(g, b);
  for (const r of state.rocks) drawRock(g, r);
  for (const s of state.spikes) drawSpikes(g, s);
  for (const f of state.fires) drawFire(g, f, time);
  for (const t of state.trees) drawTree(g, t, time);
  for (const w of state.wolves) drawWolf(g, w, time);
  drawPlayer(g, state.player, time);
  for (const pt of state.particles) {
    g.globalAlpha = Math.max(0, pt.life * 1.6);
    g.fillStyle = pt.color;
    g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  g.globalAlpha = 1;
  g.font = 'bold 13px system-ui, sans-serif';
  g.textAlign = 'center';
  for (const f of state.floats) {
    g.globalAlpha = Math.max(0, Math.min(1, f.life));
    g.fillStyle = f.color;
    g.fillText(f.text, f.x, f.y);
  }
  g.globalAlpha = 1;
  g.restore();

  // Night light: darkness with holes cut around every light.
  const light = daylight(state);
  const dark = Math.max(0, 0.82 - light * 0.82);
  if (dark > 0.02) {
    if (!state._lightCanvas) {
      state._lightCanvas = document.createElement('canvas');
      state._lightCanvas.width = VIEW_W;
      state._lightCanvas.height = VIEW_H;
    }
    const lc = state._lightCanvas;
    const lg = lc.getContext('2d');
    lg.globalCompositeOperation = 'source-over';
    lg.clearRect(0, 0, VIEW_W, VIEW_H);
    lg.fillStyle = `rgba(5,10,26,${dark})`;
    lg.fillRect(0, 0, VIEW_W, VIEW_H);
    lg.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, r) => {
      const sx = wx - cam.x + shakeX;
      const sy = wy - cam.y + shakeY;
      const grad = lg.createRadialGradient(sx, sy, 10, sx, sy, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = grad;
      lg.beginPath();
      lg.arc(sx, sy, r, 0, Math.PI * 2);
      lg.fill();
    };
    punch(state.player.x, state.player.y, state.player.hasTorch ? 210 : 110);
    for (const f of state.fires) punch(f.x, f.y, 230);
    g.drawImage(lc, 0, 0);
  }

  // Rain.
  if (state.rain > 0) {
    g.strokeStyle = 'rgba(180,200,230,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 137 + time * 420) % (VIEW_W + 40)) - 20;
      const y = ((i * 211 + time * 700) % (VIEW_H + 40)) - 20;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 5, y + 16);
      g.stroke();
    }
  }
  drawHud(g, state);
  if (state.player.hurtT > 0) {
    g.fillStyle = `rgba(200,30,30,${state.player.hurtT * 0.35})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function drawTitle(ctx, state, time) {
  const g = ctx;
  drawPlay(ctx, state, time);
  g.fillStyle = 'rgba(8,14,10,0.62)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  g.fillStyle = '#ffd97a';
  g.font = 'bold 84px Georgia, serif';
  g.fillText('EMBERWILD', VIEW_W / 2, 250);
  g.fillStyle = '#fff';
  g.font = '22px Georgia, serif';
  g.fillText('A hearth-survival tale in the Hollow Vale', VIEW_W / 2, 296);
  g.font = '17px system-ui, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillText('Gather by day. Keep the fire lit. The gloomwolves hunt at night.', VIEW_W / 2, 350);
  g.font = '15px system-ui, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fillText('WASD move · Click to chop, mine, pick and strike · F eat a berry', VIEW_W / 2, 420);
  g.fillText('C campfire · T torch · V spear · X spike wall · H bandage · B craft · M sound', VIEW_W / 2, 448);
  g.fillStyle = Math.sin(time * 3) > 0 ? '#ffd97a' : '#fff';
  g.font = 'bold 20px system-ui, sans-serif';
  g.fillText('Press Enter or click to begin', VIEW_W / 2, 520);
}

export function drawOver(ctx, state) {
  const g = ctx;
  drawPlay(ctx, state, 0);
  g.fillStyle = 'rgba(10,6,8,0.72)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.textAlign = 'center';
  g.fillStyle = '#ff8a8a';
  g.font = 'bold 56px Georgia, serif';
  g.fillText('The vale claims another', VIEW_W / 2, 280);
  g.fillStyle = '#fff';
  g.font = '19px Georgia, serif';
  g.fillText(state.overReason, VIEW_W / 2, 330);
  g.font = '17px system-ui, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillText(`Days survived: ${state.day}   ·   Gathered: ${state.gathered}   ·   Crafted: ${state.crafted}   ·   Wolves driven off: ${state.kills}`, VIEW_W / 2, 396);
  g.fillText(`Final score: ${state.score}`, VIEW_W / 2, 430);
  g.fillStyle = '#ffd97a';
  g.font = 'bold 20px system-ui, sans-serif';
  g.fillText('Press R to try again', VIEW_W / 2, 500);
}
