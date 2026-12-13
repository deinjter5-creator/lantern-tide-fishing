// Lantern Tide: one pier, one lantern, twelve kinds of fish. Boots the canvas,
// runs the world on a fixed step, routes commands (panels, spots, bait, shop
// clicks) and keeps the screen-reader status line honest about the fishing.
import { FIELD, STEP } from './config.js';
import { createWorld, MODE } from './world.js';
import { createRenderer, hitButtons } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { seedFromUrl } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(location.search);
const world = createWorld(seedFromUrl());
const renderer = createRenderer(canvas);
const audio = createAudio();
const shot = params.get('shot');
if (shot) stageShot(shot, world);

let lastStatus = '';
function announce(text) {
  if (text && text !== lastStatus) {
    lastStatus = text;
    status.textContent = text;
  }
}

function onCommand(command, pos) {
  const state = world.state;
  audio.unlock();
  if (command === 'click') {
    const button = hitButtons(state).find(
      (b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h,
    );
    if (!button) return false;
    handleButton(button.id);
    return true;
  }
  switch (command) {
    case 'pause':
      if (state.mode !== MODE.TITLE) state.paused = !state.paused;
      break;
    case 'mute':
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      announce(state.muted ? 'Sound off' : 'Sound on');
      break;
    case 'log': world.togglePanel('log'); break;
    case 'shop': world.togglePanel('shop'); break;
    case 'close': state.panel = null; state.paused = false; break;
    case 'bait-prev': world.cycleBait(-1); break;
    case 'bait-next': world.cycleBait(1); break;
    case 'spot-pier': world.setSpot('pier'); break;
    case 'spot-kelp': world.setSpot('kelp'); break;
    case 'spot-channel': world.setSpot('channel'); break;
    case 'restart':
      if (state.mode === MODE.OVER) world.nextNight();
      break;
    default: break;
  }
  return false;
}

function handleButton(id) {
  const state = world.state;
  if (id === 'close') state.panel = null;
  else if (id === 'log') world.togglePanel('log');
  else if (id === 'shop') world.togglePanel('shop');
  else if (id === 'pause') state.paused = !state.paused;
  else if (id === 'bait-next') world.cycleBait(1);
  else if (id.startsWith('spot-')) world.setSpot(id.slice(5));
  else if (id.startsWith('buy-bait-')) world.buyBait(id.slice(9));
  else if (id.startsWith('use-bait-')) {
    state.bait = id.slice(9);
    announce(`Bait: ${state.bait}`);
  } else if (id.startsWith('buy-gear-')) world.buyGear(id.slice(9));
}

const input = createInput(canvas, onCommand);

function statusLine(state) {
  switch (state.mode) {
    case MODE.TITLE: return 'Lantern Tide. Press space to fish the night.';
    case MODE.IDLE: return 'Ready to cast. Hold space to charge.';
    case MODE.WAITING: return state.nibble ? 'Nibbles on the bait. Wait for the plunge.' : 'Bait in the water, waiting.';
    case MODE.BITE: return 'Bite! Strike now!';
    case MODE.FIGHT: return `Fighting a ${state.fight.fish.species.name}. Tension ${Math.round(state.fight.tension * 100)} percent.`;
    case MODE.CAUGHT: return state.lastCatch
      ? `Caught a ${state.lastCatch.species.name}, ${state.lastCatch.kg.toFixed(2)} kilograms, sold for ${state.lastCatch.coins} coins.`
      : 'Caught.';
    case MODE.OVER: return `Dawn. Earned ${state.nightCoins} coins tonight.`;
    default: return '';
  }
}

let last = performance.now();
let accumulator = 0;
let wallTime = shot ? 12.5 : 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  wallTime += dt;
  const state = world.state;

  if (!shot) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const step = input.read();
      if (step.aimX !== null && state.mode === MODE.IDLE) {
        state.aim = Math.min(1, Math.max(0, (step.aimX - 360) / 800));
      }
      if (step.pressed) {
        audio.unlock();
        if (state.mode === MODE.TITLE) { world.startNight(); step.pressed = false; step.held = false; }
        else if (state.mode === MODE.OVER) { world.nextNight(); step.pressed = false; step.held = false; }
        else if (state.panel) { state.panel = null; step.pressed = false; }
      }
      world.step(STEP, step);
    }
    for (const event of world.drainEvents()) {
      renderer.onEvent(event);
      audio.play(event);
      if (event.type === 'catch') announce(statusLine(state));
    }
    audio.setTension(state.mode === MODE.FIGHT && state.fight ? state.fight.tension : 0);
    announce(statusLine(state));
  }
  renderer.draw(world, wallTime, shot ? 0 : dt);
}
requestAnimationFrame(frame);
