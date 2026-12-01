// Emberwild — the world: generation, rules and the step function. One clear job: everything
// that is true about a run (the valley, the player, the wolves, hunger, day and night) and
// how one tick of time changes it. It draws nothing and hears no input directly; the caller
// passes a plain input object each step.
import {
  WORLD_W, WORLD_H, DAY_LENGTH, NIGHT_START, PLAYER, NODE_HP, YIELD, RESPAWN,
  CRAFT, WOLF, EAT, SCORE,
} from './config.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function scatter(rng, count, margin, avoid) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(margin, WORLD_W - margin);
    const y = rng.range(margin, WORLD_H - margin);
    if (avoid && avoid.some((a) => dist2(x, y, a.x, a.y) < a.r * a.r)) continue;
    if (spots.some((s) => dist2(x, y, s.x, s.y) < 70 * 70)) continue;
    spots.push({ x, y });
  }
  return spots;
}

/** A fresh valley for `seed`. The player starts in the middle, by a pond. */
export function createWorld(seed) {
  const rng = makeRandom(seed);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const pond = { x: cx + 420, y: cy - 260, rx: 230, ry: 150 };
  const avoid = [{ x: cx, y: cy, r: 160 }, { x: pond.x, y: pond.y, r: 280 }];
  const trees = scatter(rng, 90, 60, avoid).map((s) => ({ ...s, hp: NODE_HP.tree, maxHp: NODE_HP.tree, kind: 'tree', sway: rng.range(0, 6.28) }));
  const rocks = scatter(rng, 34, 60, avoid).map((s) => ({ ...s, hp: NODE_HP.rock, maxHp: NODE_HP.rock, kind: 'rock', rot: rng.range(0, 6.28) }));
  const bushes = scatter(rng, 26, 60, avoid).map((s) => ({ ...s, hp: NODE_HP.bush, maxHp: NODE_HP.bush, kind: 'bush', berries: 3 }));
  const tufts = scatter(rng, 60, 50, avoid).map((s) => ({ ...s, kind: 'tuft' }));
  const flowers = scatter(rng, 40, 50, avoid).map((s) => ({ ...s, hue: rng.pick(['#e8e36a', '#d98ab0', '#f2f2f2']) }));
  return {
    seed,
    time: 0,
    day: 1,
    pond,
    trees,
    rocks,
    bushes,
    tufts,
    flowers,
    fires: [],
    spikes: [],
    wolves: [],
    particles: [],
    floats: [],
    respawns: [],
    player: {
      x: cx, y: cy, dir: -Math.PI / 2, moving: false, swing: 0, hurtT: 0,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      hasTorch: false, hasSpear: false,
    },
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, pelt: 0 },
    score: 0, gathered: 0, crafted: 0, kills: 0,
    rain: 0, rainT: rng.range(40, 120),
    wolfTimer: 30,
    over: false, overReason: '',
    msg: 'Chop wood, pick berries — build a campfire before nightfall.',
    msgT: 9,
    craftOpen: false,
    shake: 0,
  };
}

/** Fraction of the cycle: 0 is dawn, 0.5 is noon, 1 is the next dawn. */
export function dayFraction(state) {
  return (state.time % DAY_LENGTH) / DAY_LENGTH;
}

/** 0 at deep night, 1 at noon. */
export function daylight(state) {
  const f = dayFraction(state);
  if (f < NIGHT_START) return 0.74 + 0.26 * Math.sin((f / NIGHT_START) * Math.PI);
  const n = (f - NIGHT_START) / (1 - NIGHT_START);
  return Math.max(0.1, 0.22 * Math.cos(n * Math.PI * 0.5));
}

export function isNight(state) {
  return dayFraction(state) >= NIGHT_START;
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.4 });
  if (state.floats.length > 24) state.floats.shift();
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 3 });
  }
  if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
}

