// Emberwild — staged screenshot scenes behind ?shot=day|night|build|title|end. Each one plays
// the real rules forward from a fresh valley with a simple autopilot, so every frame is what a
// short game really looks like and the same seed always grows the same valley.
import { createWorld, stepWorld, dayFraction, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './world.js';
import { makeRandom } from './random.js';

const STEP = 1 / 60;
const DAY_SECONDS = 26;
const NIGHT_SECONDS = 240;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function moveToward(input, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx > 12) input.right = true;
  if (dx < -12) input.left = true;
  if (dy > 12) input.down = true;
  if (dy < -12) input.up = true;
}

function nearestOf(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of list) {
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** The gather-and-build pilot: chop, pick, mine, and light a fire before dark. */
function autopilot(state, mode) {
  const p = state.player;
  const input = { up: false, down: false, left: false, right: false, use: false, useX: 0, useY: 0, craft: null, eat: false, toggleCraft: false };
  // A wolf close by is struck first — except at night, where the pilot holds by the fire
  // and lets the wolves circle in the light, which is what the night shot must show.
  const wolf = nearestOf(state.wolves, p.x, p.y);
  if (wolf && mode !== 'night' && dist(p.x, p.y, wolf.x, wolf.y) < 140) {
    input.use = true;
    input.useX = wolf.x;
    input.useY = wolf.y;
    if (dist(p.x, p.y, wolf.x, wolf.y) > 90) moveToward(input, p, wolf);
    return input;
  }
  // Crafting, in the order the night demands.
  if (mode !== 'day') {
    if (state.fires.length === 0 && state.inv.wood >= 5 && state.inv.stone >= 3) {
      input.craft = 'fire';
      return input;
    }
    if (mode === 'build') {
      if (!p.hasTorch && state.inv.wood >= 2 && state.inv.fiber >= 1) {
        input.craft = 'torch';
        return input;
      }
      if (state.spikes.length < 2 && state.inv.wood >= 4) {
        input.craft = 'spikes';
        return input;
      }
    }
  }
  // Once the fire is lit, the build pilot stays by it and works the ground around it,
  // so the campfire and the spike wall stay in frame.
  if (mode === 'build' && state.fires.length > 0) {
    const f = state.fires[0];
    if (dist(p.x, p.y, f.x, f.y) > 120) {
      moveToward(input, p, f);
      return input;
    }
    const near = [...state.trees, ...state.rocks, ...state.bushes, ...state.tufts]
      .filter((n) => dist(n.x, n.y, f.x, f.y) < 260)
      .sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
    if (near) {
      const d = dist(p.x, p.y, near.x, near.y);
      if (d < 100) {
        input.use = true;
        input.useX = near.x;
        input.useY = near.y;
      } else {
        moveToward(input, p, near);
      }
      return input;
    }
    return input;
  }
  // Once the fire is lit, the night pilot stays in its glow.
  if (mode === 'night' && state.fires.length > 0) {
    const f = state.fires[0];
    if (dist(p.x, p.y, f.x, f.y) > 95) {
      moveToward(input, p, f);
      return input;
    }
    const bush = nearestOf(state.bushes, p.x, p.y);
    if (bush && dist(p.x, p.y, bush.x, bush.y) < 200) {
      input.use = true;
      input.useX = bush.x;
      input.useY = bush.y;
      return input;
    }
    return input;
  }
  // Gathering: wood first, then berries, then stone, then more wood.
  let target = null;
  if (state.inv.wood < 10) target = nearestOf(state.trees, p.x, p.y);
  else if (state.inv.berry < 4) target = nearestOf(state.bushes, p.x, p.y);
  else if (state.inv.stone < 6) target = nearestOf(state.rocks, p.x, p.y);
  else if (state.inv.fiber < 3) target = nearestOf(state.tufts, p.x, p.y);
  else target = nearestOf(state.trees, p.x, p.y);
  if (!target) return input;
  const d = dist(p.x, p.y, target.x, target.y);
  if (d < 100) {
    input.use = true;
    input.useX = target.x;
    input.useY = target.y;
  } else {
    moveToward(input, p, target);
  }
  return input;
}

/** The careless pilot: wanders, never gathers, never crafts, never eats. */
function weakPilot(state, time) {
  const input = { up: false, down: false, left: false, right: false, use: false, useX: 0, useY: 0, craft: null, eat: false, toggleCraft: false };
  const a = time * 0.35;
  if (Math.cos(a) > 0.3) input.right = true;
  if (Math.cos(a) < -0.3) input.left = true;
  if (Math.sin(a) > 0.3) input.down = true;
  if (Math.sin(a) < -0.3) input.up = true;
  return input;
}

function runFor(state, seconds, pilot, rng) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.over) break;
    stepWorld(state, pilot(state, i * STEP), STEP, rng);
  }
}

function runUntil(state, cond, capSeconds, pilot, rng) {
  const steps = Math.floor(capSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.over || cond(state)) break;
    stepWorld(state, pilot(state, i * STEP), STEP, rng);
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Names: title, day, night, build, end; anything else is the title.
 */
export function stageShot(name, state, seed) {
  const rng = makeRandom(seed * 31 + 7);
  if (name === 'day') {
    runFor(state, DAY_SECONDS, (s) => autopilot(s, 'day'), rng);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    runUntil(state, (s) => dayFraction(s) >= 0.68, NIGHT_SECONDS, (s) => autopilot(s, 'night'), rng);
    runFor(state, 42, (s) => autopilot(s, 'night'), rng); // long enough for the first wolves to close in
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    runUntil(state, (s) => dayFraction(s) >= 0.58, NIGHT_SECONDS, (s) => autopilot(s, 'build'), rng);
    state.craftOpen = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    runUntil(state, (s) => s.over, 900, (s, t) => weakPilot(s, t), rng);
    return { screen: SCREEN_OVER };
  }
  runFor(state, 5, (s) => autopilot(s, 'day'), rng);
  return { screen: SCREEN_TITLE };
}
