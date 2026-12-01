// Emberwild — the live game: the loop, the screens, and the wiring between input, world and
// drawing. A staged screenshot (?shot=day|night|build|title|end) draws one scene instead.
import { WORLD_W, WORLD_H, VIEW_W, VIEW_H, PLAYER, CRAFT } from './config.js';
import { createWorld, stepWorld, isNight, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './world.js';
import { drawPlay, drawTitle, drawOver, craftButtonAt } from './render.js';
import { createInput } from './input.js';
import { initAudio, toggleMute, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { makeRunRandom } from './world.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

let state = createWorld(seed);
let rng = makeRunRandom(seed);
let screen = SCREEN_TITLE;
let paused = false;
let time = 0;
let lastNight = false;
let lastDay = 1;
let lastInv = { ...state.inv };
let lastHp = state.player.hp;
let lastFires = 0;

if (shotName) {
  const staged = stageShot(shotName, state, seed);
  screen = staged.screen;
  time = state.time;
}

function camera() {
  const p = state.player;
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2)),
  };
}

function restart() {
  state = createWorld(seed);
  rng = makeRunRandom(seed);
  screen = SCREEN_PLAY;
  paused = false;
  lastNight = false;
  lastDay = 1;
  lastInv = { ...state.inv };
  lastHp = state.player.hp;
  lastFires = 0;
}

function watchSounds() {
  const p = state.player;
  const night = isNight(state);
  if (night && !lastNight) sfx.howl();
  if (state.day !== lastDay) {
    lastDay = state.day;
    sfx.dawn();
  }
  lastNight = night;
  const got = Object.keys(state.inv).some((k) => state.inv[k] > lastInv[k]);
  if (got) sfx.pickup();
  if (state.fires.length > lastFires) sfx.craft();
  if (p.hp < lastHp - 0.5) sfx.hurt();
  lastInv = { ...state.inv };
  lastHp = p.hp;
  lastFires = state.fires.length;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = 1 / 60;
  time += dt;
  if (shotName) {
    // A staged shot holds its frame; the fire still flickers.
    if (screen === SCREEN_TITLE) drawTitle(ctx, state, time);
    else if (screen === SCREEN_OVER) drawOver(ctx, state);
    else drawPlay(ctx, state, time);
    input.endFrame();
    return;
  }

  if (input.wasPressed('Enter') && screen === SCREEN_TITLE) screen = SCREEN_PLAY;
  if (input.wasPressed('r') && (screen === SCREEN_OVER || screen === SCREEN_PLAY)) restart();
  if (input.wasPressed('p') && screen === SCREEN_PLAY) paused = !paused;
  if (input.wasPressed('m')) toggleMute();
  if (screen === SCREEN_PLAY && !paused) {
    const cam = camera();
    const snap = input.snapshot(cam.x, cam.y);
    // Clicks on the craft panel craft or toggle it instead of striking.
    if (snap.use) {
      const hit = craftButtonAt(input.mouse.clickX, input.mouse.clickY, state.craftOpen);
      if (hit === 'tab') {
        snap.use = false;
        snap.toggleCraft = true;
      } else if (typeof hit === 'string') {
        snap.use = false;
        snap.craft = hit;
      }
    }
    if (input.wasPressed('b')) snap.toggleCraft = true;
    if (input.wasPressed('f')) snap.eat = true;
    for (const [id, recipe] of Object.entries(CRAFT)) {
      if (input.wasPressed(recipe.key.toLowerCase())) snap.craft = id;
    }
    stepWorld(state, snap, dt, rng);
    watchSounds();
    if (state.over) screen = SCREEN_OVER;
  }
  if (input.mouse.clicked && screen === SCREEN_TITLE) {
    initAudio();
    screen = SCREEN_PLAY;
  }
  if (input.mouse.clicked) initAudio();

  if (screen === SCREEN_TITLE) drawTitle(ctx, state, time);
  else if (screen === SCREEN_OVER) drawOver(ctx, state);
  else if (paused) {
    drawPlay(ctx, state, time);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused — press P to carry on', VIEW_W / 2, VIEW_H / 2);
  } else drawPlay(ctx, state, time);
  input.endFrame();
}

requestAnimationFrame(frame);