function nearestNode(state, x, y, range) {
  let best = null;
  let bestD = range * range;
  const lists = [state.trees, state.rocks, state.bushes, state.tufts];
  for (const list of lists) {
    for (const node of list) {
      const d = dist2(x, y, node.x, node.y);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
  }
  return best;
}

function nearestWolf(state, x, y, range) {
  let best = null;
  let bestD = range * range;
  for (const wolf of state.wolves) {
    const d = dist2(x, y, wolf.x, wolf.y);
    if (d < bestD) {
      bestD = d;
      best = wolf;
    }
  }
  return best;
}

function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
}

function pay(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}

function doCraft(state, id) {
  const recipe = CRAFT[id];
  if (!recipe || !canAfford(state.inv, recipe.cost)) return false;
  const p = state.player;
  if (id === 'fire') {
    pay(state.inv, recipe.cost);
    state.fires.push({ x: p.x + Math.cos(p.dir) * 46, y: p.y + Math.sin(p.dir) * 46, fuel: 100 });
    addFloat(state, p.x, p.y - 30, 'Campfire lit!', '#ffb347');
  } else if (id === 'torch') {
    pay(state.inv, recipe.cost);
    p.hasTorch = true;
    addFloat(state, p.x, p.y - 30, 'Torch lit', '#ffd97a');
  } else if (id === 'spear') {
    pay(state.inv, recipe.cost);
    p.hasSpear = true;
    addFloat(state, p.x, p.y - 30, 'Spear crafted', '#d8e6ff');
  } else if (id === 'spikes') {
    pay(state.inv, recipe.cost);
    state.spikes.push({ x: p.x + Math.cos(p.dir) * 52, y: p.y + Math.sin(p.dir) * 52, angle: p.dir });
    addFloat(state, p.x, p.y - 30, 'Spike wall up', '#c9a06a');
  } else if (id === 'bandage') {
    pay(state.inv, recipe.cost);
    p.hp = Math.min(PLAYER.maxHp, p.hp + 30);
    addFloat(state, p.x, p.y - 30, '+30 health', '#8aff9e');
  }
  state.crafted += 1;
  state.score += SCORE.craft;
  burst(state, p.x, p.y - 10, '#ffe9a8', 10, 60);
  return true;
}

/** The player's click: chop, mine, pick or strike, whichever the cursor is on. */
function useAt(state, wx, wy) {
  const p = state.player;
  if (p.swing > 0) return; // one strike per swing: clicks faster than the swing are ignored
  if (dist2(p.x, p.y, wx, wy) > PLAYER.useRange * PLAYER.useRange) return;
  p.dir = Math.atan2(wy - p.y, wx - p.x);
  p.swing = PLAYER.swingTime;
  const wolf = nearestWolf(state, wx, wy, PLAYER.targetRange);
  if (wolf) {
    const dmg = p.hasSpear ? WOLF.spearDmg : WOLF.fistDmg;
    wolf.hp -= dmg;
    wolf.flash = 0.15;
    burst(state, wolf.x, wolf.y, '#ff5d5d', 6, 70);
    if (wolf.hp <= 0) {
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.kills += 1;
      state.score += SCORE.wolf;
      state.inv.pelt += 1;
      addFloat(state, wolf.x, wolf.y - 20, '+1 pelt  +25', '#ffd97a');
    }
    return;
  }
  const node = nearestNode(state, wx, wy, PLAYER.targetRange);
  if (!node) return;
  node.hp -= 1;
  burst(state, node.x, node.y - 8, node.kind === 'tree' ? '#7ec850' : node.kind === 'rock' ? '#b8bcc4' : node.kind === 'bush' ? '#e86a8a' : '#cfe08a', 6, 55);
  if (node.hp > 0) return;
  const reward = YIELD[node.kind];
  for (const [k, v] of Object.entries(reward)) {
    state.inv[k] = (state.inv[k] || 0) + v;
    addFloat(state, node.x, node.y - 24, `+${v} ${k}`, '#ffe9a8');
  }
  state.gathered += 1;
  state.score += SCORE.gather;
  const lists = { tree: state.trees, rock: state.rocks, bush: state.bushes, tuft: state.tufts };
  lists[node.kind].splice(lists[node.kind].indexOf(node), 1);
  state.respawns.push({ kind: node.kind, x: node.x, y: node.y, t: RESPAWN[node.kind] });
}

function spawnWolf(state, rng) {
  const p = state.player;
  const angle = rng.range(0, Math.PI * 2);
  const r = rng.range(420, 560);
  const x = Math.max(40, Math.min(WORLD_W - 40, p.x + Math.cos(angle) * r));
  const y = Math.max(40, Math.min(WORLD_H - 40, p.y + Math.sin(angle) * r));
  state.wolves.push({ x, y, hp: WOLF.hp, attackCd: 0, flash: 0, phase: rng.range(0, 6.28) });
}

function stepWolves(state, dt, rng) {
  const p = state.player;
  for (const wolf of state.wolves) {
    wolf.attackCd = Math.max(0, wolf.attackCd - dt);
    wolf.flash = Math.max(0, (wolf.flash || 0) - dt);
    let dx = p.x - wolf.x;
    let dy = p.y - wolf.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    // A lit campfire holds them off: they circle just outside its glow.
    let held = false;
    for (const fire of state.fires) {
      if (dist2(wolf.x, wolf.y, fire.x, fire.y) < WOLF.fireKeepAway * WOLF.fireKeepAway) {
        const fx = (wolf.x - fire.x) / (Math.hypot(wolf.x - fire.x, wolf.y - fire.y) || 1);
        const fy = (wolf.y - fire.y) / (Math.hypot(wolf.x - fire.x, wolf.y - fire.y) || 1);
        wolf.x += (fx * 0.7 - dy * 0.7) * WOLF.speed * dt;
        wolf.y += (fy * 0.7 + dx * 0.7) * WOLF.speed * dt;
        held = true;
        break;
      }
    }
    if (held) continue;
    // Spike walls block them.
    let blocked = false;
    for (const s of state.spikes) {
      if (dist2(wolf.x, wolf.y, s.x, s.y) < WOLF.spikeBlock * WOLF.spikeBlock && d < 220) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      const speed = isNight(state) ? WOLF.nightSpeed : WOLF.speed;
      wolf.x += dx * speed * dt;
      wolf.y += dy * speed * dt;
    }
    if (d < 30 && wolf.attackCd <= 0) {
      wolf.attackCd = WOLF.biteCd;
      p.hp -= WOLF.bite;
      p.hurtT = 0.5;
      state.shake = 0.35;
      burst(state, p.x, p.y, '#ff5d5d', 8, 80);
      addFloat(state, p.x, p.y - 30, `-${WOLF.bite}`, '#ff8a8a');
      if (p.hp <= 0) {
        state.over = true;
        state.overReason = 'The gloomwolves got you on night ' + state.day + '.';
      }
    }
  }
}

/**
 * One tick. `input` is { up, down, left, right, use, useX, useY, craft, eat, toggleCraft }.
 * `useX/useY` are world coordinates of the click. Returns nothing; the state is mutated.
 */
export function stepWorld(state, input, dt, rng) {
  if (state.over) return;
  const p = state.player;
  const prevDay = state.day;
  state.time += dt;
  state.day = Math.floor(state.time / DAY_LENGTH) + 1;
  if (state.day !== prevDay) {
    state.score += SCORE.day;
    state.msg = `Day ${state.day} — the vale wakes. Keep the fire fed.`;
    state.msgT = 6;
  }

  // Weather: rain comes and goes in slow windows.
  state.rainT -= dt;
  if (state.rainT <= 0) {
    state.rain = state.rain > 0 ? 0 : 1;
    state.rainT = state.rain > 0 ? 14 + Math.random() * 20 : 50 + Math.random() * 90;
  }

  // Movement, with a soft push-out from trunks and boulders.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mLen = Math.hypot(mx, my);
  if (mLen > 0) {
    mx /= mLen;
    my /= mLen;
    p.dir = Math.atan2(my, mx);
    p.moving = true;
    p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + mx * PLAYER.speed * dt));
    p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + my * PLAYER.speed * dt));
    for (const node of [...state.trees, ...state.rocks]) {
      const rr = 26 + PLAYER.radius;
      const d = Math.hypot(p.x - node.x, p.y - node.y);
      if (d > 0 && d < rr) {
        p.x = node.x + ((p.x - node.x) / d) * rr;
        p.y = node.y + ((p.y - node.y) / d) * rr;
      }
    }
  } else {
    p.moving = false;
  }

  if (input.toggleCraft) state.craftOpen = !state.craftOpen;
  if (input.craft) doCraft(state, input.craft);
  if (input.eat && state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + EAT.hunger);
    p.hp = Math.min(PLAYER.maxHp, p.hp + EAT.hp);
    addFloat(state, p.x, p.y - 30, `+${EAT.hunger} food`, '#8aff9e');
  }
  if (input.use) useAt(state, input.useX, input.useY);

  // Hunger, warmth and starvation.
  const night = isNight(state);
  p.hunger -= PLAYER.hungerDrain * (night ? PLAYER.nightHungerMult : 1) * dt;
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.hp -= PLAYER.starveDps * dt;
    if (Math.random() < dt * 0.5) addFloat(state, p.x, p.y - 30, 'Starving…', '#ff8a8a');
  }
  const nearFire = state.fires.some((f) => dist2(p.x, p.y, f.x, f.y) < 170 * 170);
  if (nearFire && p.hp < PLAYER.maxHp) p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.fireHeal * dt);
  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.overReason = p.hunger <= 0 ? 'Hunger took you on day ' + state.day + '.' : 'The gloomwolves got you on night ' + state.day + '.';
  }

  // Campfires burn down slowly.
  for (const fire of state.fires) fire.fuel -= dt * 0.55;
  state.fires = state.fires.filter((f) => f.fuel > 0);

  // Wolves: more of them the longer you last, only after dark.
  if (night) {
    state.wolfTimer -= dt;
    const cap = Math.min(2 + state.day, 6);
    if (state.wolfTimer <= 0 && state.wolves.length < cap) {
      spawnWolf(state, rng);
      state.wolfTimer = 14 + Math.random() * 10;
    }
  }
  stepWolves(state, dt, rng);

  // Regrow what was gathered, a little way off.
  for (const r of state.respawns) r.t -= dt;
  const done = state.respawns.filter((r) => r.t <= 0);
  state.respawns = state.respawns.filter((r) => r.t > 0);
  for (const r of done) {
    const nx = Math.max(50, Math.min(WORLD_W - 50, r.x + (Math.random() - 0.5) * 160));
    const ny = Math.max(50, Math.min(WORLD_H - 50, r.y + (Math.random() - 0.5) * 160));
    if (r.kind === 'tree') state.trees.push({ x: nx, y: ny, hp: NODE_HP.tree, maxHp: NODE_HP.tree, kind: 'tree', sway: Math.random() * 6.28 });
    if (r.kind === 'rock') state.rocks.push({ x: nx, y: ny, hp: NODE_HP.rock, maxHp: NODE_HP.rock, kind: 'rock', rot: Math.random() * 6.28 });
    if (r.kind === 'bush') state.bushes.push({ x: nx, y: ny, hp: NODE_HP.bush, maxHp: NODE_HP.bush, kind: 'bush', berries: 3 });
    if (r.kind === 'tuft') state.tufts.push({ x: nx, y: ny, kind: 'tuft' });
  }

  // Particles, floating text, timers.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
  p.swing = Math.max(0, p.swing - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.msgT = Math.max(0, state.msgT - dt);
}

/** Fresh-run helper for the live game: one rng per run. */
export function makeRunRandom(seed) {
  return makeRandom(seed * 7919 + 13);
}
